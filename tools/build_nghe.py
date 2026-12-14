# -*- coding: utf-8 -*-
"""Dựng nghe.js (mục "Nghe tự luyện") từ thư mục nguồn.

Thư mục nguồn (mặc định: nghe_hsk3 hoặc nghe-hsk3 cạnh thư mục dự án), mỗi bài N gồm:
    audioN.mp3             ghi âm (bắt buộc)
    audioN.docx hoặc .txt  lời bài nghe (bắt buộc)
    imageN.jpg             ảnh bìa (không có thì thẻ dùng ô màu)
    audioN.json            script tự tạo: pinyin, tách từ (words: [chữ, pinyin, nghĩa]), mốc thời gian.
                           Sửa tay file này rồi chạy lại; nội dung đã sửa được giữ nguyên.
                           "spoken": tiêu đề đọc ở đầu ghi âm (để câu 1 không dính tiêu đề).
                           "title": tên bài trên web; để trống thì là "Bài N".

Chạy:  python tools/build_nghe.py [thư-mục-nguồn]
Cần:   pip install pypinyin jieba   (faster-whisper nếu muốn tự tìm mốc thời gian), ffmpeg.
"""
import difflib
import json
import re
import shutil
import subprocess
import sys
import zipfile
from html import unescape
from pathlib import Path

import jieba
from pypinyin import Style, pinyin

jieba.setLogLevel(60)
ROOT = Path(__file__).resolve().parent.parent
LEVEL = 3


def find_source():
    if len(sys.argv) > 1:
        return Path(sys.argv[1])
    for base in (ROOT, ROOT.parent, ROOT.parent.parent):
        for name in ("nghe-hsk3", "nghe_hsk3"):
            if (base / name).is_dir():
                return base / name
    sys.exit("Không thấy thư mục nguồn. Chạy: python tools/build_nghe.py <thư-mục>")


def tidy(p):
    """Bỏ khoảng trắng thừa sau dấu câu tiếng Trung."""
    return re.sub(r"(?<=[，。！？、：；])\s+", "", p.strip())


def read_text(src, n):
    txt = src / f"audio{n}.txt"
    if txt.exists():
        return [tidy(p) for p in txt.read_text(encoding="utf-8-sig").splitlines() if p.strip()]
    docx = src / f"audio{n}.docx"
    if not docx.exists():
        return []
    xml = zipfile.ZipFile(docx).read("word/document.xml").decode("utf-8")
    out = []
    for par in re.findall(r"<w:p[ >].*?</w:p>", xml, re.S):
        t = unescape("".join(re.findall(r"<w:t(?: [^>]*)?>([^<]*)</w:t>", par))).strip()
        if t:
            out.append(tidy(t))
    return out


def sentences(paragraphs):
    out = []
    for p in paragraphs:
        out += [s.strip() for s in re.findall(r"[^。！？!?]+(?:[。！？!?]+[”’」]?|$)", p) if s.strip()]
    return out


PUNCT = {"。": ".", "，": ",", "！": "!", "？": "?", "：": ":", "；": ";", "、": ",",
         "“": "“", "”": "”"}


def make_pinyin(zh):
    """Pinyin theo từ (jieba tách từ). Chỉ là bản nháp: cần dò lại chữ đa âm."""
    words = []
    for w in jieba.cut(zh):
        if re.search(r"[一-鿿]", w):
            words.append("".join(x[0] for x in pinyin(w, style=Style.TONE)))
        elif words and PUNCT.get(w, w) not in ("“",):
            words[-1] += PUNCT.get(w, w)
        else:
            words.append(PUNCT.get(w, w))
    s = " ".join(words).replace("“ ", "“")
    return s[:1].upper() + s[1:]


def draft_words(zh, glossary):
    """Tách từ nháp cho tooltip; nghĩa lấy từ các bài đã soạn, chưa có thì để trống."""
    out = []
    for w in jieba.cut(zh):
        w = "".join(re.findall(r"[一-鿿]", w))
        if w:
            out.append([w, *(glossary.get(w) or ["".join(x[0] for x in pinyin(w, style=Style.TONE)), ""])])
    return out


