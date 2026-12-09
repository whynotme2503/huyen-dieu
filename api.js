/* HUYEN DIEU · kết nối máy chủ (Google Apps Script) hoặc chế độ thử trong trình duyệt. */
(function () {
  "use strict";
  var URLX = (window.HD_API && window.HD_API.url) || "", demo = !URLX;

  /* Google Sheet có thể biến "3-1" thành ngày (Sat Jan 03 2026 ...): đổi lại thành "3-1" */
  var MON = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
  function fixLessons(x) {
    if (x && typeof x === "object") for (var k in x) {
      var v = x[k];
      if (k === "lesson" && typeof v === "string") { var m = /^[A-Z][a-z]{2} ([A-Z][a-z]{2}) (\d{1,2}) \d{4}/.exec(v); if (m && MON[m[1]]) x[k] = (+m[2]) + "-" + MON[m[1]]; }
      else if (v && typeof v === "object") fixLessons(v);
    }
    return x;
  }
  function remote(action, payload) {
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 25000);
    var body = {}; for (var k in (payload || {})) body[k] = payload[k]; body.action = action;
    return fetch(URLX, { method: "POST", body: JSON.stringify(body), signal: ctl.signal, redirect: "follow" })
      .then(function (r) { return r.json(); }).then(fixLessons)
      .catch(function () { return { ok: false, error: "network" }; })
      .then(function (x) { clearTimeout(t); return x; });
  }

  /* ---------- chế độ thử ---------- */
  var DBK = "hd-demo-db-v1", mem = null, DAY = 86400000;
  function norm(c) { return String(c || "").trim().toUpperCase(); }
  function rng(s) { return function () { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
  function seed() {
    var R = rng(20261113), L = window.HD_LESSONS, G = window.HD_GAMES || [];
    var names = [["Học sinh mẫu 1", "Lớp A", .93], ["Học sinh mẫu 2", "Lớp A", .78], ["Học sinh mẫu 3", "Lớp A", .55], ["Học sinh mẫu 4", "Lớp B", .86], ["Học sinh mẫu 5", "Lớp B", .66], ["Học sinh mẫu 6", "Lớp B", .72]];
    var D = { teacherCode: "GV-DEMO", students: [], results: [], assignments: [], classes: [{ name: "Lớp A", note: "Ví dụ", url: "" }, { name: "Lớp B", note: "Ví dụ", url: "" }], seq: 0 };
    names.forEach(function (n, i) {
      var code = "HS-000" + (i + 1); D.students.push({ code: code, name: n[0], cls: n[1], active: true, created: new Date(Date.now() - 25 * DAY).toISOString() });
      var count = i === 2 ? 5 : 8 + Math.floor(R() * 8);
      for (var k = 0; k < count; k++) {
        var lessonObj = L.filter(function (l) { return l.words.length; }), lp = lessonObj[Math.floor(R() * lessonObj.length)], lid = R() < .15 ? "all" : String(lp.id);
        var pool = lid === "all" ? [].concat.apply([], lessonObj.map(function (l) { return l.words; })) : lp.words, g = G[Math.floor(R() * G.length)] || { id: "listen-hanzi", name: "Nghe → chọn chữ Hán" };
        var total = g.id === "match" ? Math.min(6, pool.length) : Math.min(10, pool.length), score = Math.max(0, Math.min(total, Math.round(total * (n[2] + (R() - .5) * .3))));
        var words = pool.slice().sort(function () { return R() - .5; }).slice(0, total).map(function (w) { return w[0]; });
        var wrong = words.slice().sort(function (a, b) { return (pool.map(function (w) { return w[0]; }).indexOf(a) < 3 ? -1 : 0) + (R() - .5); }).slice(0, total - score);
        D.results.push({ t: new Date(Date.now() - Math.floor(R() * (i === 2 ? 14 : 20)) * DAY - Math.floor(R() * 36000000)).toISOString(), code: code, name: n[0], cls: n[1], lesson: lid, game: g.id, gameName: g.name, score: score, total: total, pct: Math.round(score / total * 100), secs: 40 + Math.floor(R() * 120), words: words, wrong: wrong, assignmentId: "" });
      }
    });
    D.assignments.push({ id: "A-demo1", title: "Ôn nghe Bài 1", lesson: "1", game: "listen-hanzi", due: new Date(Date.now() + 3 * DAY).toISOString().slice(0, 10), cls: "all", note: "Làm ít nhất 1 lượt, cố gắng đạt trên 80%.", created: new Date().toISOString() });
    return D;
  }
  function db() {
    if (mem) return mem;
    try { var d = JSON.parse(localStorage.getItem(DBK)); if (d && d.students) { mem = d; return d; } } catch (e) { /* bỏ qua */ }
    mem = seed(); persist(); return mem;
  }
  function persist() { try { localStorage.setItem(DBK, JSON.stringify(mem)); } catch (e) { /* bỏ qua */ } }
  function who(D, code) {
    code = norm(code);
    if (code && code === norm(D.teacherCode)) return { role: "teacher", name: "Giáo viên", cls: "", code: code, master: true, scope: null };
    var tc = (D.teachers || []).filter(function (x) { return norm(x.code) === code && x.active !== false; })[0];   /* [VÁ GIÁO VIÊN THEO LỚP] */
    if (tc) return { role: "teacher", name: tc.name, cls: "", code: tc.code, master: false, scope: tc.classes || [] };
    var s = D.students.filter(function (x) { return norm(x.code) === code && x.active !== false; })[0];
    return s ? { role: "student", name: s.name, cls: s.cls, code: s.code } : null;
  }
  function genCode(D) {
    var A = "23456789ABCDEFGHJKMNPQRSTUVWXYZ", c;
    do { c = "HD-"; for (var i = 0; i < 4; i++) c += A.charAt(Math.floor(Math.random() * A.length)); } while (D.students.some(function (s) { return s.code === c; }));
    return c;
  }

  /* ---------- bảng xếp hạng thi đua (tuần / tháng) ----------
     Điểm mỗi lượt = pct / 10 làm tròn (tối đa 10), tính tối đa 12 lượt mỗi ngày, lượt phải có từ 5 câu trở lên.
     Nộp bài tập được giao đúng hạn: +20 điểm cho mỗi bài tập. */
  var BOARD_DAILY_CAP = 12, BOARD_ASSIGN_BONUS = 20, BOARD_MIN_TOTAL = 5;
  function shortName_(n) { var p = String(n || "").trim().split(/\s+/); return p.length < 2 ? p[0] || "" : p[p.length - 1] + " " + p[0].charAt(0).toUpperCase() + "."; }
  function lvl_(x) { x = Math.round(+x); return x >= 1 && x <= 3 ? x : 1; }
  function boardCalc_(students, results, assignments, dayOf, starts, lvOf) {
    lvOf = lvOf || {};
    var act = {}, byClass = {}, out = {};
    students.forEach(function (s) { if (s.active !== false) { act[s.code] = s; if (s.cls) byClass[s.cls] = (byClass[s.cls] || 0) + 1; } });
    var asg = {}; assignments.forEach(function (a) { asg[a.id] = a; });
    var rs = results.map(function (r) { return { r: r, ms: new Date(r.t).getTime() }; }).sort(function (a, b) { return a.ms - b.ms; });
    Object.keys(starts).forEach(function (per) {
      var st = starts[per], P = {}, dayCnt = {}, seenAsg = {};
      rs.forEach(function (x) {
        var r = x.r; if (x.ms < st || !act[r.code]) return;
        var p = P[r.code] || (P[r.code] = { code: r.code, p: 0, k: 0 });
        var day = dayOf(x.ms), key = r.code + "|" + day;
        if ((+r.total || 0) >= BOARD_MIN_TOTAL && (dayCnt[key] = (dayCnt[key] || 0) + 1) <= BOARD_DAILY_CAP) { p.p += Math.min(10, Math.round((+r.pct || 0) / 10)); p.k++; }
        var a = r.assignmentId ? asg[r.assignmentId] : null, ak = r.code + "|" + r.assignmentId;
        if (a && !seenAsg[ak]) { seenAsg[ak] = 1; if (!a.due || day <= a.due) p.p += BOARD_ASSIGN_BONUS; }
      });
      var list = Object.keys(P).map(function (c) { var s = act[c]; return { code: c, n: shortName_(s.name), c: s.cls || "", lv: lvOf[s.cls] || 1, p: P[c].p, k: P[c].k }; })
        .filter(function (x) { return x.p > 0; })
        .sort(function (a, b) { return b.p - a.p || b.k - a.k || (a.n < b.n ? -1 : 1); });
      var cls = {};
      list.forEach(function (x) { if (x.c) { var o = cls[x.c] || (cls[x.c] = { c: x.c, tot: 0, act: 0 }); o.tot += x.p; o.act++; } });
      var cl = Object.keys(byClass).map(function (c) { var o = cls[c] || { tot: 0, act: 0 }; return { c: c, lv: lvOf[c] || 1, n: byClass[c], act: o.act, tot: o.tot, avg: Math.round(o.tot / byClass[c] * 10) / 10 }; })
        .sort(function (a, b) { return b.avg - a.avg || b.tot - a.tot || (a.c < b.c ? -1 : 1); });
      out[per] = { students: list, classes: cl };
    });
    return out;
  }
  /* rút gọn cho từng người xem: top 10 + thứ hạng của chính mình, không lộ mã học sinh */
  function boardView_(full, me, level) {
    var out = {};
    Object.keys(full).forEach(function (per) {
      var f = { students: full[per].students.filter(function (x) { return x.lv === level; }), classes: full[per].classes.filter(function (x) { return x.lv === level; }) }, idx = -1;
      f.students.forEach(function (x, i) { if (me && x.code === me.code) idx = i; });
      out[per] = { students: f.students.slice(0, 10).map(function (x, i) { return { r: i + 1, n: x.n, c: x.c, p: x.p, me: !!(me && x.code === me.code) }; }), classes: f.classes, total: f.students.length, me: idx >= 0 ? { r: idx + 1, p: f.students[idx].p } : null };
    });
    return out;
  }

  function localBoard(D, u, level) {
    var now = new Date(), d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()), dow = (now.getDay() + 6) % 7;
    var week = new Date(d0.getTime() - dow * 86400000).getTime(), month = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    var lvMap = {}; (D.classes || []).forEach(function (c) { lvMap[c.name] = lvl_(c.level); });
    var two = function (n) { return ("0" + n).slice(-2); };
    var full = boardCalc_(D.students, D.results, D.assignments, function (t) { var d = new Date(t); return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); }, { week: week, month: month }, lvMap);
    return boardView_(full, u.role === "student" ? u : null, level);
  }
  function levelOf(D, u) { var c = (D.classes || []).filter(function (x) { return x.name === u.cls; })[0]; return c ? lvl_(c.level) : 1; }
  function local(action, req) {
    var D = db(), u = who(D, req.code);
    if (action === "login") return u ? { ok: true, role: u.role, name: u.name, cls: u.cls, code: u.code, level: levelOf(D, u), master: !!u.master, scope: u.scope || null } : { ok: false, error: "auth" };
    if (!u) return { ok: false, error: "auth" };
    if (action === "submit") {
      if (u.role !== "student") return { ok: false, error: "role" };
      var r = req.rec; D.details = D.details || {};
      if (r.rid && D.results.some(function (x) { return x.rid === r.rid; })) return { ok: true };   /* [VÁ CHI TIẾT] mô phỏng chống trùng theo mã lượt */
      var hasDet = !!(r.rid && r.detail && Array.isArray(r.detail.items) && JSON.stringify(r.detail).length < 225000); if (hasDet) D.details[r.rid] = { rid: r.rid, code: u.code, aid: r.assignmentId || "", game: r.game, t: new Date().toISOString(), detail: r.detail };
      D.results.push({ rid: r.rid || "", det: hasDet, t: new Date().toISOString(), code: u.code, name: u.name, cls: u.cls, lesson: String(r.lesson), game: r.game, gameName: r.gameName, score: r.score, total: r.total, pct: r.pct, secs: r.secs, words: r.words || [], wrong: r.wrong || [], assignmentId: r.assignmentId || "" });
      persist(); return { ok: true };
    }
    if (action === "board") { var lv = u.role === "student" ? levelOf(D, u) : lvl_(req.level); return { ok: true, level: lv, board: localBoard(D, u, lv) }; }
    if (action === "me") {
      return { ok: true, level: levelOf(D, u), results: D.results.filter(function (x) { return x.code === u.code; }), assignments: D.assignments.filter(function (a) { return !a.cls || a.cls === "all" || a.cls === u.cls; }) };
    }
    if (u.role !== "teacher") return { ok: false, error: "role" };
    var canC = function (c) { c = String(c == null ? "" : c); return !!u.master || (c !== "" && c !== "all" && (u.scope || []).indexOf(c) >= 0); };
    var canS = function (code) { var s = D.students.filter(function (x) { return norm(x.code) === norm(code); })[0]; return !!s && canC(s.cls); };
    if (action === "admin") {
      var ad = { ok: true, students: D.students, results: D.results, assignments: D.assignments, classes: D.classes || [], master: !!u.master, scope: u.scope || null };
      if (!u.master) { var cs = {}; ad.students = D.students.filter(function (s) { if (canC(s.cls)) { cs[s.code] = 1; return true; } return false; }); ad.results = D.results.filter(function (x) { return cs[x.code]; }); ad.assignments = D.assignments.filter(function (a) { return a.cls === "all" || canC(a.cls); }); ad.classes = (D.classes || []).filter(function (c) { return canC(c.name); }); }
      return ad;
    }
    if (action === "teachers" || action === "addTeacher" || action === "setTeacher" || action === "deleteTeacher") {
      if (!u.master) return { ok: false, error: "master" };
      D.teachers = D.teachers || []; var allc = (D.classes || []).map(function (c) { return c.name; });
      var pk = function (l) { var m = {}; return (Array.isArray(l) ? l : []).map(function (x) { return String(x).trim(); }).filter(function (x) { if (!x || m[x] || allc.indexOf(x) < 0 || x.indexOf(";") >= 0) return false; m[x] = 1; return true; }); };
      if (action === "teachers") return { ok: true, teachers: D.teachers };
      if (action === "addTeacher") { var tn = String(req.name || "").trim().slice(0, 60); if (!tn) return { ok: false, error: "name" }; var tcd; do { tcd = "GV-" + Math.random().toString(36).slice(2, 8).toUpperCase(); } while (who(D, tcd)); var nt = { code: tcd, name: tn, classes: pk(req.classes), active: true, created: new Date().toISOString() }; D.teachers.push(nt); persist(); return { ok: true, teacher: nt }; }
      var th = D.teachers.filter(function (x) { return norm(x.code) === norm(req.teacherCode); })[0]; if (!th) return { ok: false, error: "notfound" };
      if (action === "setTeacher") { if (req.classes !== undefined) th.classes = pk(req.classes); if (req.active !== undefined) th.active = !!req.active; if (req.name !== undefined && String(req.name).trim()) th.name = String(req.name).trim().slice(0, 60); persist(); return { ok: true }; }
      D.teachers = D.teachers.filter(function (x) { return x !== th; }); persist(); return { ok: true };
    }
    if (["addClass", "deleteClass", "refreshAll"].indexOf(action) >= 0 && !u.master) return { ok: false, error: "scope" };
    if (action === "setClassLevel" && !canC(req.name)) return { ok: false, error: "scope" };
    if (action === "exportClass" && !canC(req.name)) return { ok: false, error: "scope" };
    if (action === "moveStudent" && (!canS(req.studentCode) || !canC(String(req.cls || "")))) return { ok: false, error: "scope" };
    if (action === "setActive" && !canS(req.studentCode)) return { ok: false, error: "scope" };
    if (action === "addStudents" && !u.master && (req.list || []).some(function (x) { return !canC(String(x.cls || "")); })) return { ok: false, error: "scope" };
    if (action === "saveAssignment" && !u.master && !canC(String((req.a || {}).cls || ""))) return { ok: false, error: "scope" };
    if (action === "deleteAssignment" && !u.master) { var da = D.assignments.filter(function (x) { return x.id === String(req.id); })[0]; if (!da || !canC(da.cls)) return { ok: false, error: "scope" }; }
    if (action === "detail") { var dd = (D.details || {})[String(req.rid || "")]; var ds = dd && D.students.filter(function (s) { return s.code === dd.code; })[0]; return ds && canC(ds.cls) ? { ok: true, found: true, rid: dd.rid, code: dd.code, aid: dd.aid, game: dd.game, t: dd.t, detail: dd.detail } : { ok: true, found: false }; }
    if (action === "addClass") {
      var nm = String(req.name || "").trim().slice(0, 40); if (!nm) return { ok: false, error: "name" };
      D.classes = D.classes || []; if (D.classes.some(function (c) { return c.name.toLowerCase() === nm.toLowerCase(); })) return { ok: false, error: "exists" };
      D.classes.push({ name: nm, note: String(req.note || "").slice(0, 80), url: "", level: lvl_(req.level) }); persist(); return { ok: true };
    }
    if (action === "setClassLevel") {
      D.classes = D.classes || []; var hit = D.classes.filter(function (c) { return c.name === req.name; })[0];
      if (!hit) { if (!D.students.some(function (s) { return s.cls === req.name; })) return { ok: false, error: "name" }; hit = { name: req.name, note: "", url: "" }; D.classes.push(hit); }
      hit.level = lvl_(req.level); persist(); return { ok: true, classes: D.classes };
    }
    if (action === "deleteClass") {
      if (D.students.some(function (s) { return s.cls === req.name; })) return { ok: false, error: "notEmpty" };
      D.classes = (D.classes || []).filter(function (c) { return c.name !== req.name; }); persist(); return { ok: true };
    }
    if (action === "moveStudent") { D.students.forEach(function (s) { if (s.code === req.studentCode) s.cls = String(req.cls || ""); }); persist(); return { ok: true }; }
    if (action === "exportClass") return { ok: true, url: "", demo: true };
    if (action === "refreshAll") return { ok: true, demo: true, classes: D.classes || [] };
    if (action === "addStudents") {
      var made = (req.list || []).map(function (x) { var s = { code: genCode(D), name: String(x.name).slice(0, 60), cls: String(x.cls || "").slice(0, 30), active: true, created: new Date().toISOString() }; D.students.push(s); return s; });
      persist(); return { ok: true, created: made };
    }
    if (action === "setActive") { D.students.forEach(function (s) { if (s.code === req.studentCode) s.active = !!req.active; }); persist(); return { ok: true }; }
    if (action === "saveAssignment") { var a = req.a; a.id = "A" + Date.now().toString(36); a.created = new Date().toISOString(); D.assignments.push(a); persist(); return { ok: true, id: a.id }; }
    if (action === "deleteAssignment") { D.assignments = D.assignments.filter(function (x) { return x.id !== req.id; }); persist(); return { ok: true }; }
    if (action === "resetDemo") { mem = seed(); persist(); return { ok: true }; }
    return { ok: false, error: "unknown" };
  }
  function call(action, payload) {
    if (!demo) return remote(action, payload);
    return new Promise(function (res) { setTimeout(function () { var out; try { out = JSON.parse(JSON.stringify(local(action, payload || {}))); } catch (e) { out = { ok: false, error: String(e) }; } res(out); }, 120); });
  }
  window.HD_API_CLIENT = { call: call, demo: demo };
})();
