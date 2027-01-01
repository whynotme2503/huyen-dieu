/* Bảng giáo viên, mục "Web tự học": tạo mã và theo dõi học sinh của web Tự học HSK.
   Dữ liệu nằm ở Google Sheet riêng của web tự học, không đụng tới Sheet của web này.
   Link máy chủ đọc từ file config.js của web tự học nên chỉ phải điền một chỗ. */
(function () {
  "use strict";
  var MO = false, N = null, H, root, old, URL_ = null, D = null, made = null, who = "", busy = false, msg = "", BASE = "../tu-hoc-hsk/", WEB = "https://whynotme2503.github.io/tu-hoc-hsk/";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function panel(t, b) { return '<section class="card t-card"><h3 class="t-h">' + t + "</h3>" + b + "</section>"; }
  function tile(v, l, s) { return '<div class="t-tile"><div class="t-val">' + v + '</div><div class="t-lbl">' + l + "</div>" + (s ? '<div class="t-sub">' + s + "</div>" : "") + "</div>"; }
  /* web tự học gửi kèm "12 lượt truy cập, 34 lượt làm, …" trong phần tóm tắt */
  function num(s, w) { var m = new RegExp("(\\d+) lượt " + w).exec(s.s && s.s.cur || ""); return m ? +m[1] : 0; }
  function sum(a, w) { return a.reduce(function (t, s) { return t + num(s, w); }, 0); }
  function call(action, p) {
    var b = { action: action, code: H.session.code }; for (var k in p || {}) b[k] = p[k];
    return fetch(URL_, { method: "POST", body: JSON.stringify(b), redirect: "follow" }).then(function (r) { return r.json(); }).catch(function () { return { ok: false, error: "network" }; });
  }
  var ERR = { network: "Chưa kết nối được với máy chủ web tự học. Kiểm tra mạng rồi thử lại.", auth: "Máy chủ web tự học chưa nhận mã giáo viên này.", locked: "Có quá nhiều lần nhập sai mã. Chờ 10 phút rồi thử lại.", notfound: "Không thấy học sinh này trong Sheet. Bấm Tải lại để cập nhật danh sách." };
  function why(r) { return ERR[r && r.error] || "Có lỗi: " + esc(r && r.error || "không rõ") + "."; }

  function load() {
    var go = function () { if (MO) return call("gvDem").then(function (r) { if (r.ok) { N = r; msg = ""; } else if (r.error === "unknown") N = { old: true }; else msg = why(r); paint(); }); return call("gvXem").then(function (r) { if (r.ok) { D = r; msg = ""; } else msg = why(r); paint(); }); };
    if (URL_) return go();
    return fetch(BASE + "config.js", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { var m = /THH_API\s*=\s*["']([^"']*)["']/.exec(t); URL_ = m ? m[1].trim() : ""; MO = /THH_MO\s*=\s*true/.test(t); if (URL_) return go(); paint(); }).catch(function () { msg = ERR.network; paint(); });
  }
  function lvBoxes(lv, attr) { var on = String(lv).split(","); return '<span style="display:inline-flex;gap:12px;flex-wrap:wrap">' + [1, 2, 3].map(function (v) { return '<label style="display:inline-flex;flex-direction:row;gap:5px;align-items:center;font-size:14px;white-space:nowrap"><input type="checkbox" ' + attr + ' value="' + v + '"' + (on.indexOf(String(v)) >= 0 ? " checked" : "") + ">HSK " + v + "</label>"; }).join("") + "</span>"; }

  function setup() {
    return panel("Nối web tự học với Google Sheet (làm một lần)", '<p class="t-sub">Web tự học đang chạy bản xem thử, nhập mã nào cũng vào được. Làm xong các bước này thì chỉ mã bạn tạo mới vào được.</p><ol class="guide"><li>Mở <a href="https://sheets.new" target="_blank" rel="noopener">một Google Sheet mới</a>, đặt tên “Tự học HSK - Quản lý”.</li><li>Trong Sheet đó, vào <b>Tiện ích mở rộng → Apps Script</b>, xóa code mẫu rồi dán mã máy chủ: <button class="btn ghost small" data-th="copygs">Sao chép mã máy chủ</button></li><li>Bấm Lưu, chọn hàm <code>caiDat</code>, bấm <b>Chạy</b> và cấp quyền.</li><li><b>Triển khai → Tùy chọn triển khai mới → Ứng dụng web</b>. Thực thi bằng: <b>Tôi</b>. Người có quyền truy cập: <b>Bất kỳ ai</b>.</li><li>Link kết thúc bằng <code>/exec</code> dán vào file <code>config.js</code> của web tự học.</li></ol>');
  }
  /* web mở tự do: chỉ xem số lượt */
  function dem() {
    if (N.old) return panel("Cập nhật máy chủ để bắt đầu đếm lượt", '<p class="t-sub">Web tự học đã mở tự do. Máy chủ trên Google vẫn là bản cũ nên chưa đếm được.</p><ol class="guide"><li><button class="btn ghost small" data-th="copygs">Sao chép mã máy chủ</button></li><li>Mở Sheet “Tự học HSK - Quản lý”, vào <b>Tiện ích mở rộng → Apps Script</b>, xóa hết code cũ, dán mã vừa sao chép, bấm Lưu.</li><li><b>Triển khai → Quản lý các bản triển khai</b>, bấm biểu tượng bút chì, ô Phiên bản chọn <b>Phiên bản mới</b>, bấm <b>Triển khai</b>. Link giữ nguyên.</li></ol><p><button class="btn small" data-th="reload">Xong, kiểm tra lại</button></p>');
    var R = N.rows, p = N.today.split("-"), cut = new Date(Date.UTC(+p[0], p[1] - 1, +p[2] - 6)).toISOString().slice(0, 10);
    var tong = function (f) { return R.filter(f).reduce(function (a, r) { return [a[0] + r[1], a[1] + r[2], a[2] + r[3]]; }, [0, 0, 0]); };
    var td = function (h, x) { return '<td data-th="' + h + '">' + x + "</td>"; }, row = function (n, a) { return "<tr>" + td("", "<b>" + n + "</b>") + td("Lượt truy cập", a[0].toLocaleString("vi")) + td("Lượt làm bài", a[1].toLocaleString("vi")) + td("Người mới", a[2].toLocaleString("vi")) + "</tr>"; };
    var tb = function (rows) { return '<div class="t-scroll"><table class="t-table stack"><thead><tr><th></th><th>Lượt truy cập</th><th>Lượt làm bài</th><th>Người mới</th></tr></thead><tbody>' + rows + "</tbody></table></div>"; }, all = tong(function () { return true; });
    return (msg ? '<div class="demo-banner" role="alert">' + msg + "</div>" : "") + '<div class="t-tiles">' + tile(all[0].toLocaleString("vi"), "Tổng lượt truy cập") + tile(all[1].toLocaleString("vi"), "Tổng lượt làm bài") + tile(all[2].toLocaleString("vi"), "Số người đã vào", "đếm theo máy") + "</div>" +
      panel("Web tự học", '<p style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost small" data-th="reload">Tải lại</button><button class="btn ghost small" data-th="copy" data-v="' + WEB + '">Sao chép link web</button><a class="btn ghost small" href="' + esc(N.url) + '" target="_blank" rel="noopener">Mở Google Sheet</a></p>' + tb(row("Hôm nay", tong(function (r) { return r[0] === N.today; })) + row("7 ngày qua", tong(function (r) { return r[0] >= cut; })))) +
      (R.length ? panel("Theo ngày", tb(R.slice(-30).reverse().map(function (r) { var q = r[0].split("-"); return row(q[2] + "/" + q[1], r.slice(1)); }).join(""))) : "");
  }
  function html() {
    if (H.api.demo) return panel("Web tự học", '<p class="t-empty">Chế độ thử không có mục này. Đăng nhập bằng mã giáo viên thật để dùng.</p>');
    if (MO && N && URL_) return dem();
    if (msg && !D) return panel("Web tự học", '<p class="t-empty">' + msg + '</p><p><button class="btn small" data-th="reload">Thử lại</button></p>');
    if (URL_ === "") return setup();
    if (!D) return panel("Web tự học", '<p class="t-empty">Đang tải danh sách…</p>');
    var S = D.students, act = S.filter(function (s) { return s.active; });
    var have = {}; S.forEach(function (s) { have[s.code] = 1; }); var cl = {}; (old.students || []).forEach(function (s) { if (s.active !== false && !have[String(s.code).toUpperCase()]) (cl[s.cls || ""] = cl[s.cls || ""] || []).push(s); });
    var out = '<div class="t-tiles">' + tile(act.length, "Học sinh đang mở", S.length - act.length ? S.length - act.length + " mã đang khóa" : "") + tile(sum(S, "truy cập"), "Lượt truy cập") + tile(sum(S, "làm"), "Lượt làm bài") + "</div>" + (msg ? '<div class="demo-banner" role="alert">' + msg + "</div>" : "");
    if (made) out += panel("Mã vừa tạo, hãy gửi cho học sinh", '<div class="t-scroll"><table class="t-table"><thead><tr><th>Họ tên</th><th>Mã</th></tr></thead><tbody>' + made.map(function (x) { return "<tr><td>" + esc(x.name) + '</td><td><b class="code">' + esc(x.code) + "</b></td></tr>"; }).join("") + '</tbody></table></div><p><button class="btn small" data-th="copymade">Sao chép tất cả kèm link web</button></p>');
    out += panel("Tạo mã cho web tự học", '<div class="t-form"><label class="full">Họ tên, mỗi dòng một học sinh<textarea class="t-input" id="th-names" rows="4" placeholder="Nguyễn Văn An&#10;Trần Thu Hà"></textarea></label><div><div class="t-sub" style="margin-bottom:6px">Cấp được học</div>' + lvBoxes("1,2,3", 'class="th-lv"') + '</div><div><button class="btn" data-th="add"' + (busy ? " disabled" : "") + ">" + (busy ? "Đang tạo…" : "Tạo mã") + "</button></div></div>" +
      (Object.keys(cl).length ? '<hr style="border:0;border-top:1px solid var(--line);margin:18px 0"><div class="t-form"><label>Hoặc mở web tự học cho học sinh đã có ở web này<select class="t-input" id="th-cls">' + Object.keys(cl).sort().map(function (c) { return '<option value="' + esc(c) + '">' + esc(c || "Chưa có lớp") + " (" + cl[c].length + " bạn chưa có)</option>"; }).join("") + '</select></label><div><button class="btn ghost" data-th="import"' + (busy ? " disabled" : "") + '>Thêm cả lớp</button></div></div><p class="t-sub">Các bạn này dùng luôn mã đang có, không phải nhớ mã mới. Cấp được học lấy theo ô chọn ở trên.</p>' : ""));
    out += panel("Học sinh web tự học (" + S.length + ")", '<p style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost small" data-th="reload">Tải lại</button><a class="btn ghost small" href="' + esc(D.url) + '" target="_blank" rel="noopener">Mở Google Sheet</a><a class="btn ghost small" href="' + WEB + '" target="_blank" rel="noopener">Mở web tự học</a></p>' + (S.length ? '<div class="t-scroll"><table class="t-table stack"><thead><tr><th>Họ tên</th><th>Mã</th><th>Cấp được học</th><th>Lượt truy cập</th><th>Lượt làm</th><th></th></tr></thead><tbody>' + S.slice().sort(function (a, b) { return (b.active - a.active) || a.name.localeCompare(b.name, "vi"); }).map(function (s) {
      var td = function (h, x) { return '<td data-th="' + h + '">' + x + "</td>"; };
      return "<tr" + (s.active ? "" : ' class="off"') + ">" + td("Họ tên", "<b>" + esc(s.name) + "</b>" + (s.note ? '<div class="t-sub">' + esc(s.note) + "</div>" : "")) + td("Mã", '<button class="linkb code" data-th="copy" data-v="' + esc(s.code) + '">' + esc(s.code) + "</button>") + td("Cấp được học", lvBoxes(s.lv, 'data-thlv="' + esc(s.code) + '"')) + td("Lượt truy cập", num(s, "truy cập")) + td("Lượt làm", num(s, "làm")) + td("", '<button class="btn ghost small" data-th="lock" data-c="' + esc(s.code) + '">' + (s.active ? "Khóa" : "Mở lại") + "</button>") + "</tr>";
    }).join("") + "</tbody></table></div>" : '<p class="t-empty">Chưa có học sinh nào. Tạo mã ở phần trên.</p>'));
    return out;
  }
  function paint() { if (root && root.isConnected) root.innerHTML = '<div class="t-grid one">' + html() + "</div>"; }
  function copy(t, m) { var no = function () { H.toast("Không sao chép được, hãy bôi đen và copy thủ công."); }; try { navigator.clipboard.writeText(t).then(function () { H.toast(m); }, no); } catch (e) { no(); } }
  function add(list) { if (busy) return; busy = true; var keep = document.getElementById("th-names"), txt = keep ? keep.value : ""; paint(); call("gvThem", { list: list }).then(function (r) { busy = false; if (!r.ok) { msg = why(r); paint(); var n = document.getElementById("th-names"); if (n) n.value = txt; return; } made = r.created; load(); }); }
  function levels() { return [].map.call(root.querySelectorAll(".th-lv:checked"), function (x) { return x.value; }).join(","); }
  function find(c) { return D.students.filter(function (s) { return s.code === c; })[0]; }
  function click(e) {
    var b = e.target.closest("[data-th]"); if (!b || b.tagName === "TD") return; var a = b.dataset.th, s;
    if (a === "reload") { msg = ""; if (!URL_) URL_ = null; D = null; N = null; paint(); load(); }
    if (a === "copy") copy(b.dataset.v, MO ? "Đã sao chép link" : "Đã sao chép mã");
    if (a === "copymade") copy(made.map(function (x) { return x.name + ": " + x.code; }).join("\n") + "\n\nVào học tại: " + WEB, "Đã sao chép danh sách");
    if (a === "copygs") fetch(BASE + "apps-script/TuHoc.gs", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { copy(t, "Đã sao chép mã máy chủ"); }).catch(function () { H.toast("Chưa tải được mã, thử lại sau."); });
    if (a === "add" || a === "import") {
      var lv = levels(); if (!lv) return H.toast("Chọn ít nhất một cấp được học."); var l;
      if (a === "add") { l = document.getElementById("th-names").value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean).map(function (n) { return { name: n, lv: lv }; }); if (!l.length) return H.toast("Nhập ít nhất một họ tên."); }
      else { var c = document.getElementById("th-cls").value; l = old.students.filter(function (x) { return x.active !== false && (x.cls || "") === c && !find(String(x.code).toUpperCase()); }).map(function (x) { return { name: x.name, code: x.code, lv: lv, note: c ? "Lớp " + c : "" }; }); }
      if (l.length > 200) return H.toast("Mỗi lần thêm tối đa 200 bạn."); add(l);
    }
    if (a === "lock") { s = find(b.dataset.c); b.disabled = true; call("gvSua", { student: s.code, active: !s.active }).then(function (r) { if (r.ok) { s.active = !s.active; msg = ""; H.toast(s.active ? "Đã mở lại mã của " + s.name : "Đã khóa mã của " + s.name); } else msg = why(r); paint(); }); }
  }
  function change(e) {
    var c = e.target.dataset.thlv; if (!c) return; var s = find(c), bx = [].filter.call(root.querySelectorAll("[data-thlv]"), function (x) { return x.dataset.thlv === c; }), v = bx.filter(function (x) { return x.checked; }).map(function (x) { return x.value; }).join(",");
    if (!v) { e.target.checked = true; return H.toast("Mỗi bạn cần ít nhất một cấp."); } bx.forEach(function (x) { x.disabled = true; });
    call("gvSua", { student: c, lv: v }).then(function (r) { if (r.ok) { s.lv = v; msg = ""; H.toast("Đã đổi cấp của " + s.name); } else msg = why(r); paint(); });
  }
  window.HD_TUHOC = { mount: function (el, h, data) { if (who !== h.session.code) { who = h.session.code; D = null; N = null; made = null; msg = ""; URL_ = null; } H = h; old = data; root = el; el.onclick = click; el.onchange = change; paint(); if (!D && !N && !H.api.demo) load(); } };
})();