def silences(mp3):
    """Các khoảng lặng [bắt đầu, kết thúc] trong file ghi âm."""
    log = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(mp3), "-af", "silencedetect=n=-40dB:d=0.25",
                          "-f", "null", "-"], capture_output=True, text=True, errors="replace").stderr
    return list(zip([float(x) for x in re.findall(r"silence_start: ([\d.]+)", log)],
                    [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]))


def snap(mp3, lines):
    """Kéo mốc đầu/cuối câu về khoảng lặng gần nhất để phát lại không bị cụt hay lấn câu bên cạnh."""
    gaps = silences(mp3)

    def near(x, tol):
        c = [(max(a - x, x - b, 0), a, b) for a, b in gaps]
        c = [g for g in c if g[0] <= tol]
        return min(c) if c else None

    for ln in lines:
        if not ln.get("t"):
            continue
        a, b = ln["t"]
        g = near(a + 0.15, 0.6)
        if g:
            a = max(g[1], g[2] - 0.2)
        g = near(b - 0.25, 0.6)
        if g:
            b = min(g[2], g[1] + 0.3)
        ln["t"] = [round(a, 2), round(b, 2)]


def align(mp3, lines, title=""):
    """Gán t = [bắt đầu, kết thúc] cho từng câu bằng nhận dạng giọng nói (nếu có faster-whisper)."""
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        print("  (chưa cài faster-whisper: bỏ qua mốc thời gian)")
        return
    model = WhisperModel("small", device="cpu", compute_type="int8")
    import numpy as np
    raw = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-i", str(mp3), "-f", "f32le", "-ac", "1",
                                   "-ar", "16000", "-"])
    segs, _ = model.transcribe(np.frombuffer(raw, dtype=np.float32), language="zh", word_timestamps=True,
                               initial_prompt="以下是普通话的句子。")
    heard, times = [], []
    for s in segs:
        for w in s.words or []:
            chars = re.findall(r"[一-鿿]", w.word)
            for i, c in enumerate(chars):
                step = (w.end - w.start) / len(chars)
                heard.append(c)
                times.append((w.start + i * step, w.start + (i + 1) * step))
    # Ghi âm thường đọc tiêu đề trước: đưa vào phần căn để câu đầu không bị dính tiêu đề
    script = re.findall(r"[一-鿿]", title)
    owner = [-1] * len(script)
    for k, ln in enumerate(lines):
        for c in re.findall(r"[一-鿿]", ln["zh"]):
            script.append(c)
            owner.append(k)
    print("  nghe được:", "".join(heard))
    found = {}
    sm = difflib.SequenceMatcher(None, script, heard, autojunk=False)
    for a, b, size in sm.get_matching_blocks():
        for i in range(size):
            found.setdefault(owner[a + i], []).append(times[b + i])
    print(f"  khớp {sum(m.size for m in sm.get_matching_blocks())}/{len(script)} chữ với ghi âm")
    for k, ln in enumerate(lines):
        if k in found:
            ln["t"] = [round(max(0, found[k][0][0] - 0.15), 2), round(found[k][-1][1] + 0.25, 2)]
    for a, b in zip(lines, lines[1:]):
        if a.get("t") and b.get("t") and a["t"][1] > b["t"][0]:
            a["t"][1] = b["t"][0] = round((a["t"][1] + b["t"][0]) / 2, 2)
    snap(mp3, lines)
    for a, b in zip(lines, lines[1:]):  # câu trước không được lấn sang câu sau
        if a.get("t") and b.get("t") and a["t"][1] > b["t"][0]:
            a["t"][1] = b["t"][0] = round((a["t"][1] + b["t"][0]) / 2, 2)


