/* HUYEN DIEU · Nghe tự luyện: nghe cả bài (lượt 1), rồi mở lời bài để đọc, tra từ, nghe lại từng câu (lượt 2).
   Dữ liệu: nghe.js (window.HD_NGHE, tự sinh bằng tools/build_nghe.py). Không chấm điểm.
   Trạng thái "đã nghe" chỉ lưu trên máy (localStorage) theo mã học sinh. */
(function () {
  "use strict";
  var H, FILTER = "all", QUERY = "", CUR = null, stopper = null, tip = null, tipFor = null;
  var SPEEDS = [0.75, 1, 1.25];

  function esc(s) { return H.esc(s); }
  function $(s) { return H.app.querySelector(s); }
  function all() { return (window.HD_NGHE || []).filter(function (x) { return H.lvOK(x.level); }); }

  /* ---------- đã nghe ---------- */
  function key() { var s = H.session || {}; return "hd-nghe:" + (s.code || s.role || ""); }
  function heard() { try { return JSON.parse(localStorage.getItem(key()) || "{}") || {}; } catch (e) { return {}; } }
  function setHeard(id, on) {
    var m = heard(); if (on) m[id] = Date.now(); else delete m[id];
    try { localStorage.setItem(key(), JSON.stringify(m)); } catch (e) { H.toast("Máy không lưu được trạng thái đã nghe."); }
  }
  function heardBtn(id, on, big) {
    return '<button type="button" class="' + (big ? "btn " + (on ? "yes" : "") : "nq-mark" + (on ? " on" : "")) + '" data-nq="mark" data-id="' + esc(id) + '" aria-pressed="' + on + '">' +
      (on ? "✓ Đã nghe" : big ? "Đánh dấu đã nghe" : "○ Chưa nghe") + "</button>";
  }

  /* ---------- danh sách ---------- */
  function plain(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d"); }
  function cards() {
    var m = heard(), q = plain(QUERY).trim();
    var rows = all().filter(function (x) {
      if (FILTER === "new" && m[x.id]) return false;
      if (FILTER === "done" && !m[x.id]) return false;
      return !q || plain(x.title + " " + x.lines.map(function (l) { return l.zh; }).join("")).indexOf(q) >= 0;
    });
    if (!rows.length) return '<p class="sub nq-empty">Không có bài nghe nào phù hợp.</p>';
    return rows.map(function (x, i) {
      var cover = x.img ? '<img src="' + esc(x.img) + '" alt="" loading="lazy">' : '<span class="nq-block nq-c' + (i % 4) + '" lang="zh-CN">' + esc(x.id.slice(1)) + "</span>";
      return '<article class="nq-item"><a class="nq-open" href="#nghe-tu-luyen-' + esc(x.id) + '"><span class="nq-cover">' + cover + '<span class="nq-lv">HSK ' + esc(x.level) + '</span></span><span class="nq-name">' + esc(x.title) + "</span></a>" + heardBtn(x.id, !!m[x.id]) + "</article>";
    }).join("");
  }
  function list() {
    CUR = null;
    var tabs = [["all", "Tất cả"], ["new", "Chưa nghe"], ["done", "Đã nghe"]].map(function (t) {
      return '<button type="button" class="lvtab' + (FILTER === t[0] ? " on" : "") + '" data-nq="filter" data-v="' + t[0] + '" aria-pressed="' + (FILTER === t[0]) + '">' + t[1] + "</button>";
    }).join("");
    H.app.innerHTML = '<div class="home-head"><h1 class="h1">Nghe tự luyện</h1><p class="sub">Nghe cả bài trước, sau đó mở lời để đọc và tra từ. Chọn bài nào cũng được.</p></div>' +
      '<input type="search" class="sr-input nq-search" data-nq-search placeholder="Tìm theo tên bài hoặc chữ Hán trong bài…" aria-label="Tìm bài nghe" value="' + esc(QUERY) + '">' +
      '<div class="lvtabs nq-filter">' + tabs + '</div><div class="nq-grid">' + cards() + "</div>";
  }

  /* ---------- từ trong câu (đã tách sẵn trong nghe.js) ---------- */
  function words(l) {
    var out = "", i = 0;
    (l.words || []).forEach(function (w) {
      var at = l.zh.indexOf(w[0], i); if (at < 0) return;
      out += esc(l.zh.slice(i, at)) + '<span class="nw" data-w="' + esc(w[0]) + '" data-py="' + esc(w[1]) + '" data-vi="' + esc(w[2]) + '"><ruby>' + esc(w[0]) + "<rt>" + esc(w[1]) + "</rt></ruby></span>";
      i = at + w[0].length;
    });
    return out + esc(l.zh.slice(i));
  }

  /* ---------- tooltip ---------- */
  function canHover() { return window.matchMedia("(hover: hover)").matches; }
  function hideTip() { tipFor = null; if (tip) tip.hidden = true; }
  function makeTip() {
    tip = document.createElement("div"); tip.className = "nq-tip"; tip.setAttribute("role", "tooltip");
    tip.addEventListener("click", function (e) {
      e.stopPropagation();
      if (!e.target.closest(".nq-say") || !tipFor) return;
      var sentence = tipFor.closest(".nq-s"); hideTip(); playLine(sentence);
    });
    document.body.appendChild(tip);
  }
  function showTip(el) {
    if (!tip) makeTip();
    tip.innerHTML = '<b lang="zh-CN">' + esc(el.getAttribute("data-w")) + '</b><span class="py">' + esc(el.getAttribute("data-py")) + "</span><span>" + esc(el.getAttribute("data-vi")) + "</span>" +
      (!canHover() && CUR.lines[+el.closest(".nq-s").getAttribute("data-i")].t ? '<button type="button" class="nq-say">▶ Nghe câu này</button>' : "");
    tip.hidden = false; tipFor = el;
    var r = el.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    var x = Math.max(8, Math.min(r.left + r.width / 2 - tip.offsetWidth / 2, vw - tip.offsetWidth - 8));
    var y = r.top - tip.offsetHeight - 8; if (y < 8) y = r.bottom + 8;
    tip.style.left = x + "px"; tip.style.top = y + "px";
  }

  /* ---------- trang một bài ---------- */
  function detail(x) {
    CUR = x;
    var on = !!heard()[x.id];
    H.app.innerHTML = '<div><a class="back" href="#nghe-tu-luyen">' + H.ICONS.back + 'Nghe tự luyện</a></div>' +
      '<section class="card nq-card"><div class="eyebrow">HSK ' + esc(x.level) + '</div><h1 class="h1">' + esc(x.title) + "</h1>" + (x.img ? '<img class="nq-hero" src="' + esc(x.img) + '" alt="">' : "") +
      '<audio class="nq-audio" controls preload="metadata" src="' + esc(x.audio) + '"></audio>' +
      '<div class="nq-speeds" role="group" aria-label="Tốc độ phát"><span class="sub">Tốc độ</span>' + SPEEDS.map(function (s) {
        return '<button type="button" class="lvtab' + (s === 1 ? " on" : "") + '" data-nq="speed" data-v="' + s + '" aria-pressed="' + (s === 1) + '">' + s + "x</button>";
      }).join("") + "</div>" +
      '<div class="nq-reveal"><p class="sub">Lượt 1: hãy nghe và đoán nội dung. Khi đã sẵn sàng thì mở lời bài.</p><button type="button" class="btn" data-nq="reveal">Xem chữ</button></div>' +
      '<div class="nq-text" hidden></div>' +
      '<div class="nq-foot">' + heardBtn(x.id, on, true) + "</div></section>";
    var a = $(".nq-audio");
    a.addEventListener("pause", function () { if (a.paused) clearStop(); });
    a.addEventListener("error", function () { H.toast("Không tải được file nghe. Kiểm tra mạng rồi thử lại."); });
  }
  /* Lời bài giữ nguyên đoạn văn; mỗi câu là một đoạn chữ liền, bấm vào để nghe lại. */
  function passage(lines) {
    var paras = [];
    lines.forEach(function (l, i) {
      (paras[l.p] || (paras[l.p] = [])).push('<span class="nq-s" data-i="' + i + '">' + words(l) + "</span>");
    });
    return paras.map(function (p) { return "<p>" + p.join("") + "</p>"; }).join("");
  }
  function reveal() {
    var box = $(".nq-text");
    box.innerHTML = '<div class="nq-tools"><button type="button" class="lvtab" data-nq="allpy" aria-pressed="false">Pinyin cả bài</button></div>' +
      '<p class="sub nq-hint">' + (canHover() ? "Bấm vào câu để nghe lại. Rê chuột vào từ để xem pinyin và nghĩa." : "Chạm vào từ để xem pinyin, nghĩa và nghe lại câu.") + "</p>" +
      '<div class="nq-body" lang="zh-CN">' + passage(CUR.lines) + "</div>";
    box.hidden = false;
    $(".nq-reveal").hidden = true;
  }

  function clearStop() { if (stopper) { clearInterval(stopper); stopper = null; } var on = $(".nq-s.playing"); if (on) on.classList.remove("playing"); }
  function playLine(el) {
    var l = CUR.lines[+el.getAttribute("data-i")], a = $(".nq-audio");
    if (!l || !l.t || !a) return;
    clearStop();
    var go = function () {
      a.currentTime = l.t[0];
      var p = a.play(); if (p && p.catch) p.catch(function () { /* trình duyệt chặn phát: bỏ qua */ });
      el.classList.add("playing");
      stopper = setInterval(function () {
        if (!a.isConnected) return clearStop();
        if (a.currentTime >= l.t[1] || a.currentTime < l.t[0] - 0.5) { var past = a.currentTime >= l.t[1]; clearStop(); if (past) a.pause(); }
      }, 40);
    };
    if (a.readyState >= 1) go(); else { a.addEventListener("loadedmetadata", go, { once: true }); a.load(); }
  }

  function toggle(btn, on) { btn.classList.toggle("on", on); btn.setAttribute("aria-pressed", on); }

  function onClick(e) {
    if (H.view() !== "nghe") return;
    var w = e.target.closest(".nw");
    if (w) {
      showTip(w); e.stopPropagation();
      if (canHover()) playLine(w.closest(".nq-s"));
      return;
    }
    hideTip();
    var b = e.target.closest("[data-nq]");
    if (!b) {
      var sentence = e.target.closest(".nq-s");
      if (sentence && !String(window.getSelection())) playLine(sentence);
      return;
    }
    var k = b.getAttribute("data-nq"), v = b.getAttribute("data-v");
    if (k === "filter") { FILTER = v; return list(); }
    if (k === "mark") {
      var id = b.getAttribute("data-id"), on = !heard()[id];
      setHeard(id, on);
      if (CUR) { $(".nq-foot").innerHTML = heardBtn(id, on, true); return; }
      $(".nq-grid").innerHTML = cards(); return;
    }
    if (k === "speed") {
      var a = $(".nq-audio"); a.defaultPlaybackRate = a.playbackRate = +v;
      H.app.querySelectorAll('[data-nq="speed"]').forEach(function (x) { toggle(x, x === b); });
      return;
    }
    if (k === "reveal") return reveal();
    if (k === "allpy") {
      var py = !b.classList.contains("on"); toggle(b, py);
      $(".nq-body").classList.toggle("show-py", py);
    }
  }

  window.HD_NGHEV = {
    init: function (host) {
      H = host;
      H.app.addEventListener("click", onClick);
      H.app.addEventListener("input", function (e) {
        if (!e.target.hasAttribute("data-nq-search")) return;
        QUERY = e.target.value; $(".nq-grid").innerHTML = cards();
      });
      H.app.addEventListener("mouseover", function (e) { var w = e.target.closest(".nw"); if (w) showTip(w); });
      H.app.addEventListener("mouseout", function (e) { var w = e.target.closest(".nw"); if (w && w === tipFor && canHover()) hideTip(); });
      document.addEventListener("click", hideTip);
      window.addEventListener("scroll", hideTip, { passive: true });
      window.addEventListener("hashchange", function () { hideTip(); clearStop(); });
    },
    /* id rỗng: danh sách. Trả về false nếu không có bài hoặc bài cao hơn trình độ lớp. */
    render: function (id) {
      hideTip(); clearStop();
      if (!id) { list(); return true; }
      var x = all().filter(function (i) { return i.id === id; })[0];
      if (!x) return false;
      detail(x); window.scrollTo(0, 0);
      return true;
    }
  };
})();
