/* Tuyệt Chiêu Sân Cỏ – dữ liệu gốc và luật tính toán dùng chung.
 * Cùng một bộ luật cho trận đá trực tiếp (điều khiển / tự động) và trận mô phỏng. ES5. */
var BD = (function () {
  "use strict";
  // ------------------------------------------------------------ random with seed (player data stays the same on every device)
  function rng(seed) {
    var s = seed >>> 0 || 1;
    return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
  }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul ? Math.imul(h, 16777619) : (h * 16777619) | 0; } return h >>> 0; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ------------------------------------------------------------ positions and stats
  var POS = ["GK", "CB", "LB", "RB", "DM", "CM", "AM", "LW", "RW", "ST"];
  var POSN = { GK: "Thủ môn", CB: "Trung vệ", LB: "Hậu vệ trái", RB: "Hậu vệ phải", DM: "Tiền vệ trụ", CM: "Tiền vệ", AM: "Tiền vệ công", LW: "Tiền đạo cánh trái", RW: "Tiền đạo cánh phải", ST: "Tiền đạo" };
  // stat keys
  var ST = ["spd", "acc", "dri", "pas", "sho", "hea", "tac", "int", "blk", "sta", "str", "com", "vis", "jmp", "rea", "cat", "pun", "ref"];
  var STN = { spd: "Tốc độ", acc: "Tăng tốc", dri: "Lừa bóng", pas: "Chuyền", sho: "Sút", hea: "Đánh đầu", tac: "Xoạc", int: "Cắt bóng", blk: "Chặn", sta: "Thể lực",
    str: "Sức mạnh", com: "Bình tĩnh", vis: "Tầm nhìn", jmp: "Nhảy", rea: "Phản ứng", cat: "Bắt bóng", pun: "Đấm bóng", ref: "Phản xạ" };
  // how far each stat sits from the player's overall, per position
  var OFF = {
    GK: { spd: -30, acc: -30, dri: -40, pas: -25, sho: -50, hea: -40, tac: -45, int: -35, blk: -30, sta: -15, str: -10, com: 0, vis: -20, jmp: -5, rea: 2, cat: 2, pun: 0, ref: 3 },
    CB: { spd: -8, acc: -10, dri: -18, pas: -10, sho: -25, hea: 3, tac: 3, int: 3, blk: 4, sta: -4, str: 4, com: -2, vis: -15, jmp: 3, rea: -2 },
    LB: { spd: 3, acc: 2, dri: -6, pas: -4, sho: -18, hea: -10, tac: 0, int: 0, blk: -4, sta: 4, str: -6, com: -6, vis: -8, jmp: -8, rea: -2 },
    RB: { spd: 3, acc: 2, dri: -6, pas: -4, sho: -18, hea: -10, tac: 0, int: 0, blk: -4, sta: 4, str: -6, com: -6, vis: -8, jmp: -8, rea: -2 },
    DM: { spd: -6, acc: -6, dri: -6, pas: 0, sho: -12, hea: -6, tac: 2, int: 3, blk: 0, sta: 4, str: 2, com: 0, vis: -2, jmp: -6, rea: 0 },
    CM: { spd: -4, acc: -3, dri: -2, pas: 3, sho: -6, hea: -10, tac: -6, int: -4, blk: -8, sta: 4, str: -4, com: 0, vis: 2, jmp: -10, rea: 0 },
    AM: { spd: -2, acc: 0, dri: 3, pas: 3, sho: -1, hea: -14, tac: -22, int: -16, blk: -22, sta: -4, str: -10, com: 2, vis: 4, jmp: -14, rea: 0 },
    LW: { spd: 4, acc: 4, dri: 3, pas: -3, sho: -3, hea: -14, tac: -25, int: -20, blk: -25, sta: -2, str: -10, com: 0, vis: -4, jmp: -12, rea: 0 },
    RW: { spd: 4, acc: 4, dri: 3, pas: -3, sho: -3, hea: -14, tac: -25, int: -20, blk: -25, sta: -2, str: -10, com: 0, vis: -4, jmp: -12, rea: 0 },
    ST: { spd: 1, acc: 1, dri: -2, pas: -8, sho: 4, hea: 0, tac: -30, int: -25, blk: -28, sta: -4, str: 0, com: 2, vis: -8, jmp: 0, rea: 1 },
  };
  // overall at a position = weighted stats (so a striker is not 85 at centre back)
  var POSW = {
    GK: { cat: 3, ref: 3, pun: 2, rea: 1, com: 1, jmp: 1 },
    CB: { tac: 3, int: 3, blk: 2, str: 2, hea: 2, jmp: 1, spd: 1 },
    LB: { spd: 2, tac: 2, int: 2, sta: 2, pas: 1, dri: 1 },
    RB: { spd: 2, tac: 2, int: 2, sta: 2, pas: 1, dri: 1 },
    DM: { tac: 2, int: 3, pas: 2, sta: 2, str: 1, vis: 1 },
    CM: { pas: 3, vis: 2, sta: 2, dri: 1, rea: 1, tac: 1 },
    AM: { pas: 2, vis: 2, dri: 3, sho: 2, com: 1 },
    LW: { spd: 3, dri: 3, acc: 2, sho: 1, pas: 1 },
    RW: { spd: 3, dri: 3, acc: 2, sho: 1, pas: 1 },
    ST: { sho: 3, spd: 2, hea: 1, dri: 1, com: 2, str: 1 },
  };
  function ovrAt(p, pos) {
    var w = POSW[pos], t = 0, n = 0;
    for (var k in w) { t += (p.s[k] || 30) * w[k]; n += w[k]; }
    return Math.round(t / n);
  }
  // ------------------------------------------------------------ personalities
  var PERS = {
    lead: { n: "Thủ lĩnh", i: "🎖️", d: "Đồng đội đá hay hơn một chút khi có anh trên sân." },
    star: { n: "Ngôi sao", i: "⭐", d: "Hay tạo đột biến ở trận lớn, tuyệt chiêu mạnh hơn." },
    pro: { n: "Chuyên nghiệp", i: "💼", d: "Ít bị tụt phong độ." },
    hot: { n: "Nóng tính", i: "🔥", d: "Dễ nhận thẻ khi xoạc." },
    disc: { n: "Kỷ luật", i: "📏", d: "Ít phạm lỗi." },
    young: { n: "Tiềm năng trẻ", i: "🌱", d: "Phát triển rất nhanh." },
    iron: { n: "Thể lực tốt", i: "💪", d: "Hồi phục nhanh, ít mệt." },
  };
  // ------------------------------------------------------------ special moves (pictures: sp_0..11 shots, act_0..5 actions)
  var SPEC = [
    { id: 0, n: "Phượng Hoàng Lửa", k: "shot", img: "sp_0", fx: 2, b: 20 },
    { id: 1, n: "Sấm Sét Xanh", k: "shot", img: "sp_1", fx: 1, b: 18 },
    { id: 2, n: "Lốc Xoáy", k: "shot", img: "sp_2", fx: 4, b: 18 },
    { id: 3, n: "Cầu Vồng", k: "shot", img: "sp_3", fx: 2, b: 16, far: 1 },
    { id: 4, n: "Bóng Ma Tam Ảnh", k: "shot", img: "sp_4", fx: 3, b: 20 },
    { id: 5, n: "Đại Bác", k: "shot", img: "sp_5", fx: 5, b: 19, far: 1 },
    { id: 6, n: "Băng Giá", k: "shot", img: "sp_6", fx: 1, b: 17 },
    { id: 7, n: "Thủy Long", k: "shot", img: "sp_7", fx: 1, b: 21 },
    { id: 8, n: "Ngả Bàn Đèn Vàng", k: "shot", img: "sp_8", fx: 2, b: 19 },
    { id: 9, n: "Mặt Trời", k: "shot", img: "sp_9", fx: 2, b: 22 },
    { id: 10, n: "Song Kiếm Hợp Bích", k: "shot", img: "sp_10", fx: 0, b: 24, duo: 1 },
    { id: 11, n: "Xé Cỏ", k: "shot", img: "sp_11", fx: 5, b: 17 },
    { id: 12, n: "Vũ Điệu Qua Người", k: "dri", img: "act_0", fx: 4, b: 20 },
    { id: 13, n: "Xoạc Bão Táp", k: "tac", img: "act_1", fx: 0, b: 20 },
    { id: 14, n: "Đầu Sắt", k: "hea", img: "act_2", fx: 5, b: 20 },
    { id: 15, n: "Bay Người Cứu Thua", k: "gk", img: "act_3", fx: 1, b: 20 },
    { id: 16, n: "Nắm Đấm Thép", k: "gk", img: "act_4", fx: 5, b: 18 },
    { id: 17, n: "Bức Tường Thép", k: "blk", img: "act_5", fx: 5, b: 20 },
  ];
  // ------------------------------------------------------------ made-up names for generated players
  var FN = ["Jack", "Harry", "Oliver", "George", "Charlie", "Jacob", "Alfie", "Freddie", "Leo", "Archie", "Theo", "Oscar", "Lewis", "Callum", "Ryan", "Kieran", "Josh", "Sam", "Tom", "Ben",
    "Luke", "Adam", "Dan", "Max", "Liam", "Nathan", "Owen", "Rhys", "Jordan", "Tyler", "Kai", "Marcus", "Andre", "Ibrahim", "Moussa", "Yusuf", "Mateo", "Lucas", "Joao", "Kofi", "Sean", "Connor", "Finn", "Ellis", "Reece", "Jamal", "Elijah", "Isaac", "Aaron", "Dylan"];
  var LN = ["Smith", "Walker", "Hughes", "Turner", "Parker", "Cooper", "Ward", "Bennett", "Hall", "Wood", "Clarke", "Foster", "Mason", "Price", "Bell", "Dawson", "Fletcher", "Barker", "Holmes", "Rowe",
    "Palmer", "Lloyd", "Marsh", "Harding", "Doyle", "Quinn", "Brennan", "Okafor", "Mensah", "Diallo", "Silva", "Costa", "Moreno", "Keller", "Jansen", "Novak", "Kowalski", "Petrov", "Sato", "Kim",
    "Evans", "Morgan", "Reid", "Grant", "Burke", "Nolan", "Shaw", "Hayes", "Lynch", "Walsh", "Fraser", "Stone", "Knight", "Cole", "Bishop", "Dunn", "Hale", "Pearce", "Rhodes", "Sutton"];

  // PES-style joke names for clubs and players (setting "tên vui")
  var CLUB_FUN = { ARS: "North London Red", CHE: "West London Blue", LIV: "Merseyside Red", MCI: "Man Blue", MUN: "Man Red", TOT: "North London White", NEW: "Tyneside Stripes",
    AVL: "Birmingham Claret", EVE: "Merseyside Blue", NFO: "Trent Reds", WHU: "East London Claret", CRY: "South London Eagles", FUL: "Thames Whites", BHA: "Sussex Seagulls",
    BOU: "South Coast Cherries", BRE: "West London Bees", LEE: "Yorkshire Whites", SUN: "Wearside Stripes", COV: "Sky Blues", HUL: "Humber Tigers", IPS: "Suffolk Blues" };
  function funName(n) {
    var parts = n.split(" "), last = parts[parts.length - 1], sw = { a: "o", e: "i", i: "e", o: "u", u: "a" }, done = false, out = "";
    for (var i = last.length - 1; i >= 0; i--) { var ch = last.charAt(i); if (!done && sw[ch] && i > 0) { out = sw[ch] + out; done = true; } else out = ch + out; }
    parts[parts.length - 1] = out;
    return parts.join(" ");
  }

  // ------------------------------------------------------------ build players
  function makeStats(pos, ovr, r) {
    var s = {}, off = OFF[pos];
    ST.forEach(function (k) {
      var o = off[k] !== undefined ? off[k] : -40;
      s[k] = clamp(Math.round(ovr + o + (r() * 10 - 5)), 20, 99);
    });
    return s;
  }
  function value(p) {
    var age = p.age, af = age <= 21 ? 1.3 : age <= 26 ? 1.12 : age <= 29 ? 1 : age <= 31 ? 0.72 : age <= 33 ? 0.45 : 0.25;
    var v = 0.6 * Math.exp((p.ovr - 60) * 0.174) * af * (1 + 0.05 * (p.form || 0));
    if (age <= 21 && p.pot > p.ovr) v *= 1 + (p.pot - p.ovr) * 0.03;
    return Math.max(0.1, Math.round(v * 10) / 10);
  }
  function wage(ovr) { return Math.max(2, Math.round(4 * Math.exp((ovr - 60) * 0.155))); } // nghìn £ / tuần
  function newPlayer(o) {
    // o: {id, n, c, pos, ovr, age, num, seed}
    var r = rng(o.seed || hash(o.n + o.c));
    var p = { id: o.id, n: o.n, c: o.c, pos: o.pos, age: o.age, num: o.num, s: makeStats(o.pos, o.ovr, r) };
    p.ovr = ovrAt(p, p.pos);
    p.pot = clamp(p.ovr + (p.age <= 21 ? Math.round(4 + r() * 16) : p.age <= 24 ? Math.round(r() * 8) : 0), p.ovr, 95);
    p.pers = [];
    var x = r();
    if (p.age <= 21 && p.pot - p.ovr >= 12) p.pers.push("young");
    if (p.ovr >= 86) p.pers.push("star");
    if (x < 0.1) p.pers.push("hot"); else if (x < 0.22) p.pers.push("pro"); else if (x < 0.32) p.pers.push("disc"); else if (x < 0.4) p.pers.push("iron");
    p.form = 0; p.cond = 100; p.sp = -1; p.inj = 0; p.susp = 0; p.yc = 0;
    p.face = p.pos === "GK" ? "gk_" + (hash(p.n) % 6) : "face_" + (hash(p.n) % 30);
    p.val = value(p); p.wage = wage(p.ovr); p.con = 1 + Math.floor(r() * 4);
    p.st = { ap: 0, g: 0, a: 0, r: 0, min: 0 }; // season stats
    return p;
  }
  // give 3–4 best attackers / defenders of a club a special move
  function giveSpecials(list, r) {
    var atk = list.filter(function (p) { return ["ST", "LW", "RW", "AM", "CM"].indexOf(p.pos) >= 0; }).sort(function (a, b) { return b.ovr - a.ovr; });
    var dfs = list.filter(function (p) { return ["CB", "DM", "LB", "RB"].indexOf(p.pos) >= 0; }).sort(function (a, b) { return b.ovr - a.ovr; });
    var gks = list.filter(function (p) { return p.pos === "GK"; }).sort(function (a, b) { return b.ovr - a.ovr; });
    var n = 0;
    atk.slice(0, 2).forEach(function (p) { p.sp = p.pos === "AM" || p.pos === "LW" || p.pos === "RW" ? (r() < 0.4 ? 12 : Math.floor(r() * 12)) : Math.floor(r() * 12); n++; });
    if (atk[2] && atk[2].ovr >= 74) { atk[2].sp = Math.floor(r() * 12); n++; }
    if (dfs[0]) { dfs[0].sp = dfs[0].pos === "CB" ? (r() < 0.5 ? 13 : r() < 0.5 ? 17 : 14) : 13; n++; }
    if (gks[0] && gks[0].ovr >= 78) { gks[0].sp = r() < 0.6 ? 15 : 16; }
    if (list.some(function (p) { return p.sp === 10; })) { /* duo shot needs a partner: fine as is */ }
  }
  var pid = 0;
  function buildWorld() {
    var clubs = {}, players = {};
    BD_CLUBS.forEach(function (c) {
      var club = { id: c.id, n: c.n, s: c.s, col: c.c, t: c.t, st: c.st, lg: c.lg, pl: [] };
      clubs[c.id] = club;
      var r = rng(hash(c.id + "2026"));
      var list = [];
      if (c.p) {
        c.p.forEach(function (x) {
          var p = newPlayer({ id: "p" + (++pid), n: x[1], c: c.id, pos: x[2], ovr: x[3], age: x[4], num: x[0] });
          list.push(p);
        });
      } else {
        // generated squad around the club's level
        var base = c.lg === "CH" ? 59 + c.t * 20 : 52 + c.t * 24;
        var shape = ["GK", "GK", "CB", "CB", "CB", "CB", "LB", "LB", "RB", "RB", "DM", "DM", "CM", "CM", "CM", "AM", "AM", "LW", "LW", "RW", "RW", "ST", "ST", "ST"];
        var used = {};
        shape.forEach(function (pos, i) {
          var nm; do { nm = FN[Math.floor(r() * FN.length)] + " " + LN[Math.floor(r() * LN.length)]; } while (used[nm]);
          used[nm] = 1;
          var ovr = Math.round(base + (r() * 12 - 6) + (i % 11 === 0 ? 2 : 0)), age = 18 + Math.floor(r() * 16);
          list.push(newPlayer({ id: "p" + (++pid), n: nm, c: c.id, pos: pos, ovr: ovr, age: age, num: i + 1, seed: hash(c.id + nm) }));
        });
      }
      giveSpecials(list, r);
      list.forEach(function (p) { players[p.id] = p; club.pl.push(p.id); });
    });
    return { clubs: clubs, players: players };
  }

  // ------------------------------------------------------------ shared match rules
  function persHas(p, k) { return p.pers && p.pers.indexOf(k) >= 0; }
  // effective stat: stamina, form, personality
  function eff(p, k, ctx) {
    var v = p.s[k] || 30;
    v *= 0.72 + 0.28 * clamp(p.cond, 0, 100) / 100;
    v *= 1 + 0.04 * (p.form || 0);
    if (ctx && ctx.lead) v *= 1.02;
    if (ctx && ctx.chem) v *= 1 + ctx.chem;
    return v;
  }
  var ATT = { dri: "Lừa bóng", pas: "Chuyền", sho: "Sút", one: "Phối hợp 1-2", sp: "Tuyệt chiêu" };
  var DEF = { tac: "Xoạc", int: "Cắt bóng", blk: "Chặn / áp sát" };
  var GKA = { cat: "Bắt bóng", pun: "Đấm bóng", rush: "Lao ra" };
  // counter table: bonus for the attacker (positive = attacker favoured)
  var CTR = {
    dri: { tac: 0, int: 14, blk: -6 },
    pas: { tac: 10, int: -18, blk: 6 },
    sho: { tac: -4, int: 14, blk: -18 },
    one: { tac: 12, int: -8, blk: 10 },
  };
  function attScore(p, a, ctx) {
    if (a === "dri") return 0.5 * eff(p, "dri", ctx) + 0.25 * eff(p, "spd", ctx) + 0.12 * eff(p, "acc", ctx) + 0.13 * eff(p, "com", ctx);
    if (a === "pas") return 0.55 * eff(p, "pas", ctx) + 0.3 * eff(p, "vis", ctx) + 0.15 * eff(p, "com", ctx);
    if (a === "sho") return 0.6 * eff(p, "sho", ctx) + 0.2 * eff(p, "str", ctx) + 0.2 * eff(p, "com", ctx);
    return 0.45 * eff(p, "pas", ctx) + 0.3 * eff(p, "spd", ctx) + 0.25 * eff(p, "vis", ctx);
  }
  function defScore(p, d, ctx) {
    if (d === "tac") return 0.55 * eff(p, "tac", ctx) + 0.25 * eff(p, "str", ctx) + 0.2 * eff(p, "spd", ctx);
    if (d === "int") return 0.55 * eff(p, "int", ctx) + 0.25 * eff(p, "rea", ctx) + 0.2 * eff(p, "vis", ctx);
    return 0.5 * eff(p, "blk", ctx) + 0.25 * eff(p, "str", ctx) + 0.25 * eff(p, "rea", ctx);
  }
  // One duel. a: attack action (dri/pas/sho/one), sp: special id or -1 (attacker), dsp: defender special id or -1.
  // Returns {win: "att"|"def", foul, card ("y"/"r"/""), p (chance the attacker had)}
  function duel(att, def, a, d, o) {
    o = o || {};
    var A = attScore(att, a, o.actx), D = defScore(def, d, o.dctx);
    var bonus = (CTR[a] && CTR[a][d]) || 0;
    if (o.sp >= 0) bonus += SPEC[o.sp].b * (persHas(att, "star") ? 1.15 : 1);
    if (o.dsp >= 0) bonus -= SPEC[o.dsp].b;
    if (o.pos) bonus += o.pos; // position / support advantage
    var pr = clamp(1 / (1 + Math.exp(-((A - D) * 0.65 + bonus) / 16)), 0.12, 0.88);
    var win = Math.random() < pr ? "att" : "def", foul = false, card = "";
    if (d === "tac" && win === "att") {
      var fc = 0.22 + (persHas(def, "hot") ? 0.12 : 0) - (persHas(def, "disc") ? 0.1 : 0);
      if (Math.random() < fc) { foul = true; var cr = Math.random(); card = cr < 0.05 + (persHas(def, "hot") ? 0.05 : 0) ? "r" : cr < 0.32 ? "y" : ""; }
    }
    return { win: win, foul: foul, card: card, p: pr };
  }
  // Shot on goal. o: {dist (m), angle (0 straight .. 1 very wide), press (0..1), sp, gkAct, gsp}
  // Returns {res: "goal"|"hold"|"parry"|"miss", q}
  function shot(sh, gk, o) {
    var q = 0.6 * eff(sh, o.head ? "hea" : "sho") + 0.2 * eff(sh, "com") + 0.2 * eff(sh, o.head ? "jmp" : "str");
    var spB = o.sp >= 0 ? SPEC[o.sp].b * (persHas(sh, "star") ? 1.15 : 1) : 0;
    var far = o.sp >= 0 && SPEC[o.sp].far ? 0.5 : 1;
    q += spB;
    q -= Math.max(0, o.dist - 11) * 0.9 * far + o.angle * 14 + (o.press || 0) * 12;
    var onT = clamp(0.4 + (q - 55) / 120, 0.18, 0.8);
    if (Math.random() > onT) return { res: "miss", q: q };
    var act = o.gkAct || (o.dist < 12 ? "rush" : q > 70 ? "pun" : "cat");
    var g = act === "cat" ? 0.5 * eff(gk, "cat") + 0.5 * eff(gk, "ref") : act === "pun" ? 0.5 * eff(gk, "pun") + 0.5 * eff(gk, "ref") : 0.5 * eff(gk, "ref") + 0.3 * eff(gk, "rea") + 0.2 * eff(gk, "com");
    if (act === "rush") g += o.dist < 12 ? 8 : -14;
    if (o.gsp >= 0) g += SPEC[o.gsp].b;
    var save = clamp(0.6 + (g - q) / 110, 0.4, 0.84);
    if (Math.random() > save) return { res: "goal", q: q };
    return { res: act === "cat" && Math.random() < 0.7 ? "hold" : "parry", q: q };
  }
  // AI picks an action for the player with the ball
  function aiAttack(p, o) {
    // o: {dist, near (defender distance), canPass, mate}
    var w = { dri: attScore(p, "dri") * (o.wing ? 1.15 : 1), pas: attScore(p, "pas") * (o.canPass ? 1 : 0.3), sho: 0, one: o.mate ? attScore(p, "one") * 0.8 : 0 };
    if (o.dist < 28) w.sho = attScore(p, "sho") * (1.6 - o.dist / 28);
    var sp = -1;
    if (p.sp >= 0 && p.cond > 35) {
      var S = SPEC[p.sp];
      if (S.k === "shot" && o.dist < (S.far ? 36 : 28) && Math.random() < 0.55) sp = p.sp;
      if (S.k === "dri" && Math.random() < 0.35) sp = p.sp;
    }
    if (sp >= 0) return { a: SPEC[sp].k === "shot" ? "sho" : "dri", sp: sp };
    var tot = w.dri + w.pas + w.sho + w.one, r = Math.random() * tot;
    var a = r < w.dri ? "dri" : r < w.dri + w.pas ? "pas" : r < w.dri + w.pas + w.sho ? "sho" : "one";
    return { a: a, sp: -1 };
  }
  // AI defender reads the play (a bit better when he is good at it)
  function aiDefend(p, a, o) {
    var guess = { dri: "blk", pas: "int", sho: "blk", one: "int" }[a];
    var read = clamp(0.3 + (eff(p, "rea") + eff(p, "int")) / 400, 0.3, 0.62);
    var d = Math.random() < read ? guess : ["tac", "int", "blk"][Math.floor(Math.random() * 3)];
    if (o && o.press) d = Math.random() < 0.5 ? "tac" : d;
    var sp = -1;
    if (p.sp >= 0 && p.cond > 35 && Math.random() < 0.4) {
      var k = SPEC[p.sp].k;
      if (k === "tac") { sp = p.sp; d = "tac"; } else if (k === "blk") { sp = p.sp; d = "blk"; }
    }
    return { d: d, sp: sp };
  }
  function aiKeeper(gk, o) {
    var act = o.dist < 12 ? "rush" : o.power > 75 ? "pun" : "cat";
    var sp = gk.sp >= 0 && SPEC[gk.sp].k === "gk" && gk.cond > 30 && Math.random() < 0.45 ? gk.sp : -1;
    if (sp === 16) act = "pun"; else if (sp === 15) act = "cat";
    return { act: act, sp: sp };
  }
  var SP_COST = 22;

  // ------------------------------------------------------------ tactics
  var STYLES = {
    total: { n: "Tấn công tổng lực", d: "Dâng cao, nhiều cơ hội nhưng dễ bị phản công.", push: 10, press: 0.6, poss: 0, tempo: 1.2, risk: 0.25 },
    poss: { n: "Kiểm soát bóng", d: "Chuyền nhiều, giữ bóng chắc.", push: 4, press: 0.45, poss: 0.12, tempo: 0.85, risk: 0 },
    counter: { n: "Phản công", d: "Lùi sâu phòng ngự, có bóng là tăng tốc.", push: -8, press: 0.3, poss: -0.08, tempo: 1.3, risk: -0.1 },
    def: { n: "Phòng ngự", d: "Đội hình thấp, rất khó bị xuyên thủng.", push: -12, press: 0.25, poss: -0.1, tempo: 0.8, risk: -0.25 },
    press: { n: "Pressing", d: "Áp sát liên tục, đoạt bóng sớm nhưng hao thể lực.", push: 6, press: 0.85, poss: 0.03, tempo: 1.05, risk: 0.1 },
    bal: { n: "Cân bằng", d: "Giữ cấu trúc đội hình.", push: 0, press: 0.45, poss: 0, tempo: 1, risk: 0 },
  };
  var FORM = {
    "4-4-2": [["GK", 4, 50], ["LB", 24, 14], ["CB", 21, 38], ["CB", 21, 62], ["RB", 24, 86], ["LW", 52, 14], ["CM", 46, 40], ["CM", 46, 60], ["RW", 52, 86], ["ST", 76, 40], ["ST", 76, 60]],
    "4-3-3": [["GK", 4, 50], ["LB", 24, 14], ["CB", 21, 38], ["CB", 21, 62], ["RB", 24, 86], ["CM", 44, 30], ["DM", 38, 50], ["CM", 44, 70], ["LW", 72, 16], ["ST", 80, 50], ["RW", 72, 84]],
    "4-2-3-1": [["GK", 4, 50], ["LB", 24, 14], ["CB", 21, 38], ["CB", 21, 62], ["RB", 24, 86], ["DM", 38, 38], ["DM", 38, 62], ["LW", 62, 16], ["AM", 60, 50], ["RW", 62, 84], ["ST", 80, 50]],
    "3-5-2": [["GK", 4, 50], ["CB", 20, 28], ["CB", 18, 50], ["CB", 20, 72], ["LB", 46, 10], ["CM", 44, 34], ["DM", 38, 50], ["CM", 44, 66], ["RB", 46, 90], ["ST", 76, 40], ["ST", 76, 60]],
    "5-3-2": [["GK", 4, 50], ["LB", 28, 10], ["CB", 20, 30], ["CB", 18, 50], ["CB", 20, 70], ["RB", 28, 90], ["CM", 44, 30], ["DM", 40, 50], ["CM", 44, 70], ["ST", 74, 40], ["ST", 74, 60]],
  };
  // how well a player fits a slot: overall at that position
  function fit(p, pos) {
    var v = ovrAt(p, pos);
    return v;
  }
  // best XI for a formation from a list of players (skips injured / suspended)
  function bestXI(list, formation) {
    var slots = FORM[formation], used = {}, xi = [];
    var avail = list.filter(function (p) { return !p.inj && !p.susp; });
    // fill GK first, then the rest by how well they fit
    var order = slots.map(function (s, i) { return i; });
    order.forEach(function (i) {
      var pos = slots[i][0], best = null, bv = -1;
      avail.forEach(function (p) {
        if (used[p.id]) return;
        var v = fit(p, pos) * (0.6 + 0.4 * p.cond / 100) + (p.pos === pos ? 3 : 0);
        if (pos !== "GK" && p.pos === "GK") v -= 40;
        if (pos === "GK" && p.pos !== "GK") v -= 40;
        if (v > bv) { bv = v; best = p; }
      });
      if (best) { used[best.id] = 1; xi[i] = best.id; }
    });
    var bench = avail.filter(function (p) { return !used[p.id]; }).sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 7).map(function (p) { return p.id; });
    return { xi: xi, bench: bench };
  }
  function teamRating(players) {
    if (!players.length) return 50;
    var t = 0; players.forEach(function (p) { t += p.ovr; }); return t / players.length;
  }

  return {
    rng: rng, hash: hash, clamp: clamp, POS: POS, POSN: POSN, ST: ST, STN: STN, ovrAt: ovrAt, PERS: PERS, SPEC: SPEC, CLUB_FUN: CLUB_FUN, funName: funName,
    newPlayer: newPlayer, value: value, wage: wage, buildWorld: buildWorld, FN: FN, LN: LN,
    eff: eff, ATT: ATT, DEF: DEF, GKA: GKA, CTR: CTR, duel: duel, shot: shot, aiAttack: aiAttack, aiDefend: aiDefend, aiKeeper: aiKeeper, SP_COST: SP_COST,
    STYLES: STYLES, FORM: FORM, bestXI: bestXI, teamRating: teamRating, persHas: persHas, attScore: attScore, defScore: defScore,
  };
})();