def convert(mp3, dst):
    if not dst.exists() or dst.stat().st_mtime < mp3.stat().st_mtime:
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(mp3), "-map", "0:a", "-ac", "1",
                        "-b:a", "64k", "-map_metadata", "-1", str(dst)], check=True)

    def dur(p):
        return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                              "-of", "csv=p=0", str(p)]).decode().strip())

    a, b = dur(mp3), dur(dst)
    if abs(a - b) > 0.2:
        sys.exit(f"LỖI: {dst.name} dài {b:.2f}s, bản gốc {a:.2f}s (bị cắt?)")


def main():
    src = find_source()
    (ROOT / "audio" / "nghe").mkdir(parents=True, exist_ok=True)
    (ROOT / "img" / "nghe").mkdir(parents=True, exist_ok=True)
    nums = sorted({int(m.group(1)) for f in src.iterdir()
                   if (m := re.match(r"audio(\d+)\.(mp3|docx|txt)$", f.name))})
    data, todo = [], []
    glossary = {}
    for n in nums:
        f = src / f"audio{n}.json"
        if f.exists():
            for ln in json.loads(f.read_text(encoding="utf-8")).get("lines", []):
                for w, p, v in ln.get("words", []):
                    if v:
                        glossary.setdefault(w, [p, v])
    for n in nums:
        mp3, paragraphs = src / f"audio{n}.mp3", read_text(src, n)
        if not mp3.exists() or not paragraphs:
            print(f"Bài {n}: BỎ QUA, thiếu {'audio%d.mp3' % n if not mp3.exists() else 'lời bài'}")
            continue
        print(f"Bài {n}")
        meta_file = src / f"audio{n}.json"
        meta = json.loads(meta_file.read_text(encoding="utf-8")) if meta_file.exists() else {}
        old = {ln["zh"]: ln for ln in meta.get("lines", [])}
        lines, para = [], []
        for p, zh in ((p, zh) for p, text in enumerate(paragraphs) for zh in sentences([text])):
            para.append(p)  # giữ cách chia đoạn như trong file lời bài
            ln = dict(old.get(zh, {"zh": zh}))
            ln.setdefault("py", make_pinyin(zh))
            if "".join(w[0] for w in ln.get("words", [])) != "".join(re.findall(r"[一-鿿]", zh)):
                ln["words"] = draft_words(zh, glossary)
            lines.append(ln)
        if any("t" not in ln for ln in lines):
            align(mp3, lines, meta.get("spoken", ""))
        meta = {"title": meta.get("title", ""), "spoken": meta.get("spoken", ""),
                "level": meta.get("level", LEVEL), "lines": lines}
        meta_file.write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")

        convert(mp3, ROOT / "audio" / "nghe" / f"{n}.mp3")
        img = ""
        for ext in ("jpg", "jpeg", "png"):
            f = src / f"image{n}.{ext}"
            if f.exists():
                img = f"img/nghe/{n}.{ext}"
                shutil.copyfile(f, ROOT / img)
                break
        item = {"id": f"n{n}", "title": meta["title"] or f"Bài {n}", "level": meta["level"],
                "audio": f"audio/nghe/{n}.mp3", "img": img,
                "lines": [{"p": p, **{k: ln[k] for k in ("zh", "py", "t", "words") if k in ln}} for p, ln in zip(para, lines)]}
        data.append(item)
        missing = sorted({w for ln in lines for w, _, v in ln["words"] if not v})
        if missing:
            todo.append(f"Bài {n}: điền nghĩa trong {meta_file.name} cho các từ: {' '.join(missing)} "
                        "(và dò lại pinyin)")

    head = ("/* HUYEN DIEU · dữ liệu mục \"Nghe tự luyện\". FILE TỰ SINH bằng tools/build_nghe.py, đừng sửa tay.\n"
            "   p: số thứ tự đoạn. words: [chữ, pinyin, nghĩa tiếng Việt] của từng từ (tooltip, pinyin trên chữ). */\n")
    (ROOT / "nghe.js").write_text(head + "window.HD_NGHE = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n",
                                  encoding="utf-8", newline="\n")
    print(f"Đã ghi nghe.js: {len(data)} bài.")
    for t in todo:
        print("CẦN LÀM:", t)


if __name__ == "__main__":
    main()
