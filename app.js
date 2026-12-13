/* HUYEN DIEU · logic game. Dữ liệu bài học nằm trong data.js, file này thường không cần sửa. */
(function () {
  "use strict";
  var CFG = window.HD_CONFIG, RAW = window.HD_LESSONS;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var app = $("#app");

  /* ---------- dữ liệu ---------- */
  /* HSK 1 dùng id số (1, 2, 3…). HSK 2 và HSK 3 dùng id dạng "2-1", "3-1"… (xem cuối data.js) */
  var LEVEL_NAMES = { 1: "HSK 1", 2: "HSK 2", 3: "HSK 3" };
  function buildLessons(raw, level) {
    return (raw || []).map(function (l) {
      var num = level === 1 ? l.id : String(l.id).split("-").pop();
      return {
        id: l.id, level: level, num: num, zh: l.zh || "", topic: l.topic || "",
        words: (l.words || []).map(function (w) {
          return { hanzi: w[0], pinyin: w[1], vi: w[2] || "", audio: w[3] || "", pos: w[4] || "", lesson: l.id };
        })
      };
    });
  }
  var LESSONS = [].concat(buildLessons(RAW, 1), buildLessons(window.HD_LESSONS2, 2), buildLessons(window.HD_LESSONS3, 3));
  function lname(id) { if (String(id) === "all") return "Tổng hợp"; var m = /^(\d)-(\d+)$/.exec(String(id)); return m ? "HSK " + m[1] + " · Bài " + m[2] : "Bài " + id; }
  function lshort(id) { var m = /^(\d)-(\d+)$/.exec(String(id)); return m ? "H" + m[1] + "B" + m[2] : "B" + id; }
  var VLV = 1;                      /* trình độ đang xem ở mục Từ vựng; mặc định theo lớp của học sinh */
  function levelLessons(lv) { return LESSONS.filter(function (l) { return l.level === lv; }); }
  function levelWords(lv) { return [].concat.apply([], levelLessons(lv).map(function (l) { return l.words; })); }
  var ALL = [].concat.apply([], LESSONS.map(function (l) { return l.words; }));
  /* Khóa trình độ: học sinh lớp HSK n chỉ xem được HSK 1..n (HSK1 → chỉ HSK1, HSK2 → HSK1–2, HSK3 → tất cả). Giáo viên xem hết. */
  function maxLv() { return SESSION && SESSION.role === "student" ? Math.min(3, Math.max(1, +SESSION.level || 1)) : 3; }
  function lvOK(lv) { return (+lv || 1) <= maxLv(); }
  function lessonLv(id) { var m = /^(\d)-/.exec(String(id)); return m ? +m[1] : 1; }
  function allowedWords() { return [].concat.apply([], LESSONS.filter(function (l) { return lvOK(l.level); }).map(function (l) { return l.words; })); }
  function clampVLV() { if (!lvOK(VLV)) VLV = maxLv(); }
  function lvTabs(countFn) {
    var n = maxLv(); if (n < 2) return "";
    var a = []; for (var i = 1; i <= n; i++) a.push(i);
    return '<div class="lvtabs" role="tablist">' + a.map(function (k) {
      var c = countFn(k);
      return '<button class="lvtab' + (k === VLV ? " on" : "") + '" role="tab" aria-selected="' + (k === VLV) + '" data-lv="' + k + '">HSK ' + k + (c ? "" : "<small>sắp có</small>") + "</button>";
    }).join("") + "</div>";
  }
  function openCount() { return levelLessons(VLV).filter(function (l) { return l.words.length; }).length; }

  /* ---------- tiện ích ---------- */
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function fmtTime(s) { var m = Math.floor(s / 60), r = s % 60; return (m < 10 ? "0" : "") + m + ":" + (r < 10 ? "0" : "") + r; }
  var toastTimer;
  function toast(msg) { var t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 2600); }

  var ICONS = {
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/><path d="M9 8h7M9 12h5"/></svg>',
    speaker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/></svg>',
    chars: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h16M12 4v16M6 14c2 0 4 1 6 4M18 14c-2 0-4 1-6 4"/></svg>',
    abc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18l4-12 4 12M5.5 14h5M15 6v12M15 9h3a3 3 0 0 1 0 6h-3"/></svg>',
    swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/></svg>',
    match: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="6" height="6" rx="1.5"/><rect x="15" y="14" width="6" height="6" rx="1.5"/><path d="M9 7h3a3 3 0 0 1 3 3v4"/></svg>',
    cards: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="14" height="14" rx="2.5"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/></svg>',
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    keys: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M7 14h10"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h4v4M4 20 20 4M20 16v4h-4M4 4l5 5M15 15l5 5"/></svg>'
  };

  /* ---------- tiến độ (lưu trong trình duyệt) ---------- */
  var api = window.HD_API_CLIENT, SESSION = null, MY = { results: [], assignments: [] }, curAssign = null, queue = [], flushing = null;
  try { SESSION = JSON.parse(localStorage.getItem("hd-session") || "null"); } catch (e) { SESSION = null; }
  if (SESSION && SESSION.level) VLV = SESSION.level;
  function bestOf(lid, gid) {
    var best = 0, plays = 0;
    MY.results.forEach(function (r) { if (String(r.lesson) === String(lid) && r.game === gid) { plays++; if (r.pct > best) best = r.pct; } });
    return plays ? { best: best, plays: plays } : null;
  }

  /* ---------- hiệu ứng âm thanh (tạo bằng WebAudio, không cần file) ---------- */
  var muted = false, actx = null;
  try { muted = localStorage.getItem("hd-muted") === "1"; } catch (e) { /* bỏ qua */ }
  function paintMute() {
    var b = $("#mute"); if (!b) return;
    b.classList.toggle("off", muted);
    b.innerHTML = muted
      ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z" fill="currentColor"/><path d="M22 9l-6 6M16 9l6 6"/></svg>'
      : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>';
  }
  function beep(f, t0, dur, type, vol) {
    var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + t0;
    o.type = type || "sine"; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.16, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  var SEQ = {
    ok: [[660, 0, .1], [880, .09, .16]],
    combo: [[660, 0, .08], [880, .07, .08], [1175, .14, .2]],
    no: [[250, 0, .14, "triangle", .2], [180, .12, .22, "triangle", .2]],
    pair: [[740, 0, .08], [988, .08, .12]],
    flip: [[520, 0, .05, "triangle", .1]],
    win: [[523, 0, .12], [659, .11, .12], [784, .22, .12], [1047, .33, .32]],
    meh: [[392, 0, .14], [330, .14, .24]]
  };
  function sfx(name) {
    if (muted) return;
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === "suspended") actx.resume();
      (SEQ[name] || []).forEach(function (n) { beep(n[0], n[1], n[2], n[3], n[4]); });
    } catch (e) { /* bỏ qua */ }
  }

  /* ---------- âm thanh ---------- */
  var zhVoice = null, voiceWarned = false, curAudio = null, hasTTS = "speechSynthesis" in window;
  function pickVoice() {
    if (!hasTTS) return;
    var vs = speechSynthesis.getVoices();
    zhVoice = vs.filter(function (v) { return /zh[-_]CN/i.test(v.lang); })[0] || vs.filter(function (v) { return /^zh/i.test(v.lang); })[0] || null;
  }
  if (hasTTS) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function speak(w, slow) {
    try { if (curAudio) { curAudio.pause(); curAudio = null; } if (hasTTS) speechSynthesis.cancel(); } catch (e) { /* bỏ qua */ }
    if (w.audio) {
      var a = new Audio((CFG.audioBase || "") + w.audio); curAudio = a;
      a.play().catch(function () { tts(w, slow); });
      return;
    }
    tts(w, slow);
  }
  function tts(w, slow) {
    if (!hasTTS) { toast("Thiết bị này chưa hỗ trợ đọc tiếng Trung."); return; }
    if (!zhVoice && !voiceWarned && speechSynthesis.getVoices().length) { voiceWarned = true; toast("Máy bạn chưa có giọng đọc tiếng Trung nên âm thanh có thể không rõ. Hãy cài thêm giọng tiếng Trung trong Cài đặt của máy."); }
    var u = new SpeechSynthesisUtterance(w.hanzi);
    u.lang = "zh-CN"; u.rate = slow ? 0.55 : 0.8; if (zhVoice) u.voice = zhVoice;
    u.onerror = function () { toast("Không phát được âm thanh. Thử bật giọng đọc tiếng Trung trong cài đặt thiết bị."); };
    speechSynthesis.speak(u);
  }

  /* ---------- pinyin: đổi thanh điệu để tạo đáp án gây nhiễu ---------- */
  var TONES = { a: "āáǎà", e: "ēéěè", i: "īíǐì", o: "ōóǒò", u: "ūúǔù", "ü": "ǖǘǚǜ" }, MARK = {};
  Object.keys(TONES).forEach(function (b) { Array.from(TONES[b]).forEach(function (c, i) { MARK[c] = [b, i + 1]; }); });
  function toneVariants(py) {
    var chars = Array.from(py), out = [];
    chars.forEach(function (c, i) {
      if (!MARK[c]) return;
      for (var n = 1; n <= 4; n++) { if (n === MARK[c][1]) continue; var c2 = chars.slice(); c2[i] = TONES[MARK[c][0]][n - 1]; out.push(c2.join("")); }
    });
    return shuffle(out);
  }
  function plain(s) { return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/v/g, "u").replace(/[0-9\s'’\-]/g, ""); }

  /* ---------- danh sách game ---------- */
  var GAMES = [
    { id: "flash", name: "Thẻ ghi nhớ", desc: "Lật thẻ, tự chấm đã nhớ hay chưa.", icon: "cards", kind: "flash", type: "Ôn nhanh" },
    { id: "listen-hanzi", name: "Nghe → chọn chữ Hán", desc: "Nghe âm thanh, chọn đúng mặt chữ.", icon: "speaker", kind: "quiz", prompt: "audio", answer: "hanzi", type: "Nghe" },
    { id: "check", name: "Check từ vựng", desc: "Xem nghĩa tiếng Việt, gõ chữ Hán. Từ nào sai sẽ gặp lại ở cuối.", icon: "keys", kind: "check", type: "Gõ chữ" },
    { id: "hanzi-pinyin", name: "Chữ Hán → pinyin", desc: "Nhìn chữ, chọn phiên âm đúng.", icon: "chars", kind: "quiz", prompt: "hanzi", answer: "pinyin", type: "Mặt chữ" },
    { id: "pinyin-hanzi", name: "Pinyin → chữ Hán", desc: "Đọc pinyin, nhận ra mặt chữ.", icon: "abc", kind: "quiz", prompt: "pinyin", answer: "hanzi", type: "Pinyin" },
    { id: "match", name: "Ghép cặp", desc: "Nối chữ Hán với nghĩa tiếng Việt tương ứng.", icon: "match", kind: "match", type: "Mặt chữ" },
    { id: "dictation", name: "Nghe → gõ chữ Hán", desc: "Nghe rồi gõ lại bằng chữ Hán (cần bàn phím tiếng Trung).", icon: "keys", kind: "type", type: "Nghe" },
    { id: "write", name: "Tập viết chữ Hán", desc: "Xem thứ tự nét, tập viết ngay trên màn hình.", icon: "pen", kind: "write", type: "Viết" }
  ];
  window.HD_GAMES = GAMES;
  function gameById(id) { return GAMES.filter(function (g) { return g.id === id; })[0]; }
  var SHEETS = (window.HD_SHEETS || []).map(function (s) { s.name = s.title; return s; });
  window.HD_SHEETLIST = SHEETS;
  function sheetById(id) { return SHEETS.filter(function (s) { return s.id === id; })[0]; }

  /* ---------- trạng thái ---------- */
  var S = { view: "home", lesson: null, game: null }, timerId = null;
  function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } document.body.classList.remove("playing"); }
  function lessonById(id) {
    if (id === "all") return { id: "all", title: "Tổng hợp", topic: "Trộn từ tất cả bài " + LEVEL_NAMES[VLV], words: levelWords(VLV) };
    var l = LESSONS.filter(function (x) { return String(x.id) === String(id); })[0];
    return l ? { id: l.id, level: l.level, title: lname(l.id), topic: l.topic, words: l.words } : null;
  }
  /* Ôn tổng hợp: người học tự chọn các bài muốn trộn (lưu theo từng cấp độ) */
  function mixKey() { return "hd-mix:" + (SESSION ? SESSION.code : "") + ":" + VLV; }
  function mixOpen() { return levelLessons(VLV).filter(function (l) { return l.words.length; }); }
  function mixSel() {
    var ids = mixOpen().map(function (l) { return String(l.id); }), sel = null;
    try { sel = JSON.parse(localStorage.getItem(mixKey()) || "null"); } catch (e) { sel = null; }
    sel = Array.isArray(sel) ? sel.filter(function (x) { return ids.indexOf(String(x)) >= 0; }) : null;
    return sel && sel.length ? sel : ids;
  }
  function setMixSel(a) { try { localStorage.setItem(mixKey(), JSON.stringify(a)); } catch (e) { /* bỏ qua */ } }
  function mixLesson() {
    var sel = mixSel(), LL = mixOpen().filter(function (l) { return sel.indexOf(String(l.id)) >= 0; });
    return { id: "all", title: "Tổng hợp", topic: "Trộn từ " + LL.length + " bài", words: [].concat.apply([], LL.map(function (l) { return l.words; })), mix: true };
  }
  function setRight(html) { $("#hdr-right").innerHTML = html || ""; paintNav(); }

  /* ---------- điều hướng ---------- */
  function nav(h) { if (location.hash === h) route(); else location.hash = h; }
  /* [ĐỢT 3] Nạp script theo nhu cầu: textbook.js (bài khóa) và teacher.js (giáo viên) không còn nằm trong lần tải đầu. */
  var LAZY = {};
  function loadJs(src, cb) {
    if (LAZY[src] === true) return cb();
    if (LAZY[src]) { LAZY[src].push(cb); return; }
    LAZY[src] = [cb];
    app.innerHTML = '<p class="sub" role="status" style="padding:24px 4px">Đang tải…</p>';
    var add = function () {
      var s = document.createElement("script"); s.src = src;
      s.onload = function () { var l = LAZY[src]; LAZY[src] = true; l.forEach(function (f) { f(); }); };
      s.onerror = function () { LAZY[src] = null; app.innerHTML = '<section class="card"><p class="sub">Không tải được nội dung. Kiểm tra mạng rồi thử lại.</p><button class="btn" id="lazyretry">Thử lại</button></section>'; var b = $("#lazyretry"); if (b) b.onclick = route; };
      document.head.appendChild(s);
    };
    /* hỏi lại máy chủ trước khi nạp, để không dùng bản cũ còn trong bộ nhớ đệm trình duyệt; mất mạng thì vẫn nạp như thường */
    try { fetch(src, { cache: "no-cache" }).then(function (r) { return r.text(); }).then(add, add); } catch (e) { add(); }
  }
  function route() {
    stopTimer(); if (window.HD_WRITE) window.HD_WRITE.stop();
    try { if (hasTTS) speechSynthesis.cancel(); } catch (e) { /* bỏ qua */ }
    var h = location.hash.replace("#", "");
    if (!SESSION) return renderLogin();
    if (!h && SESSION.role === "teacher") h = "giao-vien";
    if (h === "giao-vien" && SESSION.role === "teacher" && !window.HD_TEACHER) return loadJs("teacher.js", function () { if (window.HD_TEACHER) window.HD_TEACHER.init(window.HD); route(); });   /* [ĐỢT 3] nạp lười */
    if (h === "giao-vien" && SESSION.role === "teacher") { S.view = "teacher"; setRight(""); return window.HD_TEACHER.render(); }
    if (h === "lich-su" && SESSION.role === "student") return renderHistory();
    if (h === "tra-tu" && window.HD_SEARCH) { S.view = "search"; curAssign = null; setRight(""); return window.HD_SEARCH.render(); }
    if (h === "luyen-nghe" && window.HD_LISTEN && SESSION.role) { S = { view: "listen", lesson: lessonById("all") }; curAssign = null; setRight(""); return window.HD_LISTEN.render(); }
    var mn = /^nghe-tu-luyen(?:-(\w+))?$/.exec(h);   /* Nghe tự luyện (HSK3), xem nghe-page.js */
    if (mn && window.HD_NGHEV) {
      if (!lvOK(3)) { toast("Mục này dành cho lớp HSK 3."); return nav("#home"); }
      S = { view: "nghe", lesson: null, game: null }; curAssign = null; setRight("");
      if (window.HD_NGHEV.render(mn[1])) return;
      return nav("#nghe-tu-luyen");
    }
    if (h === "tu-vung") return renderVocab();
    if ((h === "bai-khoa" || /^hoc-[\d-]+$/.test(h)) && !window.HD_TB) return loadJs("textbook.js", route);   /* [ĐỢT 3] nạp lười (626 KB) */
    if (h === "bai-khoa") return renderTBList();
    var mh = /^hoc-([\d-]+)$/.exec(h);
    if (mh && !lvOK(lessonLv(mh[1]))) { toast("Bài này thuộc trình độ cao hơn lớp của bạn."); return nav("#bai-khoa"); }
    if (mh && window.HD_TBV && window.HD_TBV.has(mh[1])) { S = { view: "tb", lesson: lessonById(mh[1]), game: null }; curAssign = null; setRight(""); window.HD_TBV.render(mh[1]); window.scrollTo(0, 0); return; }
    if (h === "bai-tap") return renderAssignments();
    if (!/^(bai-[\d-]+|tong-hop)$/.test(h)) curAssign = null;
    var m = /^bai-([\d-]+)$/.exec(h);
    if (m && !curAssign && !lvOK(lessonLv(m[1]))) { toast("Bài này thuộc trình độ cao hơn lớp của bạn."); return nav("#tu-vung"); }
    if (m && lessonById(m[1]) && lessonById(m[1]).words.length) return renderLesson(lessonById(m[1]));
    if (h === "tong-hop" && levelWords(VLV).length) return renderLesson(curAssign ? lessonById("all") : mixLesson());
    if (h && h !== "home") toast("Không tìm thấy trang này, đã về Trang chủ.");
    renderHome();
  }
  window.addEventListener("hashchange", route);
  (function () {
    var b = document.createElement("button");
    b.type = "button"; b.className = "totop"; b.hidden = true; b.setAttribute("aria-label", "Lên đầu trang"); b.textContent = "↑";
    b.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });
    document.body.appendChild(b);
    var tk = false;
    window.addEventListener("scroll", function () {
      if (tk) return; tk = true;
      requestAnimationFrame(function () { tk = false; b.hidden = window.scrollY < 900; });
    }, { passive: true });
  })();

  /* ---------- Bài khóa: danh sách theo cấp độ, từng bài ---------- */
  function renderTBList() {
    S = { view: "tblist", lesson: null, game: null }; curAssign = null; clampVLV();
    var has = function (id) { return !!(window.HD_TBV && window.HD_TBV.has(id)); };
    var LL = levelLessons(VLV), ready = LL.filter(function (l) { return has(l.id); });
    setRight('<span class="chip">' + LEVEL_NAMES[VLV] + " · " + ready.length + "/" + LL.length + " bài</span>");
    var tabs = lvTabs(function (n) { return levelLessons(n).filter(function (l) { return has(l.id); }).length; });
    var html = previewBanner() + '<div class="home-head"><h1 class="h1">Bài khóa ' + LEVEL_NAMES[VLV] + '</h1><p class="sub">Mỗi bài gồm bài khóa có ghi âm, giải thích từ mới, ngữ pháp và bài luyện tập.</p></div>' + tabs + '<div class="lesson-grid">';
    if (!LL.length) html += '<section class="card lvsoon"><p class="sub">' + LEVEL_NAMES[VLV] + " đang được chuẩn bị.</p></section>";
    LL.forEach(function (l) {
      var T = has(l.id) ? window.HD_TB[l.id] : null;
      if (T) html += '<button class="lcard" data-go="hoc-' + l.id + '"><span class="num">' + l.num + '</span><span class="name">Bài ' + l.num + '</span><span class="meta hzm">' + esc(T.zh || l.zh || "") + '</span><span class="meta">' + T.texts.filter(function (x) { return !x.rhyme; }).length + " bài khóa" + (T.grammar.length ? " · " + T.grammar.length + " ngữ pháp" : " · có ghi âm") + '</span><span><span class="pill" style="background:var(--accent);color:var(--accent-ink)">Học ngay</span></span></button>';
      else html += '<div class="lcard locked" aria-disabled="true"><span class="num">' + l.num + '</span><span class="name">Bài ' + l.num + '</span><span class="meta hzm">' + esc(l.zh || l.topic || "") + '</span><span><span class="pill">Sắp có</span></span></div>';
    });
    app.innerHTML = html + "</div>";
  }

  /* ---------- trang chủ ---------- */
  function playedCount(lid) { return GAMES.filter(function (g) { return bestOf(lid, g.id); }).length; }
  function renderVocab() {
    S.view = "vocab"; curAssign = null; clampVLV();
    var LL = levelLessons(VLV), open = LL.filter(function (l) { return l.words.length; });
    setRight('<span class="chip">' + LEVEL_NAMES[VLV] + (LL.length ? " · " + open.length + "/" + LL.length + " bài" : " · sắp có") + "</span>");
    var tabs = lvTabs(function (n) { return levelLessons(n).filter(function (l) { return l.words.length; }).length; });
    var html = previewBanner() + '<div class="home-head"><h1 class="h1">Từ vựng ' + LEVEL_NAMES[VLV] + '</h1><p class="sub">Chọn một bài, mỗi bài có nhiều trò chơi: nghe, mặt chữ và pinyin.</p></div>' + tabs;
    if (!LL.length) { app.innerHTML = html + '<section class="card lvsoon"><h2 class="h1" style="font-size:20px">' + LEVEL_NAMES[VLV] + ' sắp có</h2><p class="sub">Từ vựng ' + LEVEL_NAMES[VLV] + " đang được chuẩn bị, bạn quay lại sau nhé.</p></section>"; return; }
    html += '<div class="lesson-grid">';
    if (open.length > 1) {
      html += '<button class="lcard all" data-go="tong-hop"><span class="ico">' + ICONS.shuffle + '</span><span><span class="name">Ôn tổng hợp</span><br><span class="meta">Tự chọn các bài muốn trộn · đang chọn ' + mixLesson().words.length + " từ của " + mixSel().length + "/" + open.length + ' bài</span></span><span class="go pill" style="background:var(--panel-2);color:var(--panel-ink)">Chơi ngay</span></button>';
    }
    LL.forEach(function (l) {
      if (l.words.length) {
        var p = playedCount(l.id), pct = Math.round(p / GAMES.length * 100);
        html += '<button class="lcard" data-go="bai-' + l.id + '"><span class="num">' + l.num + '</span><span class="name">Bài ' + l.num + '</span><span class="meta">' + esc(l.topic || LEVEL_NAMES[VLV]) + " · " + l.words.length + ' từ</span><span class="meta">' + p + "/" + GAMES.length + ' game đã chơi</span><span class="bar"><i style="width:' + pct + '%"></i></span></button>';
      } else {
        html += '<div class="lcard locked" aria-disabled="true"><span class="num">' + l.num + '</span><span class="name">Bài ' + l.num + '</span><span class="meta">Chưa có từ vựng</span><span><span class="pill">Sắp có</span></span></div>';
      }
    });
    app.innerHTML = html + "</div>";
  }


  /* ---------- trang chủ (trang chào) và thanh điều hướng ---------- */
  var MQ = { q: null, answered: false }, qShift = 0;
  var NAV = [
    { id: "home", label: "Trang chủ", href: "#home" },
    { id: "tu-vung", label: "Từ vựng", href: "#tu-vung" },
    { id: "bai-tap", label: "Bài tập", href: "#bai-tap" },
    { id: "bai-khoa", label: "Bài khóa", href: "#bai-khoa" },
    { id: "luyen-nghe", label: "Luyện nghe", href: "#luyen-nghe" },
    { id: "nghe-tu-luyen", label: "Nghe tự luyện", href: "#nghe-tu-luyen", lv: 3 }
  ];
  function paintNav() {
    var n = $("#mainnav"); if (!n) return;
    if (!SESSION || S.view === "login" || S.view === "teacher") { n.hidden = true; return; }
    n.hidden = false;
    var sb = $("#srchbtn"); if (sb) sb.classList.toggle("on", S.view === "search");
    var act = S.view === "home" ? "home" : S.view === "assign" ? "bai-tap" : S.view === "history" ? "" : S.view === "listen" ? "luyen-nghe" : S.view === "nghe" ? "nghe-tu-luyen" : (S.view === "tb" || S.view === "tblist") ? "bai-khoa" : (curAssign ? "bai-tap" : "tu-vung"), pend = pendingCount();
    n.innerHTML = NAV.filter(function (it) { return !it.lv || (window.HD_NGHEV && lvOK(it.lv)); }).map(function (it) {
      if (it.soon) return '<span class="nv soon" aria-disabled="true">' + it.label + "<small>Sắp có</small></span>";
      return '<a class="nv' + (it.id === act ? " on" : "") + '" href="' + it.href + '"' + (it.id === act ? ' aria-current="page"' : "") + ">" + it.label + (it.id === "bai-tap" && pend ? '<b class="dot">' + pend + "</b>" : "") + "</a>";
    }).join("");
    var cur = n.querySelector(".on"); if (cur && n.scrollWidth > n.clientWidth) n.scrollLeft = Math.max(0, cur.offsetLeft - 24);
  }
  function localDay(d) { return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function streakInfo() {
    var days = {}; MY.results.forEach(function (r) { days[localDay(new Date(r.t))] = 1; });
    var d = new Date(), today = !!days[localDay(d)], n = 0;
    if (!today) d.setDate(d.getDate() - 1);
    while (days[localDay(d)]) { n++; d.setDate(d.getDate() - 1); }
    return { n: n, today: today };
  }
  /* Ôn theo lịch (kiểu Leitner): sai -> hộp 0, ôn lại sau 1 ngày; đúng khi đã đến hạn -> lên hộp, lần sau sau 3 ngày, rồi 7 ngày; đúng 3 lần liên tiếp thì xong */
  var REVIEW_GAP = [1, 3, 7], DAY_MS = 86400000;
  function reviewState() {
    var m = {}, now = Date.now(), ev = [];
    MY.results.forEach(function (r) {
      if (r.game === "write" || !r.words) return;
      var wr = {}; (r.wrong || []).forEach(function (h) { wr[h] = 1; });
      var ts = new Date(r.t).getTime();
      r.words.forEach(function (h) { ev.push({ h: h, ts: ts, bad: !!wr[h] }); });
    });
    ev.sort(function (a, b) { return a.ts - b.ts; });
    ev.forEach(function (e) {
      var x = m[e.h];
      if (e.bad) { m[e.h] = { box: 0, due: e.ts + REVIEW_GAP[0] * DAY_MS, done: false }; return; }
      if (!x || x.done) return;
      if (e.ts >= x.due) { x.box++; if (x.box >= REVIEW_GAP.length) x.done = true; else x.due = e.ts + REVIEW_GAP[x.box] * DAY_MS; }
    });
    return { m: m, now: now };
  }
  function weakWords() {
    var st = reviewState(), list = Object.keys(st.m).map(function (h) { var x = st.m[h]; x.h = h; return x; })
      .filter(function (x) { return !x.done && x.due <= st.now; })
      .sort(function (a, b) { return a.box - b.box || a.due - b.due; }).slice(0, 10);
    return list.map(function (x) { return ALL.filter(function (w) { return w.hanzi === x.h; })[0]; }).filter(Boolean);
  }
  function reviewLater() {
    var st = reviewState(); return Object.keys(st.m).filter(function (h) { return !st.m[h].done && st.m[h].due > st.now; }).length;
  }
  /* Mục tiêu tuần + huy hiệu (tính từ lịch sử kết quả, không cần máy chủ) */
  var WEEK_GOAL = 5;
  function myStats() {
    var days = {}, correct = 0, perfect = 0, asg = {};
    MY.results.forEach(function (r) {
      days[localDay(new Date(r.t))] = 1; correct += +r.score || 0;
      if (r.total >= 5 && r.pct >= 100) perfect++;
      if (r.assignmentId) asg[r.assignmentId] = 1;
    });
    var best = 0, run = 0, keys = Object.keys(days).map(function (k) { var p = k.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]).getTime(); }).sort(function (a, b) { return a - b; });
    keys.forEach(function (t, i) { run = i && Math.round((t - keys[i - 1]) / DAY_MS) === 1 ? run + 1 : 1; if (run > best) best = run; });
    var st = reviewState(), mastered = Object.keys(st.m).filter(function (h) { return st.m[h].done; }).length;
    return { days: days, best: best, correct: correct, perfect: perfect, asg: Object.keys(asg).length, mastered: mastered };
  }
  var BADGES = [
    { id: "s3", ic: "🔥", n: "3 ngày liền", d: "Học 3 ngày liên tiếp", ok: function (s) { return s.best >= 3; } },
    { id: "s7", ic: "🌟", n: "7 ngày liền", d: "Học 7 ngày liên tiếp", ok: function (s) { return s.best >= 7; } },
    { id: "s14", ic: "🏅", n: "14 ngày liền", d: "Học 14 ngày liên tiếp", ok: function (s) { return s.best >= 14; } },
    { id: "c100", ic: "💯", n: "100 câu đúng", d: "Trả lời đúng tổng cộng 100 câu", ok: function (s) { return s.correct >= 100; } },
    { id: "c500", ic: "🚀", n: "500 câu đúng", d: "Trả lời đúng tổng cộng 500 câu", ok: function (s) { return s.correct >= 500; } },
    { id: "p1", ic: "🎯", n: "Điểm tuyệt đối", d: "Đúng 100% một lượt (từ 5 câu)", ok: function (s) { return s.perfect >= 1; } },
    { id: "a1", ic: "📘", n: "Bài tập đầu tiên", d: "Nộp 1 bài tập giáo viên giao", ok: function (s) { return s.asg >= 1; } },
    { id: "a5", ic: "🎓", n: "Chăm bài tập", d: "Nộp 5 bài tập giáo viên giao", ok: function (s) { return s.asg >= 5; } },
    { id: "m10", ic: "🧠", n: "Nhớ lâu", d: "Ôn thuộc 10 từ từng làm sai", ok: function (s) { return s.mastered >= 10; } }
  ];
  function badgeKey() { return "hd-badges-" + (SESSION ? SESSION.code : ""); }
  function earnedBadges() { var s = myStats(); return BADGES.filter(function (b) { return b.ok(s); }).map(function (b) { return b.id; }); }
  function checkNewBadges(silent) {
    if (!SESSION || SESSION.role !== "student") return;
    var now = earnedBadges(), seen = null;
    try { seen = JSON.parse(localStorage.getItem(badgeKey()) || "null"); } catch (e) { seen = null; }
    if (seen && !silent) {
      var nw = BADGES.filter(function (b) { return now.indexOf(b.id) >= 0 && seen.indexOf(b.id) < 0; });
      if (nw.length) toast("Huy hiệu mới: " + nw[0].ic + " " + nw[0].n + "!");
    }
    if (!seen || !silent) { try { localStorage.setItem(badgeKey(), JSON.stringify(now)); } catch (e) { /* bỏ qua */ } }
  }
  function goalCard() {
    var s = myStats(), d = new Date(), dow = (d.getDay() + 6) % 7, mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow), dots = "", n = 0, names = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
    for (var i = 0; i < 7; i++) { var dd = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i), on = !!s.days[localDay(dd)]; if (on) n++; dots += '<span class="gd' + (on ? " on" : "") + (i === dow ? " today" : "") + '"><i>' + (on ? "✓" : "") + "</i>" + names[i] + "</span>"; }
    var got = earnedBadges();
    var left = Math.max(0, WEEK_GOAL - n);
    return '<section class="card hub-card goalbox"><div class="eyebrow">Mục tiêu tuần này</div><p class="goal-t"><b>' + Math.min(n, 7) + "/" + WEEK_GOAL + "</b> ngày đã học · " + (left ? "còn " + left + " ngày nữa là đạt mục tiêu" : "bạn đã đạt mục tiêu tuần! 🎉") + '</p><div class="gdots">' + dots + '</div><div class="eyebrow" style="margin-top:14px">Huy hiệu (' + got.length + "/" + BADGES.length + ')</div><div class="badges">' + BADGES.map(function (b) { var ok = got.indexOf(b.id) >= 0; return '<div class="bdg' + (ok ? " on" : "") + '" title="' + esc(b.d) + '"><span class="bi">' + (ok ? b.ic : "🔒") + '</span><b>' + esc(b.n) + "</b><small>" + esc(b.d) + "</small></div>"; }).join("") + "</div></section>";
  }
  /* luyện viết một từ (gọi từ mục Tra từ) */
  function writeWord(w, onExit) {
    var L = LESSONS.filter(function (l) { return l.words.indexOf(w) >= 0; })[0] || lessonById("all");
    S = { view: "write", lesson: L, game: null, fromSearch: true }; curAssign = null; stopTimer(); setRight("");
    var back = function () { S = { view: "search", lesson: null, game: null }; onExit(); };
    if (!window.HD_WRITE || !window.HD_WRITE.start({ target: [w], words: [w], lessonId: L.id, onRecord: record, onExit: back })) back();
  }
  function startWeak() {
    var ws = weakWords(); if (ws.length < 2) { toast("Chưa có đủ từ cần ôn."); return; }
    var pick = ["listen-hanzi", "hanzi-pinyin", "check", "pinyin-hanzi"][Math.floor(Math.random() * 4)];
    S = { view: "home", lesson: lessonById("all") }; curAssign = null; startGame(pick, ws);
  }
  function dayNum() { var d = new Date(); return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000); }
  function greeting() { var h = new Date().getHours(); return h < 11 ? "Chào buổi sáng" : h < 14 ? "Chào buổi trưa" : h < 18 ? "Chào buổi chiều" : "Chào buổi tối"; }
  function dailyQuote() { var Q = window.HD_QUOTES || []; return Q.length ? Q[(dayNum() + qShift) % Q.length] : null; }
  /* Phạm vi "Bài tập nhỏ hôm nay": theo bài giáo viên đã giao xa nhất (cùng trình độ, từ Bài 1 đến bài đó);
     chưa có bài giao thì lấy các bài đã có từ vựng của trình độ lớp. */
  function miniPool() {
    var best = null;
    if (SESSION && SESSION.role === "student") MY.assignments.forEach(function (a) {
      var L = LESSONS.filter(function (x) { return String(x.id) === String(a.lesson); })[0]; if (!L || !lvOK(L.level)) return;
      if (!best || L.level > best.level || (L.level === best.level && +L.num > +best.num)) best = { level: L.level, num: +L.num };
    });
    var lv = best ? best.level : maxLv(), upto = best ? best.num : 0;
    var LL = levelLessons(lv).filter(function (l) { return l.words.length && (!upto || +l.num <= upto); });
    var pool = [].concat.apply([], LL.map(function (l) { return l.words; }));
    if (pool.length < 4) { pool = allowedWords(); upto = 0; lv = 0; }
    return { pool: pool, lv: lv, upto: upto };
  }
  function newMini() {
    var P = miniPool(), pool = P.pool;
    if (!pool.length) { MQ.q = null; return; }
    var w = pool[(dayNum() * 7 + qShift * 3 + Math.floor(Math.random() * 1000)) % pool.length];
    MQ.q = buildQuestion(gameById("listen-hanzi"), w, pool); MQ.answered = false;
    MQ.scope = P.lv ? "HSK " + P.lv + (P.upto ? " · Bài 1–" + P.upto : "") : "";
  }
  function miniHtml() {
    if (!MQ.q) return '<p class="sub" style="margin:0">Chưa có từ vựng để luyện.</p>';
    var q = MQ.q;
    return '<p class="sub" style="margin:0 0 10px">Nghe và chọn chữ Hán đúng.</p><button class="mq-spk" data-mqspeak="1">' + ICONS.speaker + ' Nghe</button><div class="mq-opts">' + q.opts.map(function (o, i) {
      var cl = MQ.answered ? (o.ok ? " correct" : (o.picked ? " wrong" : " dim")) : "";
      return '<button class="mq-opt' + cl + '" data-mq="' + i + '"' + (MQ.answered ? " disabled" : "") + ">" + esc(o.text) + "</button>";
    }).join("") + '</div><div class="mq-fb">' + (MQ.answered ? (q.opts.filter(function (o) { return o.picked; })[0].ok ? '<b class="ok">Chính xác!</b> ' : '<b class="no">Chưa đúng.</b> ') + '<span class="hzs">' + esc(q.w.hanzi) + "</span> · " + esc(q.w.pinyin) + " — " + esc(q.w.vi) : "") + "</div>";
  }
  /* ---------- bảng xếp hạng thi đua ---------- */
  var BOARD = { per: "week", data: null, t: 0, lv: 0 };
  function boardCard() {
    return '<section class="board" id="board"><div class="board-h"><div><div class="eyebrow">Thi đua</div></div><div class="seg"><button data-bp="week" class="' + (BOARD.per === "week" ? "on" : "") + '">Tuần này</button><button data-bp="month" class="' + (BOARD.per === "month" ? "on" : "") + '">Tháng này</button></div></div><div class="board-body" id="board-body"><p class="sub">Đang tải bảng xếp hạng…</p></div></section>';
  }
  function boardRows(rows, mine) {
    return rows.length ? rows.map(function (x) { return '<li class="br r' + x.r + (x.me || (mine && x.name === mine) ? " me" : "") + '"><span class="rk">' + x.r + '</span><span class="bn"><b>' + esc(x.name) + "</b>" + (x.sub ? "<small>" + esc(x.sub) + "</small>" : "") + '</span><span class="bp">' + esc(x.val) + "</span></li>"; }).join("") : "";
  }
  function paintBoard() {
    var el = document.getElementById("board-body"); if (!el) return;
    document.querySelectorAll("[data-bp]").forEach(function (b) { b.classList.toggle("on", b.dataset.bp === BOARD.per); });
    if (!BOARD.data) { el.innerHTML = '<p class="sub">Chưa tải được bảng xếp hạng. Thử tải lại trang sau.</p>'; return; }
    var d = BOARD.data[BOARD.per] || { students: [], classes: [] }, per = BOARD.per === "week" ? "tuần này" : "tháng này";
    var cls = boardRows(d.classes.map(function (c, i) { return { r: i + 1, name: c.c, sub: c.act + "/" + c.n + " bạn đã luyện", val: c.avg + " đ/bạn", me: c.c === SESSION.cls }; }));
    var stu = boardRows(d.students.map(function (s) { return { r: s.r, name: s.n, sub: s.c, val: s.p + " đ", me: s.me }; }));
    if (d.me && d.me.r > 10) stu += '<li class="br gap">…</li><li class="br me"><span class="rk">' + d.me.r + '</span><span class="bn"><b>Bạn</b></span><span class="bp">' + d.me.p + " đ</span></li>";
    var note = SESSION.role === "student" && !d.me ? '<p class="t-sub" style="margin:8px 0 0">Bạn chưa có điểm ' + per + ". Làm một bài để lên bảng nhé!</p>" : "";
    el.innerHTML = '<div class="board-grid"><div class="card bcol"><h3>Xếp hạng lớp · HSK ' + (BOARD.lv || VLV) + '</h3>' + (cls ? '<ol class="bl">' + cls + "</ol>" : '<p class="t-empty">Chưa có lớp nào.</p>') + '</div><div class="card bcol"><h3>Bảng chung HSK ' + (BOARD.lv || VLV) + ' · top 10</h3>' + (stu ? '<ol class="bl">' + stu + "</ol>" : '<p class="t-empty">Chưa có ai có điểm ' + per + ".</p>") + note + "</div></div>" +
      '<details class="board-how"><summary>Cách tính điểm</summary><p>Mỗi lượt làm được tối đa 10 điểm (đúng 100% là 10 điểm, đúng 70% là 7 điểm), tính tối đa 12 lượt mỗi ngày, lượt phải từ 5 câu trở lên. Nộp bài tập giáo viên giao đúng hạn được thêm 20 điểm cho mỗi bài. Xếp hạng lớp theo điểm trung bình mỗi bạn nên lớp ít người vẫn công bằng. Bảng làm mới mỗi tuần và mỗi tháng.</p></details>';
  }
  function loadBoard(force) {
    if (BOARD.data && !force && BOARD.lv === VLV && Date.now() - BOARD.t < 60000) return paintBoard();
    api.call("board", { code: SESSION.code, level: VLV }).then(function (r) { if (r && r.ok) { BOARD.data = r.board; BOARD.t = Date.now(); BOARD.lv = r.level || VLV; } paintBoard(); });
  }
  function renderHome() {
    S.view = "home"; curAssign = null; setRight("");
    var first = SESSION.role === "teacher" ? "thầy/cô" : SESSION.name.trim().split(/\s+/).slice(-1)[0];
    var q = dailyQuote(), pend = pendingCount();
    if (!MQ.q) newMini();
    var hero = q ? '<section class="hero" data-char="' + esc(q[0].charAt(0)) + '"><div class="hero-top"><span class="pchip">LỜI CHÚC HÔM NAY</span></div><div class="hero-q">' + esc(q[0]) + '</div><div class="hero-py">' + esc(q[1]) + '</div><div class="hero-vi">' + esc(q[2]) + '</div></section>' : "";
    var tiles = '<div class="hub-tiles"><a class="htile" href="#tu-vung"><span class="hn">' + openCount() + '</span><span class="hl">Từ vựng</span><span class="hs">' + allowedWords().length + ' từ · ' + GAMES.length + ' game</span></a>' +
      '<a class="htile' + (pend ? " alert" : "") + '" href="#bai-tap"><span class="hn">' + pend + '</span><span class="hl">Bài tập</span><span class="hs">' + (pend ? "bài chưa làm" : "đã làm hết") + '</span></a>' +
      '<a class="htile" href="#bai-khoa"><span class="hn">📖</span><span class="hl">Bài khóa</span><span class="hs">Bài khóa · ngữ pháp</span></a><a class="htile" href="#luyen-nghe"><span class="hn">🎧</span><span class="hl">Luyện nghe</span><span class="hs">Nghe câu, chọn nghĩa</span></a></div>';
    var st = SESSION.role === "student" ? streakInfo() : null, weak = SESSION.role === "student" ? weakWords() : [];
    var streak = st ? '<span class="streak' + (st.n ? " on" : "") + '">' + (st.n ? "Chuỗi " + st.n + " ngày" + (st.today ? "" : " · hôm nay chưa luyện") : "Hôm nay hãy luyện một lượt nhé") + "</span>" : "";
    var weakCard = SESSION.role === "student" ? '<section class="card hub-card weakbox"><div class="eyebrow">Đến hạn ôn lại hôm nay</div>' + (weak.length >= 2 ? '<div class="weak-chips">' + weak.map(function (w) { return '<span class="wc"><span class="hz">' + esc(w.hanzi) + "</span>" + esc(w.pinyin) + "</span>"; }).join("") + '</div><button class="btn small" data-weak="1">Ôn ' + weak.length + " từ này</button>" : '<p class="sub" style="margin:6px 0 0">Hôm nay chưa có từ nào đến hạn ôn.' + (reviewLater() ? " Còn " + reviewLater() + " từ sẽ đến hạn trong vài ngày tới." : " Từ nào bạn làm sai, web sẽ nhắc lại sau 1, 3 và 7 ngày.") + "</p>") + "</section>" : "";
    app.innerHTML = previewBanner() + '<div class="home-head"><div class="hh-row"><h1 class="h1">' + greeting() + ", " + esc(first) + '!</h1>' + streak + '</div><p class="sub">' + (SESSION.role === "student" && pend ? "Bạn có " + pend + " bài tập chưa làm. " : "") + 'Hôm nay học một chút nhé.</p></div>' + hero + boardCard() + weakCard + (SESSION.role === "student" ? goalCard() : "") +
      '<div class="hub-grid"><section class="card hub-card"><div class="eyebrow">Bài tập nhỏ hôm nay' + (MQ.scope ? ' <span class="mq-scope">' + esc(MQ.scope) + "</span>" : "") + '</div><div id="mini">' + miniHtml() + '</div><button class="btn ghost small" data-mq-new="1" style="margin-top:12px">Câu khác</button></section><section class="card hub-card"><div class="eyebrow">Đi tới</div>' + tiles + "</section></div>";
    /* [ĐỢT 2] Việc cần làm lên đầu: bài tập nhỏ + "Đi tới", rồi "Đến hạn ôn", rồi lời chúc, xếp hạng, mục tiêu. */
    var hh = app.querySelector(".home-head"), hg = app.querySelector(".hub-grid"), wb = app.querySelector(".weakbox");
    if (hh && hg) { hh.parentNode.insertBefore(hg, hh.nextSibling); if (wb) hg.parentNode.insertBefore(wb, hg.nextSibling); }
    loadBoard(); checkNewBadges(true);
  }

  /* ---------- trang bài học ---------- */
  function renderLesson(L) {
    S.view = "lesson"; S.lesson = L;
    setRight('<span class="chip">' + L.words.length + " từ</span>");
    var rows = L.words.map(function (w, i) {
      return '<div class="wrow"><span class="hz">' + esc(w.hanzi) + '</span><span><span class="py">' + esc(w.pinyin) + (L.id === "all" ? '<span class="tag">' + lshort(w.lesson) + "</span>" : "") + (w.pos ? '<span class="pos">' + esc(w.pos) + "</span>" : "") + '</span><br><span class="vi">' + esc(w.vi) + '</span></span><span class="rowbtns"><button class="spk" data-write="' + i + '" aria-label="Tập viết ' + esc(w.hanzi) + '" title="Tập viết">' + ICONS.pen + '</button><button class="spk" data-say="' + i + '" aria-label="Nghe ' + esc(w.hanzi) + '">' + ICONS.speaker + "</button></span></div>";
    }).join("");
    var cards = GAMES.map(function (g) {
      var b = bestOf(L.id, g.id);
      var best = b && b.plays ? "Điểm cao nhất: <b>" + b.best + "%</b> · " + b.plays + " lượt" : "Chưa chơi";
      return '<button class="gcard' + (g.id === "flash" ? " first" : "") + '" data-game="' + g.id + '"><span class="gico">' + ICONS[g.icon] + '</span><span class="gtype">' + (g.id === "flash" ? "Bước 1 · Ôn trước" : g.type) + '</span><span class="gname">' + g.name + '</span><span class="gdesc">' + g.desc + '</span><span class="gbest">' + best + "</span></button>";
    }).join("");
    app.innerHTML = '<button class="back" data-go="tu-vung">' + ICONS.back + 'Từ vựng</button>' +
      '<div class="lesson-title"><h1 class="h1">' + (L.id === "all" ? "Ôn tổng hợp" : lname(L.id).replace(/^HSK 1 · /, "") + (L.topic ? " · " + esc(L.topic) : "")) + '</h1><p class="sub">Bắt đầu với Thẻ ghi nhớ để xem từ nào đã nhớ, từ nào chưa, rồi chơi các game khác.</p></div>' +
      (L.mix ? mixPicker() : "") +
      '<div class="lesson-wrap"><section class="card"><div class="eyebrow">Từ vựng · nhấn loa để nghe</div><div class="wlist">' + rows + '</div></section>' +
      '<section><div class="eyebrow section-label">Trò chơi</div><div class="games">' + cards + "</div></section></div>";
  }

  function mixPicker() {
    var sel = mixSel(), LL = mixOpen();
    return '<section class="card mixpick"><div class="eyebrow">Chọn các bài muốn trộn</div><div class="mix-chips">' + LL.map(function (l) {
      var on = sel.indexOf(String(l.id)) >= 0;
      return '<button class="mchip' + (on ? " on" : "") + '" data-mix="' + l.id + '" aria-pressed="' + on + '">Bài ' + l.num + "<small>" + l.words.length + " từ</small></button>";
    }).join("") + '</div><div class="mix-acts"><button class="btn ghost small" data-mixall="1">Chọn tất cả</button>' +
      '<span class="sub" style="margin-left:auto">Đang trộn <b>' + mixLesson().words.length + "</b> từ của <b>" + sel.length + "</b> bài</span></div></section>";
  }

  /* ---------- bắt đầu game ---------- */
  function startGame(gid, words) {
    var g = gameById(gid), L = S.lesson, pool = L.words;
    var n = words ? words.length : (g.kind === "match" ? Math.min(CFG.matchPairs, pool.length) : g.kind === "flash" || g.kind === "check" ? pool.length : Math.min(CFG.questionsPerRound, pool.length));
    var round = words ? shuffle(words) : shuffle(pool).slice(0, n);
    S = { view: "game", lesson: L, game: g, round: round, i: 0, score: 0, answered: false, mistakes: [], log: [], t0: Date.now(), pool: pool, streak: 0, hints: 3 };
    stopTimer();
    setRight('<span class="chip mono">' + ICONS.clock + '<span id="timer">00:00</span></span>');
    document.body.classList.add("playing");
    timerId = setInterval(function () { var t = $("#timer"); if (t) t.textContent = fmtTime(Math.floor((Date.now() - S.t0) / 1000)); }, 1000);
    if (g.kind === "write") {
      S.view = "write";
      var okw = window.HD_WRITE && window.HD_WRITE.start({ target: words || pool, words: pool, lessonId: S.lesson.id, onRecord: record, onExit: function () { stopTimer(); renderLesson(S.lesson); } });
      if (!okw) { stopTimer(); renderLesson(S.lesson); }
      return;
    }
    if (g.kind === "match") return renderMatch();
    if (g.kind === "flash") { S.flipped = false; return renderFlash(); }
    if (g.kind === "type") return renderType();
    if (g.kind === "check") { S.uniq = round.slice(); S.missed = {}; S.cleared = 0; return renderCheck(); }
    S.qs = round.map(function (w) { return buildQuestion(g, w, pool); });
    renderQuiz();
  }

  /* ---------- tạo câu hỏi trắc nghiệm ---------- */
  function fillFrom(list, key, taken, need) {
    var out = [];
    shuffle(list).forEach(function (x) { if (out.length < need && taken.indexOf(x[key]) < 0 && out.indexOf(x[key]) < 0) out.push(x[key]); });
    return out;
  }
  function buildQuestion(g, w, pool) {
    var opts = [];
    if (g.answer === "hanzi") {
      var bad = function (x) { return x.hanzi === w.hanzi || x.pinyin === w.pinyin; };
      var d = fillFrom(pool.filter(function (x) { return !bad(x); }), "hanzi", [w.hanzi], 3);
      if (d.length < 3) d = d.concat(fillFrom(ALL.filter(function (x) { return !bad(x); }), "hanzi", [w.hanzi].concat(d), 3 - d.length));
      opts = [w.hanzi].concat(d);
    } else {
      var vs = toneVariants(w.pinyin).slice(0, 2), taken = [w.pinyin].concat(vs);
      var others = fillFrom(pool.filter(function (x) { return x.pinyin !== w.pinyin; }), "pinyin", taken, 3 - vs.length);
      if (others.length < 3 - vs.length) others = others.concat(fillFrom(ALL, "pinyin", taken.concat(others), 3 - vs.length - others.length));
      opts = [w.pinyin].concat(vs, others);
    }
    var items = shuffle(opts).map(function (t) { return { text: t, ok: t === (g.answer === "hanzi" ? w.hanzi : w.pinyin) }; });
    return { w: w, opts: items };
  }

  function topBar(extra) {
    return '<div style="display:flex;align-items:center;gap:6px">' + '<button class="back" data-leave="1">' + ICONS.back + (S.lesson.id === "all" ? "Ôn tổng hợp" : lname(S.lesson.id)) + "</button>" + (extra || "") + "</div>";
  }

  /* ---------- game trắc nghiệm ---------- */
  function renderQuiz() {
    var g = S.game, q = S.qs[S.i], w = q.w, N = S.qs.length;
    var left;
    if (g.prompt === "audio") {
      left = '<span class="pchip">NGHE CHỌN ĐÁP ÁN</span><button class="bigspk" data-replay="1" aria-label="Phát âm thanh">' + ICONS.speaker + '</button><div><div class="ptitle">Nghe và chọn đáp án</div><div class="psub">Nhấn loa hoặc phím <kbd>R</kbd> để nghe lại</div></div>';
    } else if (g.prompt === "hanzi") {
      left = '<span class="pchip">CHỮ HÁN</span><div class="pbig-hz">' + esc(w.hanzi) + '</div>';
    } else {
      left = '<span class="pchip">PINYIN</span><div class="pbig-py">' + esc(w.pinyin) + "</div>";
    }
    var opts = q.opts.map(function (o, i) {
      return '<button class="opt" data-opt="' + i + '"><span class="key">' + "ABCD"[i] + '</span><span class="txt ' + (g.answer === "hanzi" ? "hz" : "py") + '">' + esc(o.text) + "</span></button>";
    }).join("");
    app.innerHTML = topBar('<span class="eyebrow" style="margin-left:8px">' + g.name + "</span>") +
      '<section class="card play-card" style="margin-top:10px"><div class="play-meta"><span class="qchip">Câu ' + (S.i + 1) + "/" + N + '</span><span class="tip">Mẹo: phím <kbd>1-4</kbd> để chọn, <kbd>Enter</kbd> câu tiếp, <kbd>R</kbd> nghe lại.</span><span class="done-count">' + ICONS.list.replace("<svg", '<svg style="width:16px;height:16px;vertical-align:-3px;margin-right:6px"') + "Đã làm: " + S.i + "/" + N + '</span></div>' +
      '<div class="progress"><i style="width:' + (S.i / N * 100) + '%"></i></div>' +
      '<div class="play"><div class="panel">' + left + '<div class="feedback" id="fb"></div><button class="play-btn" data-replay="1">' + ICONS.play + "Phát âm thanh</button></div>" +
      '<div class="answers"><div class="alabel">Chọn ' + (g.answer === "hanzi" ? "chữ Hán" : "phiên âm pinyin") + ' đúng:</div><div class="opts">' + opts + '</div><div class="afoot"><button class="btn ghost" id="hint" style="margin-right:auto"' + (S.hints ? "" : " disabled") + '>Gợi ý 50:50 (' + S.hints + ')</button><button class="btn" id="next" disabled>' + (S.i + 1 === N ? "Xem kết quả" : "Câu tiếp") + " " + ICONS.next + "</button></div></div></div></section>";
    S.answered = false;
    if (g.prompt === "audio") setTimeout(function () { speak(w); }, 150);
  }
  function pick(i) {
    if (S.answered || S.game.kind !== "quiz") return;
    var q = S.qs[S.i]; if (!q.opts[i] || q.opts[i].off) return;
    S.answered = true;
    var ok = q.opts[i].ok, btns = app.querySelectorAll(".opt");
    btns.forEach(function (b, k) {
      b.disabled = true;
      if (q.opts[k].ok) b.classList.add("correct"); else if (k === i) b.classList.add("wrong"); else b.classList.add("dim");
    });
    if (ok) { S.score++; S.streak++; } else { S.mistakes.push(q.w); S.streak = 0; }
    var ci = -1; q.opts.forEach(function (o, k) { if (o.ok) ci = k; });   /* [VÁ CHI TIẾT] ghi đúng thứ tự đáp án học sinh thấy */
    (S.log || (S.log = [])).push({ n: S.log.length + 1, type: "quiz", qk: S.game.prompt, q: S.game.prompt === "audio" ? "" : S.game.prompt === "hanzi" ? q.w.hanzi : q.w.pinyin, say: S.game.prompt === "audio" ? q.w.hanzi : "", py: q.w.pinyin, vi: q.w.vi, opts: q.opts.map(function (o) { return o.text; }), off: q.opts.map(function (o) { return o.off ? 1 : 0; }), ui: i, ci: ci, user: q.opts[i].text, correct: ci >= 0 ? q.opts[ci].text : "", status: ok ? "ok" : "bad" });
    sfx(ok ? (S.streak >= 3 ? "combo" : "ok") : "no");
    showFeedback(q.w, ok);
    var hb = $("#hint"); if (hb) hb.disabled = true;
    var nx = $("#next"); nx.disabled = false; nx.focus();
  }
  function showFeedback(w, ok) {
    $("#fb").innerHTML = '<div class="' + (ok ? "ok" : "no") + '">' + (ok ? "Chính xác!" : "Chưa đúng") + (ok && S.streak >= 3 ? '<span class="combo">Chuỗi ' + S.streak + " câu đúng</span>" : "") + '</div><div class="ans"><span class="hz">' + esc(w.hanzi) + '</span> · <span class="py">' + esc(w.pinyin) + "</span> — " + esc(w.vi) + "</div>";
  }
  function useHint() {
    if (S.answered) return;
    if (S.game.kind === "check") {
      var wc = S.round[S.i], tc = $("#hinttxt"); if (tc) tc.textContent = "Gợi ý: " + wc.pinyin;
      var hbc = $("#hint"); if (hbc) hbc.disabled = true; var ic = $("#ans"); if (ic) ic.focus(); return;
    }
    if (S.game.kind === "type") {
      var w = S.round[S.i], t = $("#hinttxt"); if (t) t.textContent = "Gợi ý: " + w.hanzi.length + " chữ, bắt đầu bằng “" + w.hanzi.charAt(0) + "”, nghĩa là: " + w.vi + ".";
      var hb = $("#hint"); if (hb) hb.disabled = true; var inp = $("#ans"); if (inp) inp.focus(); return;
    }
    if (S.game.kind !== "quiz" || S.hints <= 0) return;
    var q = S.qs[S.i], wrong = shuffle(q.opts.map(function (o, k) { return k; }).filter(function (k) { return !q.opts[k].ok && !q.opts[k].off; })).slice(0, 2);
    if (wrong.length < 2) { toast("Câu này không còn đủ đáp án để loại."); return; }
    S.hints--;
    var btns = app.querySelectorAll(".opt");
    wrong.forEach(function (k) { q.opts[k].off = true; btns[k].disabled = true; btns[k].classList.add("dim"); });
    var hb2 = $("#hint"); hb2.textContent = "Gợi ý 50:50 (" + S.hints + ")"; hb2.disabled = true;
  }
  function next() {
    S.i++;
    if (S.i >= S.round.length) return finish();
    if (S.game.kind === "quiz") renderQuiz(); else if (S.game.kind === "type") renderType(); else if (S.game.kind === "check") renderCheck(); else if (S.game.kind === "flash") { S.flipped = false; renderFlash(); }
  }
  function replay() { var w = S.game.kind === "quiz" ? S.qs[S.i].w : S.round[S.i]; if (w) speak(w); }

  /* ---------- game nghe → gõ pinyin ---------- */
  function renderType() {
    var w = S.round[S.i], N = S.round.length;
    app.innerHTML = topBar('<span class="eyebrow" style="margin-left:8px">' + S.game.name + "</span>") +
      '<section class="card play-card" style="margin-top:10px"><div class="play-meta"><span class="qchip">Câu ' + (S.i + 1) + "/" + N + '</span><span class="tip">Bật bàn phím tiếng Trung để gõ. Nhấn <kbd>Enter</kbd> để kiểm tra.</span><span class="done-count">Đã làm: ' + S.i + "/" + N + '</span></div><div class="progress"><i style="width:' + (S.i / N * 100) + '%"></i></div>' +
      '<div class="play"><div class="panel"><span class="pchip">NGHE &amp; GÕ</span><button class="bigspk" data-replay="1" aria-label="Phát âm thanh">' + ICONS.speaker + '</button><div><div class="ptitle">Nghe và gõ chữ Hán</div><div class="psub">Ví dụ: nghe “nǐ hǎo” → gõ 你好</div></div><div class="feedback" id="fb"></div><button class="play-btn" data-replay="1">' + ICONS.play + "Nghe lại</button></div>" +
      '<div class="answers"><div class="alabel">Gõ chữ Hán bạn nghe được:</div><div class="typebox"><input class="inp hz" id="ans" type="text" lang="zh-CN" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Gõ chữ Hán ở đây"><div class="hint" id="hinttxt">Từ này có ' + w.hanzi.length + ' chữ Hán.</div></div><div class="afoot"><button class="btn ghost" id="hint">Gợi ý</button><button class="btn ghost" id="skip" style="margin-right:auto">Bỏ qua</button><button class="btn" id="check">Kiểm tra</button></div></div></div></section>';
    S.answered = false;
    setTimeout(function () { speak(w); var i = $("#ans"); if (i) i.focus(); }, 150);
  }
  function cleanHan(s) { return String(s).replace(/[\s，。！？、；：“”‘’,.!?;:'"]/g, ""); }
  function checkType(skip) {
    if (S.answered) return;
    var w = S.round[S.i], inp = $("#ans"), ok = !skip && cleanHan(inp.value) === cleanHan(w.hanzi);
    if (!skip && !inp.value.trim()) return;
    S.answered = true; inp.disabled = true; inp.classList.add(ok ? "correct" : "wrong");
    (S.log || (S.log = [])).push({ n: S.log.length + 1, type: "type", q: "", say: w.hanzi, py: w.pinyin, vi: w.vi, user: skip ? "" : inp.value, correct: w.hanzi, status: skip ? "blank" : ok ? "ok" : "bad" });
    if (ok) { S.score++; S.streak++; } else { S.mistakes.push(w); S.streak = 0; }
    sfx(ok ? (S.streak >= 3 ? "combo" : "ok") : "no");
    showFeedback(w, ok);
    var hb = $("#hint"); if (hb) hb.remove();
    var b = $("#check"); b.textContent = S.i + 1 === S.round.length ? "Xem kết quả" : "Câu tiếp"; b.id = "next"; b.innerHTML += " " + ICONS.next; b.focus();
    var sk = $("#skip"); if (sk) sk.remove();
  }

  /* ---------- game Check từ vựng: xem nghĩa tiếng Việt, gõ chữ Hán; sai thì gặp lại ở cuối ---------- */
  function renderCheck() {
    var w = S.round[S.i], N = S.uniq.length, again = !!S.missed[w.hanzi];
    app.innerHTML = topBar('<span class="eyebrow" style="margin-left:8px">' + S.game.name + "</span>") +
      '<section class="card play-card" style="margin-top:10px"><div class="play-meta"><span class="qchip">' + (again ? "Gặp lại" : "Từ " + (S.cleared + 1) + "/" + N) + '</span><span class="tip">Bật bàn phím tiếng Trung để gõ. Nhấn <kbd>Enter</kbd> để kiểm tra.</span><span class="done-count">Đã thuộc: ' + S.cleared + "/" + N + '</span></div><div class="progress"><i style="width:' + (S.cleared / N * 100) + '%"></i></div>' +
      '<div class="play"><div class="panel"><span class="pchip">NGHĨA TIẾNG VIỆT</span><div class="ck-vi">' + esc(w.vi) + "</div>" + (w.pos ? '<div class="psub">' + esc(w.pos) + "</div>" : "") + '<div class="feedback" id="fb"></div></div>' +
      '<div class="answers"><div class="alabel">Gõ chữ Hán của từ này:</div><div class="typebox"><input class="inp hz" id="ans" type="text" lang="zh-CN" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Gõ chữ Hán ở đây"><div class="hint" id="hinttxt">' + (again ? "Bạn đã sai từ này, thử lại nhé." : "Từ này có " + cleanHan(ckBase(w.hanzi)).length + " chữ Hán.") + '</div></div><div class="afoot"><button class="btn ghost" id="hint">Gợi ý pinyin</button><button class="btn ghost" id="skip" style="margin-right:auto">Không nhớ</button><button class="btn" id="check">Kiểm tra</button></div></div></div></section>';
    S.answered = false;
    setTimeout(function () { var i = $("#ans"); if (i) i.focus(); }, 100);
  }
  function ckBase(h) { return String(h).replace(/[（(][^）)]*[）)]/g, ""); }
  function ckOK(v, h) {
    var a = cleanHan(v), full = cleanHan(String(h).replace(/[（）()]/g, "")), base = cleanHan(ckBase(h));
    var noEr = function (x) { return x.length > 1 ? x.replace(/儿$/, "") : x; };
    return !!a && [full, base].some(function (t) { return a === t || noEr(a) === noEr(t); }) || String(h).split(/[／\/、]/).some(function (p) { return cleanHan(p) && cleanHan(p) === a; });
  }
  function checkCheck(skip) {
    if (S.answered) return;
    var w = S.round[S.i], inp = $("#ans");
    if (!skip && !inp.value.trim()) return;
    /* từ cùng nghĩa tiếng Việt (vd 星期天 / 星期日): gõ từ nào cũng tính đúng */
    var ok = !skip && (ckOK(inp.value, w.hanzi) || (S.pool || []).some(function (x) { return x.vi === w.vi && ckOK(inp.value, x.hanzi); }));
    S.answered = true; inp.disabled = true; inp.classList.add(ok ? "correct" : "wrong");
    (S.log || (S.log = [])).push({ n: S.log.length + 1, type: "check", q: w.vi, py: w.pinyin, user: skip ? "" : inp.value, correct: w.hanzi, again: S.missed[w.hanzi] ? 1 : 0, status: skip ? "blank" : ok ? "ok" : "bad" });
    if (ok) { S.cleared++; S.streak++; if (!S.missed[w.hanzi]) S.score++; }
    else { if (!S.missed[w.hanzi]) S.mistakes.push(w); S.missed[w.hanzi] = w; S.round.push(w); S.streak = 0; }
    sfx(ok ? (S.streak >= 3 ? "combo" : "ok") : "no");
    $("#fb").innerHTML = '<div class="' + (ok ? "ok" : "no") + '">' + (ok ? "Chính xác!" : skip ? "Từ này là:" : "Chưa đúng, đáp án là:") + '</div><div class="ans"><span class="hz">' + esc(w.hanzi) + '</span> · <span class="py">' + esc(w.pinyin) + "</span></div>" + (ok ? "" : '<div class="psub">Từ này sẽ gặp lại ở cuối.</div>');
    speak(w);
    ["#hint", "#skip"].forEach(function (id) { var b = $(id); if (b) b.remove(); });
    var b = $("#check"); b.textContent = S.i + 1 === S.round.length ? "Xem kết quả" : "Từ tiếp"; b.id = "next"; b.innerHTML += " " + ICONS.next; b.focus();
  }

  /* ---------- game ghép cặp ---------- */
  function renderMatch() {
    var ws = S.round, hz = shuffle(ws.map(function (w, i) { return { i: i, w: w }; })), py = shuffle(ws.map(function (w, i) { return { i: i, w: w }; }));
    S.matchSel = null; S.matched = 0; S.missed = {};
    var colH = hz.map(function (x) { return '<button class="tile hz" data-side="h" data-idx="' + x.i + '">' + esc(x.w.hanzi) + "</button>"; }).join("");
    var colP = py.map(function (x) { return '<button class="tile py" data-side="p" data-idx="' + x.i + '">' + esc(x.w.vi) + "</button>"; }).join("");
    app.innerHTML = topBar('<span class="eyebrow" style="margin-left:8px">' + S.game.name + "</span>") +
      '<section class="card play-card" style="margin-top:10px"><div class="play-meta"><span class="qchip">' + ws.length + ' cặp</span><span class="tip">Chọn một chữ Hán rồi chọn nghĩa tương ứng. Bấm chữ Hán sẽ nghe đọc.</span><span class="done-count" id="mcount">Đã ghép: 0/' + ws.length + '</span></div><div class="progress"><i id="mbar" style="width:0%"></i></div>' +
      '<div class="match"><div class="col">' + colH + '</div><div class="col">' + colP + "</div></div></section>";
  }
  function tilePick(btn) {
    if (btn.classList.contains("done")) return;
    var side = btn.dataset.side, idx = +btn.dataset.idx;
    if (side === "h") speak(S.round[idx]);
    var sel = S.matchSel;
    if (!sel || sel.side === side) {
      app.querySelectorAll(".tile.sel").forEach(function (t) { if (t.dataset.side === side) t.classList.remove("sel"); });
      if (sel && sel.btn === btn) { S.matchSel = null; return; }
      btn.classList.add("sel"); S.matchSel = { side: side, idx: idx, btn: btn }; return;
    }
    var a = sel, b = { side: side, idx: idx, btn: btn };
    var wa = S.round[a.idx], wb = S.round[b.idx];
    var ok = a.idx === b.idx;
    S.matchSel = null;
    if (ok) {
      [a.btn, b.btn].forEach(function (t) { t.classList.remove("sel"); t.classList.add("done"); t.disabled = true; });
      sfx("pair"); S.matched++;
      $("#mcount").textContent = "Đã ghép: " + S.matched + "/" + S.round.length;
      $("#mbar").style.width = (S.matched / S.round.length * 100) + "%";
      if (S.matched === S.round.length) setTimeout(finish, 700);
    } else {
      var hw = a.side === "h" ? wa : wb; S.missed[hw.hanzi] = hw; sfx("no");
      [a.btn, b.btn].forEach(function (t) { t.classList.remove("sel"); t.classList.add("bad"); });
      setTimeout(function () { [a.btn, b.btn].forEach(function (t) { t.classList.remove("bad"); }); }, 400);
    }
  }

  /* ---------- game thẻ ghi nhớ ---------- */
  function renderFlash() {
    var w = S.round[S.i], N = S.round.length;
    app.innerHTML = topBar('<span class="eyebrow" style="margin-left:8px">' + S.game.name + "</span>") +
      '<section class="card play-card" style="margin-top:10px"><div class="play-meta"><span class="qchip">Thẻ ' + (S.i + 1) + "/" + N + '</span><span class="tip">Nhấn <kbd>Space</kbd> để lật, <kbd>←</kbd> chưa nhớ, <kbd>→</kbd> đã nhớ.</span><span class="done-count">Đã nhớ: ' + S.score + '</span></div><div class="progress"><i style="width:' + (S.i / N * 100) + '%"></i></div>' +
      '<div class="flash-wrap"><button class="fcard" id="fcard" aria-label="Lật thẻ"><div class="fin"><div class="face front"><div class="hzbig">' + esc(w.hanzi) + '</div><div class="flip-tip">Nhấn để lật</div></div><div class="face back"><div class="pybig">' + esc(w.pinyin) + '</div><div class="vibig">' + esc(w.vi) + '</div><div class="hz-s">' + esc(w.hanzi) + "</div></div></div></button>" +
      '<button class="btn ghost" data-replay="1">' + ICONS.speaker + 'Nghe</button><div class="frow"><button class="btn no" data-know="0">Chưa nhớ</button><button class="btn yes" data-know="1">Đã nhớ</button></div></div></section>';
    S.flipped = false;
  }
  function flip() { var c = $("#fcard"); if (!c) return; S.flipped = !S.flipped; sfx("flip"); c.classList.toggle("flip", S.flipped); if (S.flipped) speak(S.round[S.i]); }
  function know(v) {
    if (v) S.score++; else S.mistakes.push(S.round[S.i]);
    sfx(v ? "ok" : "no");
    next();
  }

  /* ---------- kết quả ---------- */
  function finish() {
    stopTimer();
    var g = S.game, N = S.round.length, secs = Math.floor((Date.now() - S.t0) / 1000), score = S.score, mist = S.mistakes;
    if (g.kind === "match") { mist = Object.keys(S.missed).map(function (k) { return S.missed[k]; }); score = N - mist.length; }
    var rw = g.kind === "check" ? S.uniq : S.round; if (g.kind === "check") N = rw.length;
    var pct = Math.round(score / N * 100);
    var sync = record({ lesson: S.lesson.id, game: g.id, gameName: g.name, score: score, total: N, pct: pct, secs: secs, words: rw.map(function (w) { return w.hanzi; }), wrong: mist.map(function (w) { return w.hanzi; }), detail: S.log && S.log.length ? { v: 1, kind: "game", id: g.id, title: g.name, items: S.log } : undefined });
    var b = bestOf(S.lesson.id, g.id) || { best: pct };
    sfx(pct >= 70 ? "win" : "meh");
    var msg = pct === 100 ? "Tuyệt vời, không sai câu nào!" : pct >= 80 ? "Rất tốt, sắp đạt tuyệt đối rồi." : pct >= 50 ? "Khá ổn, ôn lại các từ sai bên dưới nhé." : "Cần luyện thêm, thử chơi lại nhé.";
    var miss = mist.length ? '<div class="miss"><div class="eyebrow" style="margin-bottom:6px">Từ cần ôn lại (' + mist.length + ')</div><div class="wlist">' + mist.map(function (w, i) {
      return '<div class="wrow"><span class="hz">' + esc(w.hanzi) + '</span><span><span class="py">' + esc(w.pinyin) + '</span><br><span class="vi">' + esc(w.vi) + '</span></span><button class="spk" data-saym="' + i + '" aria-label="Nghe">' + ICONS.speaker + "</button></div>";
    }).join("") + "</div></div>" : "";
    S.finalMist = mist;
    setRight('<span class="chip">' + g.name + "</span>");
    app.innerHTML = topBar() + '<section class="card" style="margin-top:10px"><div class="result"><div class="eyebrow">' + g.name + '</div><div class="score">' + score + "<small>/" + N + '</small></div><h2 class="h1">' + msg + '</h2><div class="stats"><span class="chip">Chính xác ' + pct + '%</span><span class="chip">' + ICONS.clock + fmtTime(secs) + '</span><span class="chip">Cao nhất ' + b.best + '%</span></div>' +
      '<div class="sync" id="sync">' + sync + '</div><div class="rbtns"><button class="btn" data-again="1">Chơi lại</button>' + (mist.length ? '<button class="btn soft" data-retry="1">Ôn lại từ sai</button>' : "") + '<button class="btn ghost" data-leave="1">Chọn game khác</button></div></div>' + miss + "</section>";
    S.view = "result";
  }

  /* ---------- sự kiện ---------- */
  app.addEventListener("click", function (e) {
    var t = e.target.closest("button"); if (!t) return;
    if (t.dataset.go) return nav("#" + t.dataset.go);
    if (t.dataset.assign) return startAssignment(t.dataset.assign);
    if (t.dataset.weak) return startWeak();
    if (t.dataset.lv) { if (!lvOK(+t.dataset.lv)) return; VLV = +t.dataset.lv; return S.view === "tblist" ? renderTBList() : renderVocab(); }
    if (t.dataset.bp) { BOARD.per = t.dataset.bp; return paintBoard(); }
    if (t.dataset.mqspeak && MQ.q) return speak(MQ.q.w);
    if (t.dataset.mqNew) { newMini(); $("#mini").innerHTML = miniHtml(); return; }
    if (t.dataset.mq !== undefined && MQ.q && !MQ.answered) { var o = MQ.q.opts[+t.dataset.mq]; o.picked = true; MQ.answered = true; sfx(o.ok ? "ok" : "no"); $("#mini").innerHTML = miniHtml(); return; }
    if (t.dataset.mix) {
      var cur = mixSel(), id = String(t.dataset.mix), k = cur.indexOf(id);
      if (k >= 0) { if (cur.length === 1) { toast("Cần chọn ít nhất 1 bài."); return; } cur.splice(k, 1); } else cur.push(id);
      var order = mixOpen().map(function (l) { return String(l.id); });
      setMixSel(cur.sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); })); return renderLesson(mixLesson());
    }
    if (t.dataset.mixall) { setMixSel(mixOpen().map(function (l) { return String(l.id); })); return renderLesson(mixLesson()); }
    if (t.dataset.game) return startGame(t.dataset.game);
    if (t.dataset.say !== undefined) return speak(S.lesson.words[+t.dataset.say]);
    if (t.dataset.write !== undefined) return startGame("write", [S.lesson.words[+t.dataset.write]]);
    if (t.dataset.saym !== undefined) return speak(S.finalMist[+t.dataset.saym]);
    if (t.dataset.leave) { if (window.HD_WRITE) window.HD_WRITE.stop(); if (S.fromSearch) { S = { view: "search", lesson: null, game: null }; return window.HD_SEARCH.render(); } return renderLesson(S.lesson) || stopTimer(); }
    if (t.dataset.opt !== undefined) return pick(+t.dataset.opt);
    if (t.dataset.replay) return replay();
    if (t.dataset.side) return tilePick(t);
    if (t.dataset.know !== undefined) return know(+t.dataset.know);
    if (t.id === "fcard") return flip();
    if (t.id === "hint") return useHint();
    if (t.id === "mute") return;
    if (t.id === "next") return next();
    if (t.id === "check") return S.game && S.game.kind === "check" ? checkCheck(false) : checkType(false);
    if (t.id === "skip") return S.game && S.game.kind === "check" ? checkCheck(true) : checkType(true);
    if (t.dataset.again) return startGame(S.game.id);
    if (t.dataset.retry) return startGame(S.game.id, S.finalMist);
  });
  document.addEventListener("keydown", function (e) {
    if (S.view !== "game" || e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key, tag = e.target.tagName, kind = S.game.kind;
    if ((k === "Enter" || k === " ") && tag === "BUTTON") return;
    if (kind === "quiz") {
      if (/^[1-4]$/.test(k)) pick(+k - 1);
      else if (/^[a-d]$/i.test(k)) pick(k.toLowerCase().charCodeAt(0) - 97);
      else if ((k === "Enter" || k === " ") && S.answered) { e.preventDefault(); next(); }
      else if (/^r$/i.test(k)) replay();
    } else if (kind === "type") {
      if (k === "Enter") { e.preventDefault(); S.answered ? next() : checkType(false); }
    } else if (kind === "check") {
      if (k === "Enter") { e.preventDefault(); S.answered ? next() : checkCheck(false); }
    } else if (kind === "flash") {
      if (k === " ") { e.preventDefault(); flip(); }
      else if (k === "ArrowLeft") know(0);
      else if (k === "ArrowRight") know(1);
      else if (/^r$/i.test(k)) replay();
    }
  });

  $("#mute").addEventListener("click", function () {
    muted = !muted; try { localStorage.setItem("hd-muted", muted ? "1" : "0"); } catch (e) { /* bỏ qua */ }
    paintMute(); if (!muted) sfx("ok");
  });

  /* ---------- đăng nhập, gửi kết quả, bài tập ---------- */
  function norm(c) { return String(c || "").trim().toUpperCase(); }
  function qKey() { return "hd-queue:" + (SESSION ? SESSION.code : ""); }
  /* Hàng đợi dùng chung cho mọi tab/cửa sổ của cùng một học sinh. Bản trong localStorage là bản đúng: luôn đọc lại trước khi sửa,
     để tab này không ghi đè mất kết quả tab kia vừa thêm. Chỉ khi không ghi được xuống máy (qDirty) mới tin bản trong bộ nhớ. */
  var qDirty = false;
  function qLoad() {
    qDirty = false;
    try { queue = JSON.parse(localStorage.getItem(qKey()) || "[]") || []; } catch (e) { queue = []; }
    if (!Array.isArray(queue)) queue = [];
    if (queue.some(function (x) { return !x.rid; })) { queue.forEach(function (x) { if (!x.rid) x.rid = newRid(); }); qSave(); }
  }
  function qSync() { if (!qDirty) qLoad(); }
  function qSave() {
    try { localStorage.setItem(qKey(), JSON.stringify(queue)); qDirty = false; }
    catch (e) { /* [VÁ CHI TIẾT] đầy bộ nhớ: bỏ phần chi tiết của các bản ghi chờ, giữ kết quả (R7) */ try { queue.forEach(function (x) { delete x.detail; }); localStorage.setItem(qKey(), JSON.stringify(queue)); qDirty = false; } catch (e2) { qDirty = true; } }
    if (typeof paintNet === "function") paintNet();
  }
  function qIndex(rid) { for (var i = 0; i < queue.length; i++) if (queue[i].rid === rid) return i; return -1; }
  /* [VÁ R7] Gửi lần lượt từng kết quả trong hàng đợi.
     - Lỗi tạm thời (mất mạng, máy chủ bận/khóa, tài khoản bị khóa): dừng, giữ nguyên hàng đợi, thử lại sau.
     - Lỗi khác (máy chủ từ chối): đếm số lần thất bại của riêng bản ghi đó (_f). Đủ QUEUE_FAIL_MAX lần thì
       chuyển bản ghi xuống CUỐI hàng đợi để các kết quả phía sau vẫn được gửi. KHÔNG BAO GIỜ xóa bản ghi nào.
     - Mỗi bản ghi có mã lượt (rid); máy chủ bỏ qua nếu đã có, nên gửi lại sau khi mất phản hồi không tạo dòng trùng. */
  var QUEUE_FAIL_MAX = 3;
  function flush() {
    if (flushing) return flushing.then(function () { return flush(); });   // đang gửi: đợi xong rồi gửi tiếp phần còn lại
    var p = flushing = sendQueue(0).then(function (ok) { flushing = null; return ok; }, function () { flushing = null; return false; });
    return p;
  }
  function sendQueue(skip) {   // skip: số bản ghi lỗi đã chuyển xuống cuối trong lần gửi này
    if (!SESSION || SESSION.role !== "student") return Promise.resolve(true);
    qSync();
    if (!queue.length) return Promise.resolve(true);
    if (skip >= queue.length) return Promise.resolve(false);   // chỉ còn bản ghi đang bị từ chối: dừng, không lặp vô hạn
    var item = queue[0], rec = {}, code = SESSION.code;
    for (var k in item) if (k !== "_f") rec[k] = item[k];      // không gửi bộ đếm nội bộ lên máy chủ
    return api.call("submit", { code: code, rec: rec }).then(function (r) {
      if (!SESSION || SESSION.code !== code) return false;     // đã đăng xuất/đổi tài khoản trong lúc gửi: giữ nguyên, lần sau gửi lại (máy chủ chống trùng)
      qSync();
      var i = qIndex(item.rid);
      if (r && r.ok) { if (i >= 0) { queue.splice(i, 1); qSave(); } return sendQueue(skip); }
      var e = r && r.error ? String(r.error) : "network";
      if (e === "network" || e === "locked" || e === "auth" || /lock/i.test(e)) return false;
      if (i < 0) return sendQueue(skip);
      queue[i]._f = (queue[i]._f || 0) + 1;
      if (queue[i]._f >= QUEUE_FAIL_MAX) { queue.push(queue.splice(i, 1)[0]); qSave(); return sendQueue(skip + 1); }
      qSave(); return false;
    });
  }
  function newRid() { return "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  function record(rec) {
    if (!SESSION) return "";
    if (SESSION.role === "teacher") return "Bạn đang xem thử với vai trò giáo viên, kết quả này không được lưu.";
    var asg = MY.assignments.filter(function (a) { return a.id === curAssign; })[0];
    rec.assignmentId = asg && String(asg.lesson) === String(rec.lesson) && (!asg.game || asg.game === rec.game) ? asg.id : "";
    var item = JSON.parse(JSON.stringify(rec)); item.rid = newRid();   // [VÁ R7] mã lượt để máy chủ chống ghi trùng
    BOARD.t = 0;
    MY.results.push({ t: new Date().toISOString(), lesson: String(rec.lesson), game: rec.game, gameName: rec.gameName, score: rec.score, total: rec.total, pct: rec.pct, secs: rec.secs, words: rec.words, wrong: rec.wrong, assignmentId: rec.assignmentId });
    qSync(); queue.push(item); qSave(); checkNewBadges(false);
    flush().then(function (ok) {
      var el = $("#sync"); if (el) el.textContent = ok ? "Đã gửi kết quả cho giáo viên." : "Chưa gửi được. Kết quả được giữ trên máy này và sẽ tự gửi lại khi có mạng.";
    });
    return "Đang gửi kết quả cho giáo viên…";
  }
  function refreshMe() {
    if (!SESSION || SESSION.role !== "student") return Promise.resolve();
    return flush().then(function () { return api.call("me", { code: SESSION.code }); }).then(function (r) {
      if (r && r.error === "auth") return logout("Tài khoản của bạn đã bị khóa hoặc mã không còn hiệu lực.");
      if (!r || !r.ok) return;
      MY.results = (r.results || []).map(function (x) { x.pct = +x.pct || 0; x.lesson = String(x.lesson); return x; });
      queue.forEach(function (q) { MY.results.push({ t: new Date().toISOString(), lesson: String(q.lesson), game: q.game, gameName: q.gameName, score: q.score, total: q.total, pct: q.pct, secs: q.secs, words: q.words, wrong: q.wrong, assignmentId: q.assignmentId }); });
      MY.assignments = r.assignments || [];
      if (r.level && r.level !== SESSION.level) { SESSION.level = r.level; VLV = r.level; try { localStorage.setItem("hd-session", JSON.stringify(SESSION)); } catch (e) { /* bỏ qua */ } }
      if (!MQ.answered) MQ.q = null;
      clampVLV();
      if (S.view === "home" || S.view === "vocab" || S.view === "assign" || S.view === "lesson" || S.view === "tblist" || S.view === "listen") route();
    });
  }
  function paintUser() {
    var b = $("#userbtn"), m = $("#umenu"), sb = $("#srchbtn"); m.hidden = true;
    if (sb) sb.hidden = !SESSION;
    if (!SESSION) { b.hidden = true; return; }
    b.hidden = false;
    b.innerHTML = '<span class="uav">' + esc((SESSION.name || "?").trim().charAt(0).toUpperCase()) + '</span><span class="uname">' + esc(SESSION.name) + (SESSION.cls ? " · " + esc(SESSION.cls) : "") + "</span>";
    m.innerHTML = (SESSION.role === "teacher"
      ? '<button data-um="teacher">Bảng giáo viên</button><button data-um="home">Xem trang học sinh</button>'
      : '<button data-um="home">Trang chủ</button><button data-um="history">Lịch sử của tôi</button>') + '<button data-um="logout">Đăng xuất</button>';
  }
  function logout(msg) {
    SESSION = null; MY = { results: [], assignments: [] }; queue = []; curAssign = null;
    try { localStorage.removeItem("hd-session"); } catch (e) { /* bỏ qua */ }
    if (window.HD_TEACHER) window.HD_TEACHER.reset();
    renderLogin(typeof msg === "string" ? msg : "");
  }
  function renderLogin(msg) {
    S = { view: "login", lesson: null, game: null }; stopTimer(); setRight(""); paintUser();
    var demo = api.demo ? '<div class="demo-banner"><b>Chế độ thử</b> (chưa kết nối Google Sheet). Mã học sinh: <code>HS-0001</code> đến <code>HS-0006</code>. Mã giáo viên: <code>GV-DEMO</code>.</div>' : "";
    app.innerHTML = '<section class="card login"><span class="logo big" aria-hidden="true">中</span><h1 class="h1">Đăng nhập</h1><p class="sub">Nhập mã do giáo viên cấp cho bạn.</p><form id="loginform" autocomplete="off"><input class="t-input big" id="code" type="text" inputmode="text" autocapitalize="characters" spellcheck="false" placeholder="Ví dụ: HD-K7M2" maxlength="30" aria-label="Mã đăng nhập"><button class="btn" type="submit" id="loginbtn">Vào học</button><p class="lerr" id="lerr" role="alert">' + esc(msg || "") + "</p></form>" + demo + "</section>";
    var c = $("#code"); if (c) c.focus();
  }
  function doLogin(code) {
    code = norm(code); var err = $("#lerr"), btn = $("#loginbtn");
    if (!code) { err.textContent = "Hãy nhập mã đăng nhập."; return; }
    btn.disabled = true; err.textContent = "Đang kiểm tra…";
    api.call("login", { code: code }).then(function (r) {
      btn.disabled = false;
      if (!r || !r.ok) { err.textContent = r && r.error === "network" ? "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại." : r && r.error === "locked" ? "Hệ thống tạm khóa đăng nhập vì có quá nhiều lần nhập sai. Hãy thử lại sau 10 phút." : "Mã không đúng hoặc tài khoản đã bị khóa. Hãy hỏi lại giáo viên."; return; }
      SESSION = { code: r.code, name: r.name, cls: r.cls, role: r.role, level: r.level || 1 }; VLV = SESSION.level;
      try { localStorage.setItem("hd-session", JSON.stringify(SESSION)); } catch (e) { /* bỏ qua */ }
      qLoad(); paintUser(); sfx("win");
      location.hash = r.role === "teacher" ? "#giao-vien" : "#home"; route();
      refreshMe();
    });
  }
  function previewBanner() {
    return SESSION && SESSION.role === "teacher" ? '<div class="demo-banner">Bạn đang xem trang học sinh với vai trò giáo viên, kết quả chơi thử không được lưu. <a href="#giao-vien"><b>Về bảng giáo viên</b></a></div>' : "";
  }
  function dueInfo(a, done) {
    if (!a.due) return { t: "Không có hạn", k: "" };
    var days = Math.round((new Date(a.due + "T23:59:59").getTime() - Date.now()) / 86400000);
    if (done) return { t: "Hạn " + a.due.split("-").reverse().join("/"), k: "" };
    return days < 0 ? { t: "Quá hạn " + (-days) + " ngày", k: "bad" } : days === 0 ? { t: "Hạn hôm nay", k: "warn" } : { t: "Còn " + days + " ngày", k: days <= 2 ? "warn" : "" };
  }
  function assignItems() {
    if (!SESSION || SESSION.role !== "student") return [];
    return MY.assignments.map(function (a) {
      var mine = MY.results.filter(function (r) { return r.assignmentId === a.id; });
      return { a: a, done: mine.length > 0, best: mine.length ? Math.max.apply(null, mine.map(function (r) { return r.pct; })) : 0 };
    }).sort(function (x, y) { return (x.done - y.done) || String(x.a.due).localeCompare(String(y.a.due)); });
  }
  function pendingCount() { return assignItems().filter(function (it) { return !it.done; }).length; }
  function assignCard(it) {
    var a = it.a, g = a.game ? (gameById(a.game) || sheetById(a.game)) : null, d = dueInfo(a, it.done), L = lessonById(a.lesson);
    return '<button class="acard' + (it.done ? " done" : "") + '" data-assign="' + esc(a.id) + '"><span class="at"><b>' + esc(a.title) + "</b><span>" + (L ? esc(L.title) : esc(lname(a.lesson))) + " · " + (g ? esc(g.name) : "Tự chọn game") + "</span>" + (a.note ? '<span class="an">' + esc(a.note) + "</span>" : "") + '</span><span class="as"><span class="tp ' + (it.done ? "good" : d.k) + '">' + (it.done ? "Đã làm · " + it.best + "%" : d.t) + '</span><span class="go">' + (it.done ? (a.game && sheetById(a.game) ? "Xem lại" : "Làm lại") : "Làm bài") + "</span></span></button>";
  }
  function renderAssignments() {
    S.view = "assign"; curAssign = null; setRight('<span class="chip">' + pendingCount() + " bài chưa làm</span>");
    var items = assignItems(), todo = items.filter(function (x) { return !x.done; }), done = items.filter(function (x) { return x.done; });
    var empty = SESSION && SESSION.role === "teacher" ? "Giáo viên giao và theo dõi bài tập ở Bảng giáo viên." : "Giáo viên chưa giao bài tập nào. Bạn có thể luyện thêm ở mục Từ vựng.";
    app.innerHTML = previewBanner() + '<div class="home-head"><h1 class="h1">Bài tập</h1><p class="sub">Bài tập giáo viên giao cho bạn. Làm xong, kết quả tự gửi về cho giáo viên.</p></div>' +
      (items.length ? (todo.length ? '<div class="eyebrow">Cần làm (' + todo.length + ')</div><div class="acards" style="margin:8px 0 22px">' + todo.map(assignCard).join("") + "</div>" : '<p class="sub" style="margin-bottom:18px">Bạn đã làm hết bài tập được giao.</p>') + (done.length ? '<div class="eyebrow">Đã làm (' + done.length + ')</div><div class="acards" style="margin-top:8px">' + done.map(assignCard).join("") + "</div>" : "") : '<section class="card"><p class="sub" style="margin:0">' + empty + "</p></section>");
  }
  function startAssignment(id) {
    var a = MY.assignments.filter(function (x) { return x.id === id; })[0]; if (!a) return;
    var L = lessonById(a.lesson); if (!L || !L.words.length) { toast("Bài này chưa có từ vựng."); return; }
    curAssign = id; S.lesson = L;
    var sh = a.game && sheetById(a.game);
    if (sh && window.HD_SHEET) { S = { view: "sheet", lesson: L, game: null }; stopTimer(); setRight(""); var mine = MY.results.filter(function (r) { return r.assignmentId === a.id; }); if (mine.length && window.HD_SHEET.review(sh, { result: mine.slice().sort(function (x, y) { return String(x.t) < String(y.t) ? -1 : 1; }).pop(), onRecord: record, onExit: function () { renderAssignments(); } })) return; return window.HD_SHEET.start(sh, { onRecord: record, onExit: function () { renderAssignments(); } }); }
    if (a.game && gameById(a.game)) return startGame(a.game);
    if (L.level) VLV = L.level;
    nav("#" + (String(a.lesson) === "all" ? "tong-hop" : "bai-" + a.lesson));
  }
  function renderHistory() {
    S.view = "history"; curAssign = null; setRight('<span class="chip">' + MY.results.length + " lượt</span>");
    var rs = MY.results.slice().sort(function (a, b) { return new Date(b.t) - new Date(a.t); }), avgP = rs.length ? Math.round(rs.reduce(function (s, r) { return s + r.pct; }, 0) / rs.length) : 0;
    var rows = rs.slice(0, 50).map(function (r) { var d = new Date(r.t); return "<tr><td>" + ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) + " " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2) + "</td><td>" + (String(r.lesson) === "all" ? "Tổng hợp" : "Bài " + esc(r.lesson)) + "</td><td>" + esc(r.gameName || r.game) + "</td><td>" + r.score + "/" + r.total + '</td><td><span class="tp ' + (r.pct >= 80 ? "good" : r.pct >= 60 ? "warn" : "bad") + '">' + r.pct + "%</span></td></tr>"; }).join("");
    app.innerHTML = '<button class="back" data-go="home">' + ICONS.back + 'Trang chủ</button><div class="lesson-title"><h1 class="h1">Lịch sử của tôi</h1><p class="sub">' + (rs.length ? rs.length + " lượt làm bài, điểm trung bình " + avgP + "%." : "Bạn chưa làm bài nào.") + '</p></div><section class="card t-card"><div class="t-scroll"><table class="t-table"><thead><tr><th>Thời gian</th><th>Bài</th><th>Game</th><th>Đúng</th><th>Điểm</th></tr></thead><tbody>' + (rows || '<tr><td colspan="5" class="t-empty">Chưa có dữ liệu.</td></tr>') + "</tbody></table></div></section>";
  }
  app.addEventListener("submit", function (e) { if (e.target.id === "loginform") { e.preventDefault(); doLogin($("#code").value); } });
  $("#userbtn").addEventListener("click", function (e) { e.stopPropagation(); var m = $("#umenu"); m.hidden = !m.hidden; });
  $("#umenu").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return; $("#umenu").hidden = true;
    var v = b.dataset.um;
    if (v === "logout") logout(); else if (v === "teacher") nav("#giao-vien"); else if (v === "history") nav("#lich-su"); else nav("#home");
  });
  document.addEventListener("click", function (e) { if (!e.target.closest("#umenu") && !e.target.closest("#userbtn")) $("#umenu").hidden = true; });
  window.addEventListener("online", function () { flush(); });

  /* [ĐỢT 2] Thanh xác nhận thay window.confirm (không bị chặn, hợp giao diện, có Esc). */
  function ask(msg, yes, cb) {
    var old = document.getElementById("askbar"); if (old) old.remove();
    var d = document.createElement("div"); d.id = "askbar"; d.className = "askbar"; d.setAttribute("role", "alertdialog"); d.setAttribute("aria-label", msg);
    d.innerHTML = '<span class="ask-msg"></span><span class="ask-btns"><button type="button" class="btn ghost small" data-ask="no">Quay lại</button><button type="button" class="btn small" data-ask="yes"></button></span>';
    d.querySelector(".ask-msg").textContent = msg; d.querySelector('[data-ask="yes"]').textContent = yes || "Đồng ý";
    function close(ok) { document.removeEventListener("keydown", key, true); d.remove(); if (ok) cb(); }
    function key(e) { if (e.key === "Escape") { e.stopPropagation(); close(false); } }
    d.addEventListener("click", function (e) { var b = e.target.closest("[data-ask]"); if (b) close(b.dataset.ask === "yes"); });
    document.addEventListener("keydown", key, true);
    document.body.appendChild(d); d.querySelector('[data-ask="no"]').focus();
  }

  /* [ĐỢT 2] Dải trạng thái mạng: offline và số kết quả chờ gửi. */
  function paintNet() {
    var el = document.getElementById("netbar");
    var n = SESSION && SESSION.role === "student" ? queue.length : 0, off = typeof navigator.onLine === "boolean" && !navigator.onLine;
    if (!n && !off) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement("div"); el.id = "netbar"; el.className = "netbar"; el.setAttribute("role", "status"); app.parentNode.insertBefore(el, app); }
    el.innerHTML = '<span>' + (off ? "Đang offline. " : "") + (n ? n + " kết quả chờ gửi cho giáo viên." : "Bài làm sẽ được lưu khi có mạng.") + "</span>" + (n && !off ? '<button type="button" class="btn ghost small" id="netretry">Gửi lại</button>' : "");
    var rb = el.querySelector("#netretry"); if (rb) rb.onclick = function () { rb.disabled = true; flush().then(paintNet); };
  }
  window.addEventListener("online", function () { setTimeout(paintNet, 1500); });
  window.addEventListener("offline", paintNet);
  window.addEventListener("storage", function (e) { if (SESSION && e.key === qKey()) { qSync(); paintNet(); } });
  /* Còn kết quả chờ gửi thì tự thử lại: mỗi phút, và khi học sinh mở lại màn hình (không chỉ khi có sự kiện "online"). */
  function retrySend() { if (SESSION && SESSION.role === "student" && queue.length && navigator.onLine !== false && !document.hidden) flush().then(paintNet); }
  setInterval(retrySend, 60000);
  document.addEventListener("visibilitychange", retrySend);

  window.HD = { app: app, ask: ask, esc: esc, toast: toast, topBar: topBar, speak: speak, record: record, sfx: sfx, ICONS: ICONS, GAMES: GAMES, SHEETS: SHEETS, writeWord: writeWord, LESSONS: LESSONS, ALL: ALL, api: api, level: function () { return VLV; }, maxLv: maxLv, lvOK: lvOK, setLevel: function (v) { if (lvOK(v)) VLV = v; }, lname: lname, lshort: lshort, get session() { return SESSION; }, view: function () { return S.view; } };
  if (window.HD_TEACHER) window.HD_TEACHER.init(window.HD);
  if (window.HD_WRITE) window.HD_WRITE.init(window.HD);
  if (window.HD_SHEET) window.HD_SHEET.init(window.HD);
  if (window.HD_SEARCH) window.HD_SEARCH.init(window.HD);
  if (window.HD_TBV) window.HD_TBV.init(window.HD);
  if (window.HD_LISTEN) window.HD_LISTEN.init(window.HD);
  if (window.HD_NGHEV) window.HD_NGHEV.init(window.HD);

  /* ---------- khởi động ---------- */
  paintMute();
  $("#tagline").textContent = CFG.tagline;
  $("#foot-name").textContent = CFG.siteName.toUpperCase();
  $("#foot-phone").textContent = CFG.phone;
  try { if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(function () { /* bỏ qua */ }); } catch (e) { /* bỏ qua */ }
  if (SESSION) { qLoad(); paintUser(); }
  route();
  refreshMe();
})();
