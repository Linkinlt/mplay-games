/* Tuyệt Chiêu Sân Cỏ – các màn hình (menu, sự nghiệp, chuyển nhượng, trận đấu, luyện tập). ES5. */
(function () {
  "use strict";
  var $ = MP.$;
  var SET = { half: 3, mode: "ctrl", fun: false, gkAsk: true, fx: true };
  try { var sv = JSON.parse(MP.store.get("bongda_set", "null")); if (sv) for (var k in sv) SET[k] = sv[k]; } catch (e) { /* defaults */ }
  function saveSet() { MP.store.set("bongda_set", JSON.stringify(SET)); }
  var W0 = null; // world for friendlies / free training (no career)
  function fw() { if (!W0) W0 = BD.buildWorld(); return W0; }
  function inCareer() { return !!BDC.get(); }
  function Pl(id) { return inCareer() ? BDC.P(id) : fw().players[id]; }
  function Cl(id) { return inCareer() ? BDC.C(id) : fw().clubs[id]; }
  function nm(p) { return SET.fun || (inCareer() && BDC.get().settings.fun) ? BD.funName(p.n) : p.n; }
  function cn(id) { var c = Cl(id); if (!c) return "Tự do"; return (SET.fun || (inCareer() && BDC.get().settings.fun)) && BD.CLUB_FUN[id] ? BD.CLUB_FUN[id] : c.n; }
  function money(v) { return "£" + (Math.round(v * 10) / 10) + "M"; }
  function badge(id, big) {
    var c = Cl(id); if (!c) return "";
    return '<span class="badge' + (big ? " big" : "") + '" style="background:' + c.col[0] + ";color:" + (light(c.col[0]) ? "#111" : "#fff") + ";border-color:" + (c.col[2] || c.col[1]) + '">' + c.s.slice(0, 3) + "</span>";
  }
  function light(c) { c = c.replace("#", ""); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]; var r = parseInt(c.substr(0, 2), 16), g = parseInt(c.substr(2, 2), 16), b = parseInt(c.substr(4, 2), 16); return r * 0.3 + g * 0.59 + b * 0.11 > 150; }
  function stars(v) { var n = Math.max(1, Math.min(5, Math.round((v - 64) / 5))); return "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n); }
  function formIco(f) { return ["↓↓", "↓", "→", "↑", "↑↑"][(f || 0) + 2]; }
  function formCls(f) { return ["f-2", "f-1", "f0", "f1", "f2"][(f || 0) + 2]; }
  function persIco(p) { return (p.pers || []).map(function (k) { return BD.PERS[k] ? BD.PERS[k].i : ""; }).join(""); }
  function face(p, cls) { return '<img class="' + (cls || "face") + '" src="img/' + p.face + '.jpg">'; }
  function pRow(p, extra, act, attrs) {
    return '<div class="btn prow" data-act="' + act + '" ' + (attrs || "") + ">" + face(p) + '<div class="pi"><b>' + MP.esc(nm(p)) + " " + persIco(p) + (p.sp >= 0 ? " ✨" : "") + "</b><small>" + p.pos + " · " + p.age + " tuổi" + (extra ? " · " + extra : "") + "</small></div>" +
      '<span class="fm ' + formCls(p.form) + '">' + formIco(p.form) + '</span><span class="ov">' + p.ovr + "</span></div>";
  }
  function show(id) { MP.show(id); }
  function clubList(lg) {
    var w = inCareer() ? BDC.get().w : fw();
    return Object.keys(w.clubs).filter(function (id) { return w.clubs[id].lg === lg; }).sort(function (a, b) { return cn(a) < cn(b) ? -1 : 1; });
  }
  function teamStr(id) {
    var w = inCareer() ? BDC.get().w : fw(), c = w.clubs[id];
    var xi = BD.bestXI(c.pl.map(function (i) { return w.players[i]; }), "4-3-3").xi.map(function (i) { return w.players[i]; });
    return BD.teamRating(xi);
  }

  // ================================================================ home
  function home() { show("home"); }
  function help() {
    MP.dialog("📖 Cách chơi", "⚽ TRẬN ĐẤU\n" +
      "• Điều khiển: mũi tên để chạy. Bấm OK để mở bảng lệnh (chuyền, sút, lừa bóng, 1-2, tuyệt chiêu).\n" +
      "• Khi bị hậu vệ áp sát sẽ hiện bảng ĐỐI ĐẦU. Lừa bóng thắng xoạc, chuyền thắng xoạc nhưng thua cắt bóng, sút thua chặn…\n" +
      "• Khi phòng ngự: người có vòng vàng là người mình điều khiển. OK khi đứng gần đối thủ để tranh bóng, ở xa thì OK để đổi người.\n" +
      "• Bàn phím: Z chuyền · X sút · C lừa bóng / xoạc · Space mở lệnh. Điện thoại có phím ảo tròn.\n" +
      "• Tự động: máy tự chọn lệnh, mình làm HLV (thay người, đổi lối đá trong menu tạm dừng).\n\n" +
      "✨ Tuyệt chiêu tốn 22% thể lực. Thể lực thấp thì mọi chỉ số giảm. Phong độ (↑↑ → ↓↓) cộng/trừ đến 8%.\n\n" +
      "🏆 SỰ NGHIỆP: chọn đội bất kỳ ở Ngoại hạng hoặc Hạng Nhất. Mùa giải 46 tuần, Cúp FA, play-off hạng 3–8 Hạng Nhất.\n" +
      "Chuyển nhượng mở tuần 0–3 và 22–25. Game tự lưu sau mỗi trận, mỗi vụ chuyển nhượng, mỗi tuần.", [["OK", null]]);
  }
  function settings() {
    MP.dialog("⚙️ Cài đặt", "", [
      ["⏱ Độ dài mỗi hiệp: " + SET.half + " phút", function () { SET.half = SET.half === 2 ? 3 : SET.half === 3 ? 5 : 2; saveSet(); settings(); }],
      ["🎮 Chế độ mặc định: " + (SET.mode === "ctrl" ? "Điều khiển" : "Tự động"), function () { SET.mode = SET.mode === "ctrl" ? "auto" : "ctrl"; saveSet(); settings(); }],
      ["🧤 Tự chọn thủ môn khi bị sút: " + (SET.gkAsk ? "Bật" : "Tắt"), function () { SET.gkAsk = !SET.gkAsk; saveSet(); settings(); }],
      ["✨ Hiệu ứng tuyệt chiêu: " + (SET.fx ? "Bật" : "Tắt"), function () { SET.fx = !SET.fx; saveSet(); settings(); }],
      ["🔤 Tên " + (SET.fun ? "vui (kiểu PES)" : "thật"), function () { SET.fun = !SET.fun; if (inCareer()) BDC.get().settings.fun = SET.fun; saveSet(); settings(); }],
      ["OK", null],
    ]);
  }

  // ================================================================ career slots
  function slots() {
    var h = "";
    for (var i = 0; i < BDC.SLOTS; i++) {
      var inf = BDC.info(i);
      h += '<div class="btn slot" data-act="slot" data-i="' + i + '">' + (inf ? badge(inf.club, true) + "<div><b>" + MP.esc(inf.coach) + " · " + MP.esc(fw().clubs[inf.club] ? fw().clubs[inf.club].n : inf.club) + "</b><small>Mùa " + inf.season + "/" + (inf.season + 1 - 2000) + " · tuần " + inf.week + "</small></div>"
        : '<span class="badge big">＋</span><div><b>Hồ sơ trống</b><small>Bắt đầu sự nghiệp mới</small></div>') + "</div>";
    }
    $("slotList").innerHTML = h;
    show("slots");
  }
  function slotPick(i) {
    var inf = BDC.info(i);
    if (!inf) { newCareer(i); return; }
    MP.dialog("Hồ sơ " + (i + 1), MP.esc(inf.coach) + " · mùa " + inf.season, [
      ["▶ Chơi tiếp", function () { if (BDC.load(i)) { SET.fun = !!BDC.get().settings.fun; hub(); } else MP.toast("Không đọc được hồ sơ"); }],
      ["🗑 Xoá hồ sơ", function () { MP.dialog("Xoá hồ sơ này?", "Không lấy lại được.", [["Xoá", function () { BDC.remove(i); slots(); }], ["Không", null]]); }],
      ["↩ Quay lại", null],
    ]);
  }
  var NEWC = { slot: 0, lg: "PL", club: null, face: 0 };
  function newCareer(i) { NEWC = { slot: i, lg: "PL", club: null, face: 0 }; renderNew(); show("newc"); }
  function renderNew() {
    $("ncTabs").innerHTML = ["PL", "CH"].map(function (lg) { return '<div class="btn' + (NEWC.lg === lg ? " sel" : "") + '" data-act="ncLg" data-lg="' + lg + '">' + BDC.LEAGUES[lg].n + "</div>"; }).join("");
    $("ncClubs").innerHTML = clubList(NEWC.lg).map(function (id) {
      var st = teamStr(id);
      return '<div class="btn club" data-act="ncClub" data-id="' + id + '">' + badge(id, true) + "<b>" + MP.esc(cn(id)) + "</b><small>" + stars(st) + " · " + Math.round(st) + "</small></div>";
    }).join("");
  }
  function ncClub(id) {
    NEWC.club = id;
    var faces = [0, 1, 2, 3, 4, 5].map(function (i) { return '<img src="img/coach_' + i + '.jpg" class="cface' + (i === NEWC.face ? " sel" : "") + '">'; }).join("");
    MP.dialog("Dẫn dắt " + cn(id) + "?", '<div class="cfaces">' + faces + "</div>Tên HLV: <b>" + MP.esc(MP.name || "HLV") + "</b>", [
      ["✅ Bắt đầu", function () { startCareer(); }],
      ["🧑 Đổi gương mặt HLV", function () { NEWC.face = (NEWC.face + 1) % 6; ncClub(id); }],
      ["✏️ Đổi tên HLV", function () { MP.typeBox("Tên HLV", 20, "Nhập tên rồi bấm Gửi", function (n) { n = (n || "").trim(); if (n) { MP.name = n.slice(0, 20); MP.store.set("mp_name", MP.name); } ncClub(id); }); }],
      ["↩ Chọn đội khác", null],
    ], { html: true });
  }
  function startCareer() {
    MP.toast("⏳ Đang tạo dữ liệu giải đấu…", 1500);
    setTimeout(function () { BDC.create({ slot: NEWC.slot, name: MP.name || "HLV", face: NEWC.face, club: NEWC.club, fun: SET.fun }); W0 = null; hub(); }, 50);
  }

  // ================================================================ hub
  function hub() {
    var S = BDC.get(), me = BDC.C(S.user), lg = BDC.LEAGUES[me.lg];
    $("hubTop").innerHTML = badge(S.user, true) + '<div><b>' + MP.esc(cn(S.user)) + "</b><small>" + lg.n + " · Mùa " + S.season + "/" + (S.season + 1 - 2000) + " · Tuần " + S.week + "/46</small></div>" +
      '<div class="money"><small>Tiền chuyển nhượng</small><b>' + money(me.fin.tb) + '</b></div><div class="money"><small>Tài khoản</small><b>' + money(me.fin.bal) + "</b></div>" +
      '<img class="coachimg" src="img/coach_' + S.coach.face + '.jpg">';
    var nx = nextEvent(), T = BDC.table(me.lg), pos = T.map(function (r) { return r.id; }).indexOf(S.user) + 1;
    $("hubNext").innerHTML = nx.html;
    $("hubInfo").innerHTML = "<b>Hạng " + pos + "</b> " + lg.n + " · " + (T[pos - 1] ? T[pos - 1].pts + " điểm" : "") + (BDC.inWindow() ? ' · <span class="hot">Đang mở chuyển nhượng</span>' : "") +
      (S.offers.length ? ' · <span class="hot">' + S.offers.length + " đề nghị mua</span>" : "");
    var tips = BDC.assistant(nx.opp);
    $("hubTips").innerHTML = '<div class="ttl">🧑‍💼 Trợ lý HLV</div>' + (tips.length ? tips.map(function (t) { return "<div>" + MP.esc(t) + "</div>"; }).join("") : "<div>Mọi thứ ổn, đội sẵn sàng!</div>") +
      '<div class="ttl">📰 Tin mới</div>' + S.news.slice(0, 4).map(function (n) { return "<div>" + MP.esc(n.t) + "</div>"; }).join("");
    show("hub");
  }
  function nextEvent() {
    var S = BDC.get();
    if (S.week >= 46) {
      if (S.po && S.po.stage < 3) return { html: '<b>⚽ Play-off Hạng Nhất</b><small>' + ["Vòng loại", "Bán kết", "Chung kết Wembley"][S.po.stage] + "</small>", opp: null };
      return { html: "<b>🏁 Kết thúc mùa giải</b><small>Xem tổng kết và sang mùa mới</small>", opp: null };
    }
    var f = BDC.userFixture(S.week + 1);
    if (!f) return { html: "<b>▶ Tuần " + (S.week + 1) + "</b><small>Tuần nghỉ thi đấu" + (BDC.CUP_WEEKS.indexOf(S.week + 1) >= 0 ? " (đã bị loại khỏi Cúp FA)" : "") + "</small>", opp: null };
    var opp = f.m.h === S.user ? f.m.a : f.m.h;
    return { html: "<b>▶ Tuần " + (S.week + 1) + ": " + (f.comp === "FA" ? "Cúp FA · " + BDC.CUP_NAMES[f.round] : BDC.LEAGUES[f.comp].n) + "</b>" +
      '<div class="vsline">' + badge(f.m.h) + " " + MP.esc(cn(f.m.h)) + " <i>vs</i> " + MP.esc(cn(f.m.a)) + " " + badge(f.m.a) + "</div><small>" + (f.m.h === S.user ? "Sân nhà" : "Sân khách") + " · Đối thủ " + stars(BDC.strength(opp)) + "</small>", opp: opp };
  }
  function cont() {
    var S = BDC.get();
    if (S.week >= 46) {
      if (S.po && S.po.stage < 3) { playoffStep(); return; }
      seasonSummary(); return;
    }
    var mine = BDC.beginWeek();
    if (!mine) { BDC.endWeek(null); MP.toast("Tuần " + S.week + ": các đội khác đã thi đấu", 1500); hub(); return; }
    prematch(mine, function (res) { postMatch(mine, res, function () { hub(); }); BDC.endWeek(res); });
  }
  function playoffStep() {
    var S = BDC.get(), fx = BDC.playoffStage(), mine = null;
    fx.forEach(function (f) { if (f.m.h === S.user || f.m.a === S.user) mine = f; else BDC.simFixture(f); });
    var fin = function () {
      var done = BDC.playoffDone(fx);
      var txt = fx.map(function (f) { return cn(f.m.h) + " " + f.m.r[0] + "–" + f.m.r[1] + (f.m.r[2] ? " (pen " + f.m.r[2][0] + "–" + f.m.r[2][1] + ")" : "") + " " + cn(f.m.a); }).join("\n");
      MP.dialog("⚽ Play-off Hạng Nhất", txt + (done ? "\n\n🎉 " + cn(S.po.winner) + " lên Ngoại hạng!" : ""), [["OK", function () { hub(); }]]);
    };
    if (mine) prematch(mine, function (res) { postMatch(mine, res, fin); BDC.apply(mine, res); });
    else fin();
  }
  function seasonSummary() {
    var S = BDC.get(), rep = BDC.seasonEnd();
    var t = "🏆 Vô địch Ngoại hạng: " + cn(rep.champ) + "\n🥈 Vô địch Hạng Nhất: " + cn(rep.chChamp) +
      "\n⬆ Lên Ngoại hạng: " + rep.up.map(cn).join(", ") + "\n⬇ Xuống Hạng Nhất: " + rep.down.map(cn).join(", ") +
      "\n⬇ Rời Hạng Nhất: " + rep.downCH.map(cn).join(", ") + "\n⬆ Lên Hạng Nhất: " + rep.upL1.map(cn).join(", ") +
      (rep.topScorer && BDC.P(rep.topScorer.id) ? "\n👟 Vua phá lưới: " + nm(BDC.P(rep.topScorer.id)) + " (" + rep.topScorer.g + " bàn)" : "") +
      (rep.best && BDC.P(rep.best) ? "\n⭐ Cầu thủ xuất sắc: " + nm(BDC.P(rep.best)) : "") +
      "\n\nMùa mới " + S.season + "/" + (S.season + 1 - 2000) + " bắt đầu. Cầu thủ thêm 1 tuổi, có cầu thủ trẻ mới lên đội một.";
    MP.dialog("🏁 Tổng kết mùa giải", t, [["▶ Sang mùa mới", function () { hub(); }]]);
  }

  // ================================================================ pre-match / match / post-match
  var PM = null;
  function prematch(fx, onDone) {
    var S = BDC.get();
    PM = { fx: fx, onDone: onDone, mode: SET.mode, half: SET.half };
    var H = BDC.lineupOf(fx.m.h), A = BDC.lineupOf(fx.m.a), opp = fx.m.h === S.user ? fx.m.a : fx.m.h;
    var comp = fx.comp === "FA" ? "Cúp FA · " + BDC.CUP_NAMES[fx.round] : fx.comp === "PO" ? "Play-off Hạng Nhất" : BDC.LEAGUES[fx.comp].n;
    function col(L) { return L.xi.map(function (p) { return '<div class="ln"><span>' + p.pos + "</span>" + MP.esc(nm(p)) + '<i class="' + formCls(p.form) + '">' + formIco(p.form) + "</i><em>" + Math.round(p.cond) + "%</em></div>"; }).join(""); }
    $("pmTitle").innerHTML = comp;
    $("pmTeams").innerHTML = '<div class="pmside">' + badge(fx.m.h, true) + "<b>" + MP.esc(cn(fx.m.h)) + "</b><small>" + stars(BD.teamRating(H.xi)) + " · " + BD.STYLES[H.style].n + " · " + H.form + "</small>" + col(H) + "</div>" +
      '<div class="pmvs">VS</div><div class="pmside">' + badge(fx.m.a, true) + "<b>" + MP.esc(cn(fx.m.a)) + "</b><small>" + stars(BD.teamRating(A.xi)) + " · " + BD.STYLES[A.style].n + " · " + A.form + "</small>" + col(A) + "</div>";
    $("pmTips").innerHTML = BDC.assistant(opp).map(function (t) { return "<div>" + MP.esc(t) + "</div>"; }).join("");
    renderPmBtns();
    show("prematch");
  }
  function renderPmBtns() {
    $("pmMode").textContent = PM.mode === "ctrl" ? "🎮 Điều khiển" : "🤖 Tự động";
    $("pmHalf").textContent = "⏱ " + PM.half + " phút / hiệp";
  }
  function pmPlay() {
    var S = BDC.get(), fx = PM.fx, H = BDC.lineupOf(fx.m.h), A = BDC.lineupOf(fx.m.a);
    var human = fx.m.h === S.user ? 0 : 1;
    runMatch({ home: H, away: A, human: human, mode: PM.mode, half: PM.half, cup: !!fx.cup, homeName: cn(fx.m.h), awayName: cn(fx.m.a), homeShort: Cl(fx.m.h).s, awayShort: Cl(fx.m.a).s }, PM.onDone, "prematch");
  }
  function pmSim() {
    var fx = PM.fx, H = BDC.lineupOf(fx.m.h), A = BDC.lineupOf(fx.m.a);
    var res = BDSIM.play(H, A, { cup: !!fx.cup });
    PM.onDone(res);
  }
  var VP = null, MATCH = null;
  function runMatch(o, onDone, back) {
    MATCH = { back: back };
    show("match");
    setupPad();
    o.names = nm;
    o.askKeeper = SET.gkAsk;
    o.noFx = !SET.fx;
    o.home.human = o.human === 0; o.away.human = o.human === 1;
    o.onEnd = function (res) { MATCH = null; document.body.classList.remove("inmatch"); document.body.classList.remove("ovl"); onDone(res); };
    document.body.classList.add("inmatch");
    setTimeout(function () { BDM.start(o); layoutPad(); }, 30);
    clearInterval(runMatch.iv); var lastAtt = null;
    runMatch.iv = setInterval(function () {
      var m = BDM.state(); if (!m) { clearInterval(runMatch.iv); return; }
      document.body.classList.toggle("ovl", !!m.overlay);
      var att = !m.ball.owner || m.ball.owner.k === m.human;
      if (att !== lastAtt && VP) { lastAtt = att; VP.label("pas", att ? "Chuyền" : "Đổi"); VP.label("dri", att ? "Lừa" : "Chặn"); VP.label("sho", att ? "Sút" : "Xoạc"); }
    }, 250);
  }
  function setupPad() {
    if (VP || !window.VPad) return;
    VP = VPad.create($("pad"), {
      dirs: 8,
      onDir: function (d) { BDM.setKeys({ u: d.u, d: d.d, l: d.l, r: d.r }); },
      buttons: [
        { id: "pas", label: "Chuyền", pos: "l", onDown: function () { BDM.action("pas"); } },
        { id: "sho", label: "Sút", pos: "r", onDown: function () { BDM.action("sho"); } },
        { id: "dri", label: "Lừa", pos: "b", onDown: function () { BDM.action("dri"); } },
        { id: "ok", label: "Lệnh", pos: "t", onDown: function () { BDM.ok(); } },
      ],
      small: [{ id: "menu", label: "⏸", onDown: function () { BDM.pause(); } }],
    });
    window.addEventListener("resize", layoutPad);
  }
  function layoutPad() {
    if (!VP) return;
    var r = $("pad").getBoundingClientRect(), w = r.width, h = r.height;
    var D = Math.max(120, Math.min(h * 0.42, w * 0.22, 220));
    VP.layout({ dpad: [D / 2 + 10, h - D / 2 - 10, D], cluster: [w - D / 2 - 10, h - D / 2 - 10, D], small: { menu: [w - 30, 30, 44] } });
  }
  function postMatch(fx, res, next) {
    var S = BDC.get && BDC.get(), Pf = function (id) { return Pl(id); };
    var sc = function (k) { return res.ev.filter(function (e) { return e.t === "goal" && e.side === k; }).map(function (e) { var p = Pf(e.p); return "⚽ " + (p ? MP.esc(nm(p)) : "") + " " + e.m + "'" + (e.sp >= 0 ? " ✨" : "") + (e.kind === "pen" ? " (pen)" : ""); }).join("<br>"); };
    var h = '<div class="score">' + badge(fx.m.h, true) + "<b>" + res.g[0] + " – " + res.g[1] + "</b>" + badge(fx.m.a, true) + "</div>" +
      (res.pen ? '<div class="pen">Luân lưu ' + res.pen[0] + " – " + res.pen[1] + "</div>" : "") +
      '<div class="scorers"><div>' + sc(0) + "</div><div>" + sc(1) + "</div></div>" +
      '<div class="mstats">Kiểm soát bóng ' + res.poss[0] + "% – " + res.poss[1] + "% · Sút " + res.shots[0] + " – " + res.shots[1] + " · Trúng đích " + res.on[0] + " – " + res.on[1] + "</div>";
    var motm = Pf(res.motm);
    if (motm) h += '<div class="motm">⭐ Cầu thủ hay nhất trận: <b>' + MP.esc(nm(motm)) + "</b></div>";
    var rate = function (id) {
      var c = Cl(id); if (!c) return "";
      return c.pl.map(Pf).filter(function (p) { return p && p._m && p._m.min; }).sort(function (a, b) { return b._m.r - a._m.r; }).map(function (p) {
        var r = p._m.r, col = r >= 7.5 ? "#4cd964" : r >= 6.5 ? "#ffd54a" : "#ff8a65";
        return '<div class="ln"><span>' + p.pos + "</span>" + MP.esc(nm(p)) + (p._m.g ? " " + new Array(p._m.g + 1).join("⚽") : "") + (p._m.a ? " 🅰" : "") + (p._m.rc ? " 🟥" : p._m.yc ? " 🟨" : "") + '<i style="color:' + col + '">' + r.toFixed(1) + "</i></div>";
      }).join("");
    };
    h += '<div class="rates"><div class="pmside">' + rate(fx.m.h) + '</div><div class="pmside">' + rate(fx.m.a) + "</div></div>";
    $("postBody").innerHTML = h;
    POST = next;
    show("post");
  }
  var POST = null;

  // ================================================================ squad
  var SQ = { sel: -1 };
  function squad() {
    var S = BDC.get(), me = BDC.C(S.user);
    if (!me.lineup || !me.lineup.xi) { var b = BD.bestXI(BDC.clubPlayers(S.user), me.form); me.lineup = { xi: b.xi, bench: b.bench }; }
    var slots = BD.FORM[me.form], xi = me.lineup.xi;
    $("sqTop").innerHTML = '<div class="btn small" data-act="sqForm">📐 ' + me.form + '</div><div class="btn small" data-act="sqAuto">🧑‍💼 Trợ lý xếp đội</div><div class="btn small" data-act="tactics">📋 Chiến thuật</div><div class="btn small" data-act="hub">↩ Về</div>';
    $("sqXI").innerHTML = slots.map(function (s, i) {
      var p = BDC.P(xi[i]);
      if (!p) return '<div class="btn prow' + (SQ.sel === i ? " pick" : "") + '" data-act="sqSlot" data-i="' + i + '"><span class="slot">' + s[0] + "</span><b>(trống)</b></div>";
      var fitv = BD.ovrAt(p, s[0]);
      return '<div class="btn prow' + (SQ.sel === i ? " pick" : "") + '" data-act="sqSlot" data-i="' + i + '"><span class="slot">' + s[0] + "</span>" + face(p) + '<div class="pi"><b>' + MP.esc(nm(p)) + " " + persIco(p) + (p.sp >= 0 ? " ✨" : "") + "</b><small>" + p.pos + " · thể lực " + Math.round(p.cond) + "%" + (p.inj ? " · 🚑" : "") + (p.susp ? " · 🟥" : "") + "</small></div>" +
        '<span class="fm ' + formCls(p.form) + '">' + formIco(p.form) + '</span><span class="ov' + (fitv < p.ovr - 4 ? " bad" : "") + '">' + fitv + "</span></div>";
    }).join("");
    var rest = BDC.clubPlayers(S.user).filter(function (p) { return xi.indexOf(p.id) < 0; }).sort(function (a, b) { return b.ovr - a.ovr; });
    $("sqRest").innerHTML = rest.map(function (p) { return pRow(p, (p.inj ? "🚑 " + p.inj + " tuần" : p.susp ? "🟥 treo giò" : "thể lực " + Math.round(p.cond) + "%") + (p.listed ? " · 🏷️" : ""), "sqPick", 'data-id="' + p.id + '"'); }).join("");
    $("sqHint").textContent = SQ.sel >= 0 ? "Chọn người bên phải để đưa vào vị trí " + slots[SQ.sel][0] + ". Bấm lại để xem thông tin." : "Chọn một vị trí bên trái rồi chọn người thay. Số bên phải là điểm hợp vị trí.";
    show("squad");
  }
  function sqSlot(i) {
    if (SQ.sel === i) { var p = BDC.P(BDC.C(BDC.get().user).lineup.xi[i]); SQ.sel = -1; if (p) playerInfo(p.id, true); else squad(); return; }
    SQ.sel = i; squad();
    MP.setFocus(document.querySelector('#sqXI [data-i="' + i + '"]'));
  }
  function sqPick(id) {
    var me = BDC.C(BDC.get().user);
    if (SQ.sel < 0) { playerInfo(id, true); return; }
    var p = BDC.P(id);
    if (p.inj || p.susp) { MP.toast("Cầu thủ đang " + (p.inj ? "chấn thương" : "bị treo giò")); return; }
    me.lineup.xi[SQ.sel] = id;
    me.lineup.bench = BDC.clubPlayers(me.id).filter(function (q) { return me.lineup.xi.indexOf(q.id) < 0 && !q.inj && !q.susp; }).sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 7).map(function (q) { return q.id; });
    var i = SQ.sel; SQ.sel = -1; BDC.save(); squad();
    MP.setFocus(document.querySelector('#sqXI [data-i="' + i + '"]'));
  }
  function sqForm() {
    var me = BDC.C(BDC.get().user), ks = Object.keys(BD.FORM);
    me.form = ks[(ks.indexOf(me.form) + 1) % ks.length];
    var b = BD.bestXI(BDC.clubPlayers(me.id), me.form); me.lineup = { xi: b.xi, bench: b.bench };
    BDC.save(); squad();
  }
  function sqAuto() { var me = BDC.C(BDC.get().user), b = BD.bestXI(BDC.clubPlayers(me.id), me.form); me.lineup = { xi: b.xi, bench: b.bench }; BDC.save(); MP.toast("Trợ lý đã xếp đội hình mạnh nhất"); squad(); }
  function playerInfo(id, mine) {
    var p = Pl(id), S = BDC.get();
    if (!p) return;
    var statKeys = p.pos === "GK" ? ["cat", "pun", "ref", "rea", "com", "jmp", "pas", "str"] : ["spd", "acc", "dri", "pas", "sho", "hea", "tac", "int", "blk", "sta", "str", "com", "vis", "jmp", "rea"];
    var st = statKeys.map(function (k) { var v = p.s[k]; return '<div class="st"><span>' + BD.STN[k] + '</span><em><i style="width:' + v + '%;background:' + (v >= 80 ? "#7dff9a" : v >= 65 ? "#ffd54a" : "#ff8a65") + '"></i></em><b>' + v + "</b></div>"; }).join("");
    var pers = (p.pers || []).map(function (k) { return BD.PERS[k] ? BD.PERS[k].i + " " + BD.PERS[k].n + ": " + BD.PERS[k].d : ""; }).join("<br>");
    var sp = p.sp >= 0 ? "✨ Tuyệt chiêu: <b>" + BD.SPEC[p.sp].n + "</b><br>" : "";
    var pot = p.age <= 23 ? "🔭 Tiềm năng (ước lượng): " + Math.max(p.ovr, p.pot - 3) + "–" + Math.min(99, p.pot + 3) + "<br>" : "";
    var html = '<div class="pinfo">' + face(p, "bigface") + "<div><b>" + p.pos + " · " + p.ovr + " · " + p.age + " tuổi</b><br>" + MP.esc(cn(p.c)) + "<br>Phong độ " + formIco(p.form) + " · Thể lực " + Math.round(p.cond) + "%<br>Giá trị " + money(p.val) + " · Lương " + p.wage + "k£/tuần · HĐ " + Math.max(0, p.con) + " năm<br>" +
      sp + pot + (p.st && p.st.ap ? "Mùa này: " + p.st.ap + " trận · " + p.st.g + " bàn · " + p.st.a + " kiến tạo · điểm TB " + (p.st.r / p.st.ap).toFixed(1) : "") + "</div></div>" +
      (pers ? '<div class="pers">' + pers + "</div>" : "") + '<div class="stats">' + st + "</div>";
    var btns = [];
    if (mine && inCareer()) {
      btns.push(["🖊️ Gia hạn hợp đồng 3 năm (" + BDC.wantWage(p, S.user) + "k£/tuần)", function () { MP.toast(BDC.renew(id, 3), 2500); }]);
      if (BDC.inWindow()) {
        btns.push([p.listed ? "🏷️ Bỏ rao bán" : "🏷️ Rao bán giá " + money(BDC.asking(p)), function () { if (p.listed) BDC.unlist(id); else BDC.listForSale(id); MP.toast(p.listed ? "Đã rao bán, chờ đề nghị trong các tuần tới" : "Đã bỏ rao bán"); }]);
        btns.push(["💸 Bán nhanh " + money(p.val * 0.75), function () { MP.dialog("Bán nhanh " + nm(p) + "?", "Nhận " + money(p.val * 0.75) + " ngay.", [["Bán", function () { MP.toast(BDC.quickSell(id), 2500); squad(); }], ["Không", null]]); }]);
      }
      btns.push(["📄 Thanh lý hợp đồng", function () { MP.dialog("Thanh lý " + nm(p) + "?", "Phải đền một phần lương còn lại.", [["Thanh lý", function () { MP.toast(BDC.release(id), 2500); squad(); }], ["Không", null]]); }]);
    }
    if (!mine && inCareer()) btns.push(["💰 Hỏi mua", function () { buyDialog(id); }]);
    btns.push(["OK", mine && inCareer() ? function () { if (MP.current === "squad") squad(); } : null]);
    MP.dialog(nm(p), html, btns, { html: true });
  }

  // ================================================================ tactics
  function tactics() {
    var me = BDC.C(BDC.get().user), set = me.set;
    var h = '<div class="ttl">Lối đá</div><div class="styles">' + Object.keys(BD.STYLES).map(function (k) {
      var s = BD.STYLES[k]; return '<div class="btn sty' + (me.style === k ? " sel" : "") + '" data-act="tStyle" data-k="' + k + '"><b>' + s.n + "</b><small>" + s.d + "</small></div>";
    }).join("") + "</div>";
    var rows = [["width", "Độ rộng đội hình", ["Hẹp", "Vừa", "Rộng"]], ["tempo", "Tốc độ triển khai", ["Chậm", "Vừa", "Nhanh"]], ["line", "Hàng phòng ngự", ["Lùi sâu", "Vừa", "Dâng cao"]], ["flank", "Hướng tấn công", ["Cánh trái", "Trung lộ", "Cánh phải"]]];
    h += rows.map(function (r) { return '<div class="srow"><span>' + r[1] + "</span>" + r[2].map(function (t, i) { return '<div class="btn small' + (set[r[0]] === i ? " sel" : "") + '" data-act="tSet" data-k="' + r[0] + '" data-v="' + i + '">' + t + "</div>"; }).join("") + "</div>"; }).join("");
    $("tacBody").innerHTML = h;
    show("tactics");
  }

  // ================================================================ transfer market
  var MK = { tab: "buy", pos: "", max: 0 };
  var PRICES = [0, 5, 10, 20, 40, 80];
  function market() {
    var S = BDC.get(), me = BDC.C(S.user);
    $("mkTop").innerHTML = '<div class="money"><small>Tiền chuyển nhượng</small><b>' + money(me.fin.tb) + "</b></div><div class=\"money\"><small>Quỹ lương</small><b>" + BDC.wageBill(S.user) + "/" + me.fin.wb + "k£</b></div>" +
      (BDC.inWindow() ? '<span class="hot">Đang mở chuyển nhượng</span>' : '<span class="cold">Đóng (mở tuần 0–3, 22–25)</span>');
    $("mkTabs").innerHTML = [["buy", "💰 Mua"], ["offers", "📨 Đề nghị (" + S.offers.length + ")"], ["sell", "🏷️ Bán"], ["free", "🆓 Tự do"]].map(function (t) { return '<div class="btn small' + (MK.tab === t[0] ? " sel" : "") + '" data-act="mkTab" data-t="' + t[0] + '">' + t[1] + "</div>"; }).join("") +
      (MK.tab === "buy" ? '<div class="btn small" data-act="mkPos">Vị trí: ' + (MK.pos || "Tất cả") + '</div><div class="btn small" data-act="mkMax">Giá ≤ ' + (MK.max ? "£" + MK.max + "M" : "bất kỳ") + "</div>" : "");
    var h = "";
    if (MK.tab === "buy" || MK.tab === "free") {
      var list = BDC.market({ pos: MK.pos, max: MK.max, free: MK.tab === "free" }).slice(0, 60);
      h = list.map(function (p) { return pRow(p, (p.c === "FREE" ? "tự do · lương " + BDC.wantWage(p, S.user) + "k£" : MP.esc(cn(p.c)) + " · " + money(BDC.asking(p))), "mkP", 'data-id="' + p.id + '"'); }).join("") || "<p>Không có cầu thủ phù hợp.</p>";
    } else if (MK.tab === "sell") {
      h = BDC.clubPlayers(S.user).sort(function (a, b) { return b.val - a.val; }).map(function (p) { return pRow(p, money(p.val) + (p.listed ? " · 🏷️ rao " + money(p.listed) : "") + (p.wantOut ? " · 😠 muốn đi" : ""), "mkMine", 'data-id="' + p.id + '"'); }).join("");
    } else {
      h = S.offers.map(function (o, i) { var p = BDC.P(o.p); return p ? '<div class="btn prow" data-act="mkOffer" data-i="' + i + '">' + face(p) + '<div class="pi"><b>' + MP.esc(cn(o.club)) + " muốn mua " + MP.esc(nm(p)) + "</b><small>Trả " + money(o.fee) + " · giá trị " + money(p.val) + "</small></div></div>" : ""; }).join("") || "<p>Chưa có đề nghị nào. Rao bán cầu thủ ở tab Bán để có đề nghị.</p>";
    }
    $("mkList").innerHTML = h;
    show("market");
  }
  function buyDialog(id) {
    var S = BDC.get(), p = BDC.P(id), ask = p.c === "FREE" ? 0 : BDC.asking(p);
    var txt = MP.esc(nm(p)) + " · " + p.pos + " · " + p.ovr + " · " + p.age + " tuổi<br>" + (p.c === "FREE" ? "Cầu thủ tự do" : MP.esc(cn(p.c)) + " hét giá " + money(ask)) + "<br>Cầu thủ đòi lương " + BDC.wantWage(p, S.user) + "k£/tuần";
    var done = function (r) { MP.toast(r.msg, 3000); if (r.ok) market(); };
    var btns = [];
    if (p.c === "FREE") btns.push(["✍️ Ký hợp đồng", function () { done(BDC.buy(id, 0)); }]);
    else {
      btns.push(["💰 Trả " + money(ask), function () { done(BDC.buy(id, ask)); }]);
      btns.push(["🤏 Trả giá " + money(ask * 0.9), function () { done(BDC.buy(id, Math.round(ask * 9) / 10)); }]);
      btns.push(["🔄 Đổi người + bù tiền", function () { swapDialog(id); }]);
    }
    btns.push(["ℹ️ Xem chỉ số", function () { playerInfo(id, false); }]);
    btns.push(["↩ Thôi", null]);
    MP.dialog("Hỏi mua", txt, btns, { html: true });
  }
  function swapDialog(id) {
    var S = BDC.get(), p = BDC.P(id), ask = BDC.asking(p);
    var mine = BDC.clubPlayers(S.user).sort(function (a, b) { return b.val - a.val; }).slice(0, 12);
    MP.dialog("Đổi ai lấy " + nm(p) + "?", "Giá họ muốn: " + money(ask) + ". Giá trị người mình đưa đi sẽ được trừ vào.", mine.map(function (q) {
      var fee = Math.max(0, Math.round((ask - q.val * 0.9) * 10) / 10);
      return [nm(q) + " (" + q.pos + " " + q.ovr + ") + " + money(fee), function () { var r = BDC.buy(id, fee, q.id); MP.toast(r.msg, 3000); if (r.ok) market(); }];
    }).concat([["↩ Thôi", null]]));
  }

  // ================================================================ tables, fixtures, cup, news, finance, honours
  var TB = { lg: null, view: "table" };
  function tables() {
    var S = BDC.get(); TB.lg = TB.lg || BDC.C(S.user).lg;
    var T = BDC.table(TB.lg), L = BDC.LEAGUES[TB.lg];
    $("tbTabs").innerHTML = ["PL", "CH"].map(function (lg) { return '<div class="btn small' + (TB.lg === lg ? " sel" : "") + '" data-act="tbLg" data-lg="' + lg + '">' + BDC.LEAGUES[lg].n + "</div>"; }).join("") +
      '<div class="btn small' + (TB.view === "sc" ? " sel" : "") + '" data-act="tbSc">👟 Vua phá lưới</div>';
    if (TB.view === "sc") {
      var ids = Object.keys(S.scorers).filter(function (id) { var p = BDC.P(id); return p && BDC.C(p.c) && BDC.C(p.c).lg === TB.lg; }).sort(function (a, b) { return S.scorers[b] - S.scorers[a]; }).slice(0, 20);
      $("tbBody").innerHTML = '<table class="tab"><tr><th>#</th><th>Cầu thủ</th><th>CLB</th><th>Bàn</th></tr>' + ids.map(function (id, i) { var p = BDC.P(id); return "<tr><td>" + (i + 1) + "</td><td>" + MP.esc(nm(p)) + "</td><td>" + badge(p.c) + "</td><td><b>" + S.scorers[id] + "</b></td></tr>"; }).join("") + "</table>";
    } else {
      $("tbBody").innerHTML = '<table class="tab"><tr><th>#</th><th>CLB</th><th>Tr</th><th>T</th><th>H</th><th>B</th><th>HS</th><th>Đ</th><th>5 trận</th></tr>' + T.map(function (r, i) {
        var cls = r.id === S.user ? "me" : "";
        if (TB.lg === "PL" && i >= T.length - L.down) cls += " down";
        if (TB.lg === "CH" && i < L.up) cls += " up"; else if (TB.lg === "CH" && i < L.playoff[1]) cls += " po"; else if (TB.lg === "CH" && i >= T.length - L.down) cls += " down";
        return '<tr class="' + cls + '"><td>' + (i + 1) + "</td><td>" + badge(r.id) + " " + MP.esc(cn(r.id)) + "</td><td>" + r.p + "</td><td>" + r.w + "</td><td>" + r.d + "</td><td>" + r.l + "</td><td>" + (r.gd > 0 ? "+" : "") + r.gd + "</td><td><b>" + r.pts + "</b></td><td>" + r.form.map(function (f) { return '<i class="fr ' + f + '">' + { W: "T", D: "H", L: "B" }[f] + "</i>"; }).join("") + "</td></tr>";
      }).join("") + "</table>";
    }
    show("tables");
  }
  function fixtures() {
    var S = BDC.get(), rows = [];
    for (var w = 1; w <= 46; w++) {
      var f = BDC.userFixture(w);
      if (!f) continue;
      var r = f.m.r, opp = f.m.h === S.user ? f.m.a : f.m.h, hm = f.m.h === S.user;
      var res = r ? (hm ? r[0] + "–" + r[1] : r[1] + "–" + r[0]) : "";
      var wl = r ? ((hm ? r[0] - r[1] : r[1] - r[0]) > 0 ? "W" : (hm ? r[0] - r[1] : r[1] - r[0]) < 0 ? "L" : (r[2] ? ((hm ? r[2][0] - r[2][1] : r[2][1] - r[2][0]) > 0 ? "W" : "L") : "D")) : "";
      rows.push("<tr" + (w === S.week + 1 ? ' class="me"' : "") + "><td>" + w + "</td><td>" + (f.comp === "FA" ? "🏆 " + BDC.CUP_NAMES[f.round] : BDC.LEAGUES[f.comp].n) + "</td><td>" + (hm ? "🏠" : "✈️") + " " + badge(opp) + " " + MP.esc(cn(opp)) + "</td><td>" + (r ? '<i class="fr ' + wl + '">' + res + "</i>" : "") + "</td></tr>");
    }
    $("fxBody").innerHTML = '<table class="tab"><tr><th>Tuần</th><th>Giải</th><th>Đối thủ</th><th>KQ</th></tr>' + rows.join("") + "</table>";
    show("fixtures");
    var me = document.querySelector("#fxBody tr.me"); if (me) me.scrollIntoView({ block: "center" });
  }
  function cup() {
    var S = BDC.get(), c = S.cup;
    var h = "<p>" + (c.winner ? "🏆 Nhà vô địch: <b>" + MP.esc(cn(c.winner)) + "</b>" : "Vòng hiện tại: <b>" + (BDC.CUP_NAMES[c.round] || "") + "</b> (tuần " + (BDC.CUP_WEEKS[c.round] || "-") + ")") + "</p>";
    h += c.ties.map(function (t) { return '<div class="tie' + (t.h === S.user || t.a === S.user ? " me" : "") + '">' + badge(t.h) + " " + MP.esc(cn(t.h)) + " <b>" + (t.r ? t.r[0] + " – " + t.r[1] + (t.r[2] ? " (pen " + t.r[2][0] + "–" + t.r[2][1] + ")" : "") : "vs") + "</b> " + MP.esc(cn(t.a)) + " " + badge(t.a) + "</div>"; }).join("");
    $("cupBody").innerHTML = h;
    show("cup");
  }
  function newsScreen() { var S = BDC.get(); $("newsBody").innerHTML = S.news.map(function (n) { return '<div class="nw"><small>Mùa ' + n.s + " · tuần " + n.w + "</small>" + MP.esc(n.t) + "</div>"; }).join(""); show("news"); }
  function finance() {
    var S = BDC.get(), me = BDC.C(S.user), wb = BDC.wageBill(S.user), lg = BDC.LEAGUES[me.lg];
    $("finBody").innerHTML = '<div class="fin"><div><small>Tiền chuyển nhượng</small><b>' + money(me.fin.tb) + '</b></div><div><small>Tài khoản CLB</small><b>' + money(me.fin.bal) + '</b></div><div><small>Lương đang trả / quỹ lương</small><b>' + wb + " / " + me.fin.wb + " k£/tuần</b></div></div>" +
      "<p>Thu mỗi tuần: tiền bản quyền truyền hình " + money(lg.tv) + " + vé trận sân nhà " + money(lg.gate) + ". Chi mỗi tuần: lương " + money(wb / 1000) + ".<br>Cuối mùa có tiền thưởng theo thứ hạng, Cúp FA có thưởng mỗi vòng. Bán cầu thủ: 85% tiền vào quỹ chuyển nhượng.</p>";
    show("finance");
  }
  function finMove(d) { var e = BDC.moveWageBudget(d); if (e) MP.toast(e, 2500); finance(); }
  function honours() {
    var S = BDC.get();
    var h = "<p>HLV <b>" + MP.esc(S.coach.n) + "</b> · " + S.hist.length + " mùa đã hoàn thành</p>";
    h += S.trophies.length ? S.trophies.map(function (t) { return '<div class="tro"><img src="img/cup_' + (t.t === "Cúp FA" ? 1 : 0) + '.png"> ' + t.t + " " + t.s + "/" + (t.s + 1 - 2000) + "</div>"; }).join("") : "<p>Chưa có danh hiệu nào. Cố lên!</p>";
    h += S.hist.map(function (x) { return "<div>Mùa " + x.s + ": " + MP.esc(cn(x.club)) + " · " + BDC.LEAGUES[x.lg].n + " hạng " + x.pos + (x.cup ? " · 🏆 Cúp FA" : "") + "</div>"; }).join("");
    h += (S.seasonLog || []).map(function (x) { return "<div><small>" + x.s + ": vô địch NHA " + MP.esc(cn(x.champ)) + " · Cúp FA " + (x.cup ? MP.esc(cn(x.cup)) : "-") + "</small></div>"; }).join("");
    $("honBody").innerHTML = h;
    show("honours");
  }

  // ================================================================ training
  var TR = { pid: null, drill: "fk", free: false };
  function training() {
    var list;
    if (inCareer()) {
      list = BDC.clubPlayers(BDC.get().user).sort(function (a, b) { return b.ovr - a.ovr; });
      $("trInfo").textContent = BDC.canTrain() ? "Mỗi tuần được tập 1 buổi. Chọn cầu thủ và bài tập." : "Tuần này đã tập rồi. Đá trận tiếp theo rồi quay lại nhé.";
    } else {
      var w = fw(); list = w.clubs.ARS.pl.concat(w.clubs.LIV.pl).map(function (i) { return w.players[i]; }).slice(0, 20);
      $("trInfo").textContent = "Luyện tập tự do: tập để nhận xu Mplay. Vào Sự nghiệp để tăng chỉ số cho đội mình.";
    }
    $("trDrills").innerHTML = Object.keys(BDT.DRILLS).map(function (k) { return '<div class="btn small' + (TR.drill === k ? " sel" : "") + '" data-act="trDrill" data-k="' + k + '">' + BDT.DRILLS[k].n + "</div>"; }).join("");
    $("trList").innerHTML = list.map(function (p) { return pRow(p, "", "trP", 'data-id="' + p.id + '"'); }).join("");
    show("train");
  }
  function trStart(id) {
    if (inCareer() && !BDC.canTrain()) { MP.toast("Tuần này đã tập rồi"); return; }
    var p = Pl(id);
    show("arena");
    BDT.start(TR.drill, p, function (hits, of) {
      var msg;
      if (inCareer()) msg = BDC.trainReward(id, TR.drill, hits);
      else { var xu = hits * 20; MP.coins.add(xu, "Luyện tập"); msg = "Nhận " + xu + " xu."; }
      MP.dialog("Kết quả: " + hits + "/" + of, msg, [["OK", function () { training(); }]]);
    });
  }

  // ================================================================ friendly
  var FR = { h: "ARS", a: "LIV", hum: 0 };
  function friendly() {
    var all = clubList("PL").concat(clubList("CH"));
    function card(k) {
      var id = FR[k];
      return '<div class="frs">' + badge(id, true) + "<b>" + MP.esc(cn(id)) + "</b><small>" + stars(teamStr(id)) + "</small>" +
        '<div class="row"><div class="btn small" data-act="frPrev" data-k="' + k + '">◀</div><div class="btn small" data-act="frNext" data-k="' + k + '">▶</div></div></div>';
    }
    $("frBody").innerHTML = card("h") + '<div class="pmvs">VS</div>' + card("a");
    $("frHum").textContent = "🎮 Mình cầm: " + (FR.hum === 0 ? "đội nhà" : FR.hum === 1 ? "đội khách" : "không (xem máy đá)");
    $("frMode").textContent = SET.mode === "ctrl" ? "🎮 Điều khiển" : "🤖 Tự động";
    $("frHalf").textContent = "⏱ " + SET.half + " phút / hiệp";
    FR.all = all;
    show("friendly");
  }
  function frStep(k, d) { var all = FR.all, i = all.indexOf(FR[k]); FR[k] = all[(i + d + all.length) % all.length]; if (FR.h === FR.a) FR[k] = all[(i + 2 * d + all.length) % all.length]; friendly(); MP.setFocus(document.querySelector('[data-act="' + (d > 0 ? "frNext" : "frPrev") + '"][data-k="' + k + '"]')); }
  function frPlay() {
    var w = fw();
    [FR.h, FR.a].forEach(function (id) { w.clubs[id].pl.forEach(function (pid) { w.players[pid].cond = 100; }); });
    function side(id) {
      var list = w.clubs[id].pl.map(function (i) { return w.players[i]; }), b = BD.bestXI(list, "4-3-3");
      return { club: id, xi: b.xi.map(function (i) { return w.players[i]; }), bench: b.bench.map(function (i) { return w.players[i]; }), style: "bal", form: "4-3-3", set: { width: 1, tempo: 1, line: 1, flank: 1 }, colors: w.clubs[id].col };
    }
    var H = side(FR.h), A = side(FR.a);
    runMatch({ home: H, away: A, human: FR.hum, mode: FR.hum < 0 ? "auto" : SET.mode, half: SET.half, cup: false, homeName: cn(FR.h), awayName: cn(FR.a), homeShort: w.clubs[FR.h].s, awayShort: w.clubs[FR.a].s },
      function (res) { postMatch({ m: { h: FR.h, a: FR.a } }, res, function () { friendly(); }); }, "friendly");
  }

  // ================================================================ keys during match / training
  var HELD = {};
  function keyState(e, down) {
    var k = e.key, c = e.keyCode;
    var dir = { ArrowUp: "u", ArrowDown: "d", ArrowLeft: "l", ArrowRight: "r", w: "u", s: "d", a: "l", d: "r", W: "u", S: "d", A: "l", D: "r" }[k] || { 38: "u", 40: "d", 37: "l", 39: "r" }[c];
    var ok = k === "Enter" || c === 13 || c === 23 || k === " ";
    if (MP.current === "arena" && BDT.active()) {
      if (down && (dir || ok)) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) BDT.key(ok ? "ok" : dir); }
      return;
    }
    if (MP.current !== "match" || !BDM.active()) { HELD = {}; return; }
    if (!down) { if (dir) { HELD[dir] = false; BDM.setKeys({ u: HELD.u, d: HELD.d, l: HELD.l, r: HELD.r }); } return; }
    if (BDM.overlay() || MP.dialogOpen()) { if (HELD.u || HELD.d || HELD.l || HELD.r) { HELD = {}; BDM.setKeys({}); } return; }
    if (dir) { e.preventDefault(); e.stopPropagation(); HELD[dir] = true; BDM.setKeys({ u: HELD.u, d: HELD.d, l: HELD.l, r: HELD.r }); return; }
    if (ok && !e.repeat) { e.preventDefault(); e.stopPropagation(); BDM.ok(); return; }
    var a = { z: "pas", j: "pas", x: "sho", k: "sho", c: "dri", l: "dri" }[(k || "").toLowerCase()];
    if (a) { e.preventDefault(); e.stopPropagation(); BDM.action(a); }
  }
  window.addEventListener("keydown", function (e) { keyState(e, true); }, true);
  window.addEventListener("keyup", function (e) { keyState(e, false); }, true);

  MP.onBack = function () {
    var cur = MP.current;
    if (cur === "match") { if (BDM.overlay()) { if (BDM.overlay().pause) BDM.closeOverlay(); return true; } BDM.pause(); return true; }
    if (cur === "arena") { BDT.stop(); training(); return true; }
    if (cur === "home") return false;
    if (["slots", "friendly", "train"].indexOf(cur) >= 0 && !(cur === "train" && inCareer())) { home(); return true; }
    if (cur === "newc") { slots(); return true; }
    if (cur === "hub") { MP.dialog("Thoát sự nghiệp?", "Game đã tự lưu.", [["☰ Về menu chính", function () { home(); }], ["Ở lại", null]]); return true; }
    if (cur === "prematch") { MP.toast("Hãy đá hoặc mô phỏng trận này"); return true; }
    if (cur === "post") { if (POST) { var f = POST; POST = null; f(); } return true; }
    if (inCareer()) { hub(); return true; }
    home(); return true;
  };
  MP.onShow = function (id) { if (id === "match") setTimeout(function () { BDM.resize(); layoutPad(); }, 50); };

  MP.init({
    game: "bongda",
    actions: {
      home: home, help: help, settings: settings, sound: function () { MP.soundDialog(); },
      career: slots, slot: function (el) { slotPick(+el.getAttribute("data-i")); },
      ncLg: function (el) { NEWC.lg = el.getAttribute("data-lg"); renderNew(); MP.setFocus(document.querySelector('#ncTabs [data-lg="' + NEWC.lg + '"]')); },
      ncClub: function (el) { ncClub(el.getAttribute("data-id")); },
      hub: hub, cont: cont, squad: function () { SQ.sel = -1; squad(); }, tactics: tactics, market: market, tables: function () { TB.view = "table"; tables(); }, fixtures: fixtures, cup: cup, news: newsScreen, finance: finance, honours: honours,
      saveQuit: function () { BDC.save(); MP.toast("✅ Đã lưu"); home(); },
      pmMode: function () { PM.mode = PM.mode === "ctrl" ? "auto" : "ctrl"; renderPmBtns(); }, pmHalf: function () { PM.half = PM.half === 2 ? 3 : PM.half === 3 ? 5 : 2; renderPmBtns(); },
      pmPlay: pmPlay, pmSim: pmSim, pmSquad: function () { SQ.sel = -1; squad(); MP.toast("Xếp xong bấm Về rồi vào lại trận nhé", 2500); PM_RETURN = true; },
      postNext: function () { if (POST) { var f = POST; POST = null; f(); } },
      mPick: function (el) { BDM.pick(+el.getAttribute("data-i")); },
      sqSlot: function (el) { sqSlot(+el.getAttribute("data-i")); }, sqPick: function (el) { sqPick(el.getAttribute("data-id")); }, sqForm: sqForm, sqAuto: sqAuto,
      tStyle: function (el) { BDC.C(BDC.get().user).style = el.getAttribute("data-k"); BDC.save(); tactics(); MP.setFocus(document.querySelector('[data-act="tStyle"][data-k="' + el.getAttribute("data-k") + '"]')); },
      tSet: function (el) { var k = el.getAttribute("data-k"), v = +el.getAttribute("data-v"); BDC.C(BDC.get().user).set[k] = v; BDC.save(); tactics(); MP.setFocus(document.querySelector('[data-act="tSet"][data-k="' + k + '"][data-v="' + v + '"]')); },
      mkTab: function (el) { MK.tab = el.getAttribute("data-t"); market(); MP.setFocus(document.querySelector('[data-act="mkTab"][data-t="' + MK.tab + '"]')); },
      mkPos: function () { var ps = [""].concat(BD.POS); MK.pos = ps[(ps.indexOf(MK.pos) + 1) % ps.length]; market(); MP.setFocus(document.querySelector('[data-act="mkPos"]')); },
      mkMax: function () { MK.max = PRICES[(PRICES.indexOf(MK.max) + 1) % PRICES.length]; market(); MP.setFocus(document.querySelector('[data-act="mkMax"]')); },
      mkP: function (el) { buyDialog(el.getAttribute("data-id")); }, mkMine: function (el) { playerInfo(el.getAttribute("data-id"), true); },
      mkOffer: function (el) { var i = +el.getAttribute("data-i"), o = BDC.get().offers[i], p = BDC.P(o.p); MP.dialog("Đề nghị từ " + cn(o.club), "Mua " + nm(p) + " giá " + money(o.fee) + " (giá trị " + money(p.val) + ")", [["✅ Đồng ý bán", function () { MP.toast(BDC.answerOffer(i, true), 2500); market(); }], ["❌ Từ chối", function () { BDC.answerOffer(i, false); market(); }], ["↩ Để sau", null]]); },
      tbLg: function (el) { TB.lg = el.getAttribute("data-lg"); TB.view = "table"; tables(); }, tbSc: function () { TB.view = TB.view === "sc" ? "table" : "sc"; tables(); },
      finMove: function (el) { finMove(+el.getAttribute("data-v")); },
      train: training, trDrill: function (el) { TR.drill = el.getAttribute("data-k"); training(); MP.setFocus(document.querySelector('[data-act="trDrill"][data-k="' + TR.drill + '"]')); }, trP: function (el) { trStart(el.getAttribute("data-id")); },
      trKey: function (el) { BDT.key(el.getAttribute("data-k")); },
      trBack: function () { if (inCareer()) hub(); else home(); }, arBack: function () { BDT.stop(); training(); },
      friendly: friendly, frPrev: function (el) { frStep(el.getAttribute("data-k"), -1); }, frNext: function (el) { frStep(el.getAttribute("data-k"), 1); },
      frHum: function () { FR.hum = FR.hum === 0 ? 1 : FR.hum === 1 ? -1 : 0; friendly(); MP.setFocus(document.querySelector('[data-act="frHum"]')); },
      frMode: function () { SET.mode = SET.mode === "ctrl" ? "auto" : "ctrl"; saveSet(); friendly(); MP.setFocus(document.querySelector('[data-act="frMode"]')); },
      frHalf: function () { SET.half = SET.half === 2 ? 3 : SET.half === 3 ? 5 : 2; saveSet(); friendly(); MP.setFocus(document.querySelector('[data-act="frHalf"]')); },
      frPlay: frPlay,
    },
  });
  var PM_RETURN = false;
  var origHub = hub;
  hub = function () { if (PM_RETURN && PM && MP.current === "squad") { PM_RETURN = false; prematch(PM.fx, PM.onDone); return; } origHub(); };
  if (MP.param("test")) window.BDUI = { hub: function () { hub(); }, slots: slots, friendly: friendly, frPlay: frPlay, FR: FR, SET: SET, training: training };
})();
