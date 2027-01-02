/* Tuyệt Chiêu Sân Cỏ – sự nghiệp: giải đấu, lịch, bảng xếp hạng, cúp FA, chuyển nhượng, tài chính, tin tức, lưu game. ES5. */
var BDC = (function () {
  "use strict";
  var SAVE_VER = 1, SLOTS = 3;
  // competitions are data, not code: add a league here later
  var LEAGUES = {
    PL: { n: "Ngoại hạng Anh", teams: 20, down: 3, prize: 42, tv: 1.7, gate: 0.9 },
    CH: { n: "Hạng Nhất Anh", teams: 24, up: 2, playoff: [3, 8], down: 3, prize: 6, tv: 0.35, gate: 0.25 },
    L1: { n: "Hạng Ba (máy tạo)", teams: 0 },
  };
  var CUP_WEEKS = [6, 12, 18, 24, 30, 36]; // 64 → 32 → 16 → 8 → 4 → 2 → chung kết
  var CUP_NAMES = ["Vòng 1/32", "Vòng 1/16", "Vòng 1/8", "Tứ kết", "Bán kết", "Chung kết"];
  var CUP_PRIZE = [0.3, 0.6, 1.2, 2.5, 5, 10];
  var WIN_SUMMER = [0, 3], WIN_JAN = [22, 25];
  var S = null; // the career being played
  function world() { return S.w; }
  function P(id) { return S.w.players[id]; }
  function C(id) { return S.w.clubs[id]; }
  function clubPlayers(id) { return C(id).pl.map(P).filter(Boolean); }
  function round1(v) { return Math.round(v * 10) / 10; }

  // ------------------------------------------------------------ new career
  function create(o) {
    var w = BD.buildWorld();
    S = { v: SAVE_VER, slot: o.slot, coach: { n: o.name || "HLV", face: o.face || 0 }, user: o.club, season: 2026, week: 0, w: w, news: [], hist: [], trophies: [],
      settings: { fun: !!o.fun }, offers: [], trainUsed: -1, xp: {}, seasonLog: [] };
    Object.keys(w.clubs).forEach(function (id) {
      var c = w.clubs[id], lg = LEAGUES[c.lg];
      var tb = c.lg === "PL" ? 15 + c.t * 160 : c.lg === "CH" ? 3 + c.t * 25 : 1 + c.t * 6;
      c.fin = { tb: round1(tb), bal: round1(tb * 1.5), inc: 0, exp: 0 };
      c.style = "bal"; c.form = "4-3-3"; c.set = { width: 1, tempo: 1, line: 1, flank: 1 };
      c.lineup = null;
      // wage budget = current wage bill + room
      c.fin.wb = Math.round(wageBill(id) * 1.15);
    });
    newSeason(true);
    news("🏟️ " + S.coach.n + " chính thức dẫn dắt " + C(S.user).n + "! Mục tiêu mùa này do ban lãnh đạo giao: " + goalText());
    save();
    return S;
  }
  function wageBill(id) { var t = 0; clubPlayers(id).forEach(function (p) { t += p.wage; }); return t; }
  function goalText() {
    var c = C(S.user), r = rankInLeague(S.user);
    if (c.lg === "CH") return r <= 4 ? "lên hạng Ngoại hạng" : r <= 12 ? "vào nhóm play-off" : "trụ hạng";
    return r <= 4 ? "vô địch hoặc vào top 4" : r <= 10 ? "nửa trên bảng xếp hạng" : "trụ hạng";
  }
  function rankInLeague(id) {
    var lg = C(id).lg;
    var list = Object.keys(S.w.clubs).filter(function (k) { return C(k).lg === lg; }).sort(function (a, b) { return strength(b) - strength(a); });
    return list.indexOf(id) + 1;
  }
  function strength(id) {
    var c = C(id), xi = BD.bestXI(clubPlayers(id), c.form || "4-3-3").xi.map(P);
    return BD.teamRating(xi);
  }

  // ------------------------------------------------------------ season: fixtures, tables, cup
  function roundRobin(ids, seedStr) {
    var r = BD.rng(BD.hash(seedStr)), t = ids.slice();
    for (var i = t.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var x = t[i]; t[i] = t[j]; t[j] = x; }
    var n = t.length, rounds = [], half = [];
    for (var rd = 0; rd < n - 1; rd++) {
      var ms = [];
      for (var k = 0; k < n / 2; k++) {
        var a = t[k], b = t[n - 1 - k];
        ms.push(rd % 2 ? [b, a] : [a, b]);
      }
      half.push(ms);
      t.splice(1, 0, t.pop());
    }
    half.forEach(function (ms) { rounds.push(ms.map(function (m) { return { h: m[0], a: m[1], r: null }; })); });
    half.forEach(function (ms) { rounds.push(ms.map(function (m) { return { h: m[1], a: m[0], r: null }; })); });
    return rounds;
  }
  function newSeason(first) {
    S.week = 0;
    S.fx = {}; S.tab = {};
    ["PL", "CH"].forEach(function (lg) {
      var ids = Object.keys(S.w.clubs).filter(function (id) { return C(id).lg === lg; });
      S.fx[lg] = roundRobin(ids, lg + S.season);
      S.tab[lg] = {};
      ids.forEach(function (id) { S.tab[lg][id] = { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] }; });
    });
    // cup: 44 league clubs + 20 lower clubs
    var cupIds = Object.keys(S.w.clubs).filter(function (id) { return C(id).lg !== "L1"; });
    var low = Object.keys(S.w.clubs).filter(function (id) { return C(id).lg === "L1"; });
    cupIds = cupIds.concat(low.slice(0, 64 - cupIds.length));
    var r = BD.rng(BD.hash("cup" + S.season));
    cupIds.sort(function () { return r() - 0.5; });
    S.cup = { round: 0, ties: [], alive: cupIds, winner: null };
    drawCup();
    S.po = null; // Championship play-off
    S.scorers = {};
    Object.keys(S.w.players).forEach(function (id) { var p = P(id); p.st = { ap: 0, g: 0, a: 0, r: 0, min: 0 }; p.yc = 0; });
    if (!first) news("📅 Mùa giải " + S.season + "/" + (S.season + 1 - 2000) + " bắt đầu! Kỳ chuyển nhượng mùa hè mở đến hết tuần 3.");
  }
  function drawCup() {
    var a = S.cup.alive.slice(), ties = [];
    var r = BD.rng(BD.hash("cupdraw" + S.season + S.cup.round));
    a.sort(function () { return r() - 0.5; });
    for (var i = 0; i + 1 < a.length; i += 2) ties.push({ h: a[i], a: a[i + 1], r: null });
    S.cup.ties = ties;
  }
  function weeksInSeason() { return 46; }
  function leagueRoundAt(lg, week) { // which league round is played in this week (1-based week)
    var n = S.fx[lg].length;
    if (lg === "CH") return week <= n ? week - 1 : -1;
    // PL: 38 rounds spread over 46 weeks: skip the cup weeks and a few others
    var free = [];
    for (var w = 1; w <= 46; w++) if (CUP_WEEKS.indexOf(w) < 0) free.push(w);
    free = free.slice(0, n);
    return free.indexOf(week);
  }
  function fixturesThisWeek(week) {
    var out = [];
    ["PL", "CH"].forEach(function (lg) { var r = leagueRoundAt(lg, week); if (r >= 0 && S.fx[lg][r]) S.fx[lg][r].forEach(function (m) { out.push({ comp: lg, m: m, round: r }); }); });
    var ci = CUP_WEEKS.indexOf(week);
    if (ci >= 0 && ci === S.cup.round && S.cup.ties.length) S.cup.ties.forEach(function (m) { out.push({ comp: "FA", m: m, round: ci, cup: true }); });
    return out;
  }
  function userFixture(week) {
    var all = fixturesThisWeek(week);
    for (var i = 0; i < all.length; i++) if (all[i].m.h === S.user || all[i].m.a === S.user) return all[i];
    return null;
  }

  // ------------------------------------------------------------ team sheets for a match
  function lineupOf(id) {
    var c = C(id), list = clubPlayers(id);
    var sel = c.lineup && id === S.user ? c.lineup : null;
    var xi, bench;
    if (sel && sel.xi && sel.xi.length === 11 && sel.xi.every(function (pid) { var p = P(pid); return p && p.c === id && !p.inj && !p.susp; })) {
      xi = sel.xi.map(P); bench = (sel.bench || []).map(P).filter(function (p) { return p && p.c === id && !p.inj && !p.susp && xi.indexOf(p) < 0; });
    } else {
      var b = BD.bestXI(list, c.form || "4-3-3");
      xi = b.xi.map(P).filter(Boolean); bench = b.bench.map(P);
    }
    return { club: id, xi: xi, bench: bench.slice(0, 7), style: c.style || "bal", form: c.form || "4-3-3", set: c.set, colors: c.col, chem: chem(id), human: id === S.user };
  }
  // chemistry: players who have been at the club longer understand each other better
  function chem(id) {
    var list = clubPlayers(id), t = 0;
    list.forEach(function (p) { t += Math.min(1, ((p.since !== undefined ? S.season * 50 + S.week - p.since : 100)) / 30); });
    var v = list.length ? t / list.length : 1;
    return (v - 0.7) * 0.06; // -0.04 .. +0.02
  }
  function nameOf(p) { return S && S.settings.fun ? BD.funName(p.n) : p.n; }
  function clubName(id) { var c = C(id); return S && S.settings.fun && BD.CLUB_FUN[id] ? BD.CLUB_FUN[id] : c.n; }

  // ------------------------------------------------------------ results
  function apply(fx, res) {
    var m = fx.m, gh = res.g[0], ga = res.g[1];
    m.r = [gh, ga, res.pen || null];
    if (fx.comp === "PL" || fx.comp === "CH") {
      var T = S.tab[fx.comp], h = T[m.h], a = T[m.a];
      h.p++; a.p++; h.gf += gh; h.ga += ga; a.gf += ga; a.ga += gh;
      if (gh > ga) { h.w++; a.l++; h.pts += 3; h.form.push("W"); a.form.push("L"); }
      else if (gh < ga) { a.w++; h.l++; a.pts += 3; h.form.push("L"); a.form.push("W"); }
      else { h.d++; a.d++; h.pts++; a.pts++; h.form.push("D"); a.form.push("D"); }
      if (h.form.length > 5) h.form.shift(); if (a.form.length > 5) a.form.shift();
    }
    // player stats, form, cards, condition, injuries
    ["h", "a"].forEach(function (s, k) {
      var club = k === 0 ? m.h : m.a;
      clubPlayers(club).forEach(function (p) {
        var mm = p._m;
        if (mm && mm.min > 0) {
          p.st.ap++; p.st.g += mm.g; p.st.a += mm.a; p.st.r += mm.r; p.st.min += mm.min;
          if (fx.comp !== "FA") { S.scorers[p.id] = (S.scorers[p.id] || 0) + mm.g; }
          // form moves with the match rating
          var df = mm.r >= 7.6 ? 1 : mm.r <= 5.6 ? -1 : 0;
          if (BD.persHas(p, "pro") && df < 0 && Math.random() < 0.5) df = 0;
          p.form = BD.clamp((p.form || 0) + (Math.random() < 0.6 ? df : 0), -2, 2);
          if (mm.yc) { p.yc = (p.yc || 0) + mm.yc; if (p.yc >= 5 && p.yc - mm.yc < 5) { p.susp = Math.max(p.susp, 1); if (club === S.user) news("🟨 " + nameOf(p) + " đủ 5 thẻ vàng, treo giò 1 trận."); } }
          if (mm.rc) { p.susp = Math.max(p.susp, 1); if (club === S.user) news("🟥 " + nameOf(p) + " bị treo giò trận tới vì thẻ đỏ."); }
          // small injury chance, more when tired
          if (Math.random() < 0.012 + (p.cond < 40 ? 0.02 : 0)) {
            p.inj = 1 + Math.floor(Math.random() * 4);
            if (club === S.user) news("🚑 " + nameOf(p) + " chấn thương, nghỉ khoảng " + p.inj + " tuần.");
          }
          p.benchWeeks = 0;
        } else if (!mm || !mm.min) {
          p.benchWeeks = (p.benchWeeks || 0) + 1;
          if (p.benchWeeks >= 4 && (p.form || 0) > -2 && Math.random() < 0.3) p.form--;
        }
        delete p._m; delete p._on; delete p._off;
      });
    });
    // money: gate share for the home club, prize for cup wins
    var hc = C(m.h);
    if (fx.comp !== "FA") hc.fin.bal = round1(hc.fin.bal + LEAGUES[hc.lg === "L1" ? "CH" : hc.lg].gate);
  }
  function simFixture(fx) {
    var H = lineupOf(fx.m.h), A = lineupOf(fx.m.a);
    var res = BDSIM.play(H, A, { cup: fx.cup });
    apply(fx, res);
    return res;
  }

  // ------------------------------------------------------------ one week
  // Plays every fixture except the user's. Returns the user's fixture (or null) so the UI can play it live.
  function beginWeek() {
    S.week++;
    var fxs = fixturesThisWeek(S.week), mine = null;
    fxs.forEach(function (f) { if (f.m.h === S.user || f.m.a === S.user) mine = f; else if (!f.m.r) simFixture(f); });
    S.pending = mine ? { comp: mine.comp, round: mine.round, h: mine.m.h, a: mine.m.a, cup: !!mine.cup } : null;
    return mine;
  }
  function findPending() {
    var p = S.pending; if (!p) return null;
    var list = fixturesThisWeek(S.week);
    for (var i = 0; i < list.length; i++) if (list[i].m.h === p.h && list[i].m.a === p.a) return list[i];
    return null;
  }
  function endWeek(userRes) {
    var mine = findPending();
    if (mine && userRes) apply(mine, userRes);
    S.pending = null;
    // cup round done?
    var ci = CUP_WEEKS.indexOf(S.week);
    if (ci >= 0 && ci === S.cup.round) {
      var next = [];
      S.cup.ties.forEach(function (t) {
        if (!t.r) return;
        var hw = t.r[0] > t.r[1] || (t.r[0] === t.r[1] && t.r[2] && t.r[2][0] > t.r[2][1]);
        var win = hw ? t.h : t.a, lose = hw ? t.a : t.h;
        next.push(win);
        C(win).fin.bal = round1(C(win).fin.bal + CUP_PRIZE[ci]);
        if (lose === S.user) news("🏆 Cúp FA: " + clubName(S.user) + " dừng bước ở " + CUP_NAMES[ci] + ".");
        if (win === S.user) news("🏆 Cúp FA: " + clubName(S.user) + " vượt qua " + CUP_NAMES[ci] + "!");
      });
      S.cup.round++;
      if (next.length === 1) { S.cup.winner = next[0]; S.cup.alive = []; S.cup.ties = []; news("🏆 " + clubName(next[0]) + " vô địch Cúp FA " + S.season + "/" + (S.season + 1 - 2000) + "!"); if (next[0] === S.user) S.trophies.push({ s: S.season, t: "Cúp FA" }); }
      else { S.cup.alive = next; drawCup(); if (S.cup.alive.indexOf(S.user) >= 0) news("🎲 Bốc thăm " + CUP_NAMES[S.cup.round] + " Cúp FA: gặp " + clubName(cupOpp()) + "."); }
    }
    weeklyUpkeep();
    save();
  }
  function cupOpp() { for (var i = 0; i < S.cup.ties.length; i++) { var t = S.cup.ties[i]; if (t.h === S.user) return t.a; if (t.a === S.user) return t.h; } return null; }
  function weeklyUpkeep() {
    Object.keys(S.w.clubs).forEach(function (id) {
      var c = C(id);
      if (c.lg === "L1") return;
      var lg = LEAGUES[c.lg];
      var wb = wageBill(id) / 1000; // £M per week
      c.fin.bal = round1(c.fin.bal + lg.tv - wb);
      clubPlayers(id).forEach(function (p) {
        // recovery between matches
        var rec = (BD.persHas(p, "iron") ? 30 : 22) + (id === S.user && S.focus === "rest" ? 10 : 0);
        p.cond = Math.min(100, p.cond + rec);
        if (p.inj > 0) { p.inj--; if (!p.inj && id === S.user) news("✅ " + nameOf(p) + " đã bình phục."); }
        if (p.susp > 0 && p._servedWeek !== S.week) { p.susp--; p._servedWeek = S.week; }
        growWeekly(p, id === S.user ? S.focus : "bal");
      });
    });
    // AI transfer activity in the windows
    if (inWindow()) aiTransfers();
    // offers for players the user listed
    offersForListed();
    // unhappy stars who never play
    clubPlayers(S.user).forEach(function (p) {
      if (p.ovr >= 78 && (p.benchWeeks || 0) >= 6 && !p.wantOut) { p.wantOut = 1; news("😠 " + nameOf(p) + " không hài lòng vì ít được ra sân và muốn ra đi."); }
    });
    // end of league season?
    if (S.week === 46) seasonLeagueEnd();
  }
  function growWeekly(p, focus) {
    // young players grow towards their potential, old ones slowly fade (mostly at season end)
    if (p.age <= 23 && p.ovr < p.pot) {
      var rate = (BD.persHas(p, "young") ? 0.09 : 0.05) * (p.st.min > 0 ? 1.3 : 0.8) * (focus === "tech" ? 1.15 : 1);
      if (Math.random() < rate) bump(p, 1);
    }
  }
  function bump(p, n) {
    var keys = Object.keys(p.s), pos = p.pos;
    for (var i = 0; i < n; i++) {
      var k = keys[Math.floor(Math.random() * keys.length)];
      if (pos === "GK" && ["cat", "ref", "pun", "rea"].indexOf(k) < 0 && Math.random() < 0.7) k = ["cat", "ref", "pun"][Math.floor(Math.random() * 3)];
      p.s[k] = Math.min(99, p.s[k] + 1);
    }
    p.ovr = BD.ovrAt(p, p.pos);
    p.val = BD.value(p);
  }
  function inWindow() { return (S.week >= WIN_SUMMER[0] && S.week <= WIN_SUMMER[1]) || (S.week >= WIN_JAN[0] && S.week <= WIN_JAN[1]); }

  // ------------------------------------------------------------ league end, play-off, promotion, new season
  function table(lg) {
    var T = S.tab[lg];
    return Object.keys(T).map(function (id) { var r = T[id]; return { id: id, p: r.p, w: r.w, d: r.d, l: r.l, gf: r.gf, ga: r.ga, gd: r.gf - r.ga, pts: r.pts, form: r.form }; })
      .sort(function (a, b) { return b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || (a.id < b.id ? -1 : 1); });
  }
  function seasonLeagueEnd() {
    var pl = table("PL"), ch = table("CH");
    news("🏁 Kết thúc mùa giải! " + clubName(pl[0].id) + " vô địch Ngoại hạng, " + clubName(ch[0].id) + " vô địch Hạng Nhất.");
    if (pl[0].id === S.user) S.trophies.push({ s: S.season, t: "Ngoại hạng Anh" });
    if (ch[0].id === S.user) S.trophies.push({ s: S.season, t: "Hạng Nhất Anh" });
    // Championship play-off 3rd–8th (data driven)
    var po = LEAGUES.CH.playoff, t = ch.slice(po[0] - 1, po[1]).map(function (r) { return r.id; });
    S.po = { teams: t, stage: 0, res: [] };
  }
  // play-off is simulated (or played by the user) one stage at a time after week 46
  function playoffStage() {
    var po = S.po; if (!po) return null;
    var t = po.teams, st = po.stage, pairs;
    if (st === 0) pairs = [[t[2], t[5]], [t[3], t[4]]]; // eliminators: 5v8, 6v7
    else if (st === 1) pairs = [[t[0], po.w[1]], [t[1], po.w[0]]]; // semis
    else pairs = [[po.w[0], po.w[1]]]; // final at Wembley
    return pairs.map(function (p) { return { comp: "PO", m: { h: p[0], a: p[1], r: null }, cup: true }; });
  }
  function playoffDone(results) {
    var po = S.po; po.w = results.map(function (fx) { var r = fx.m.r; return r[0] > r[1] || (r[0] === r[1] && r[2] && r[2][0] > r[2][1]) ? fx.m.h : fx.m.a; });
    po.stage++;
    if (po.stage === 3) { po.winner = po.w[0]; news("🎉 " + clubName(po.winner) + " thắng chung kết play-off, giành vé lên Ngoại hạng!"); return true; }
    return false;
  }
  function seasonEnd() {
    var pl = table("PL"), ch = table("CH"), rep = { champ: pl[0].id, chChamp: ch[0].id, up: [], down: [], downCH: [], upL1: [] };
    var down = pl.slice(-LEAGUES.PL.down).map(function (r) { return r.id; });
    var up = [ch[0].id, ch[1].id, S.po && S.po.winner ? S.po.winner : ch[2].id];
    var downCH = ch.slice(-LEAGUES.CH.down).map(function (r) { return r.id; });
    var l1 = Object.keys(S.w.clubs).filter(function (id) { return C(id).lg === "L1"; }).sort(function (a, b) { return C(b).t - C(a).t + (Math.random() - 0.5) * 0.1; }).slice(0, 3);
    // prize money by position
    pl.forEach(function (r, i) { C(r.id).fin.bal = round1(C(r.id).fin.bal + LEAGUES.PL.prize - i * 1.6); });
    ch.forEach(function (r, i) { C(r.id).fin.bal = round1(C(r.id).fin.bal + LEAGUES.CH.prize - i * 0.2); });
    down.forEach(function (id) { C(id).lg = "CH"; }); up.forEach(function (id) { C(id).lg = "PL"; C(id).fin.bal = round1(C(id).fin.bal + 60); });
    downCH.forEach(function (id) { C(id).lg = "L1"; }); l1.forEach(function (id) { C(id).lg = "CH"; });
    rep.up = up; rep.down = down; rep.downCH = downCH; rep.upL1 = l1;
    // awards
    var top = Object.keys(S.scorers).sort(function (a, b) { return S.scorers[b] - S.scorers[a]; })[0];
    var best = Object.keys(S.w.players).map(P).filter(function (p) { return p.st.ap >= 15; }).sort(function (a, b) { return b.st.r / b.st.ap - a.st.r / a.st.ap; })[0];
    rep.topScorer = top ? { id: top, g: S.scorers[top] } : null;
    rep.best = best ? best.id : null;
    var myPos = table(C(S.user).lg === "PL" && down.indexOf(S.user) < 0 && up.indexOf(S.user) < 0 ? "PL" : "CH");
    S.hist.push({ s: S.season, club: S.user, lg: pl.some(function (r) { return r.id === S.user; }) ? "PL" : "CH",
      pos: (pl.concat([]).map(function (r) { return r.id; }).indexOf(S.user) + 1) || (ch.map(function (r) { return r.id; }).indexOf(S.user) + 1), cup: S.cup.winner === S.user });
    S.seasonLog.push({ s: S.season, pl: pl.slice(0, 20).map(function (r) { return [r.id, r.pts]; }), champ: pl[0].id, chChamp: ch[0].id, cup: S.cup.winner, top: rep.topScorer });
    // players: age, contracts, decline, retire, youth
    Object.keys(S.w.players).forEach(function (id) {
      var p = P(id);
      p.age++; p.con--;
      if (p.age >= 31) { var n = p.age >= 34 ? 3 : 1 + Math.floor(Math.random() * 2); p.s.spd = Math.max(20, p.s.spd - n); p.s.acc = Math.max(20, p.s.acc - n); p.s.sta = Math.max(20, p.s.sta - n); if (p.age >= 33) p.s.str = Math.max(20, p.s.str - 1); p.ovr = BD.ovrAt(p, p.pos); }
      p.val = BD.value(p); p.form = 0; p.cond = 100; p.wantOut = 0; p.listed = 0;
      if ((p.age >= 35 && Math.random() < 0.45) || p.age >= 38) retire(p);
      else if (p.con <= 0) {
        if (p.c === S.user) { news("📄 Hợp đồng của " + nameOf(p) + " đã hết. Anh ra đi tự do (có thể ký lại ở mục Chuyển nhượng → Tự do)."); freeAgent(p); }
        else if (Math.random() < 0.7) { p.con = 1 + Math.floor(Math.random() * 3); } else freeAgent(p);
      }
    });
    Object.keys(S.w.clubs).forEach(function (id) { youth(id, 2); fillSquad(id); C(id).fin.wb = Math.round(wageBill(id) * 1.15); if (C(id).lg !== "L1") C(id).fin.tb = round1(Math.max(1, C(id).fin.bal * 0.5)); });
    S.season++;
    newSeason(false);
    save();
    return rep;
  }
  function retire(p) {
    var c = C(p.c); if (c) c.pl.splice(c.pl.indexOf(p.id), 1);
    if (p.c === S.user) news("👋 " + nameOf(p) + " giải nghệ ở tuổi " + p.age + ".");
    delete S.w.players[p.id];
  }
  function freeAgent(p) { var c = C(p.c); if (c) { var i = c.pl.indexOf(p.id); if (i >= 0) c.pl.splice(i, 1); } p.c = "FREE"; p.con = 0; }
  var yid = 0;
  function youth(id, n) {
    var c = C(id), r = BD.rng(BD.hash(id + S.season + "y"));
    var pos = ["CB", "CM", "ST", "LW", "RW", "LB", "RB", "DM", "AM", "GK"];
    for (var i = 0; i < n; i++) {
      var nm = BD.FN[Math.floor(r() * BD.FN.length)] + " " + BD.LN[Math.floor(r() * BD.LN.length)];
      var lvl = c.lg === "PL" ? 58 : c.lg === "CH" ? 54 : 50;
      var p = BD.newPlayer({ id: "y" + S.season + "_" + id + "_" + (++yid), n: nm, c: id, pos: pos[Math.floor(r() * pos.length)], ovr: lvl + Math.floor(r() * 8), age: 17, num: 60 + i, seed: BD.hash(nm + id + S.season) });
      p.pot = Math.min(94, p.ovr + 8 + Math.floor(r() * 24));
      if (p.pot - p.ovr >= 18) p.pers.push("young");
      p.con = 3; p.since = S.season * 50;
      S.w.players[p.id] = p; c.pl.push(p.id);
    }
  }
  function fillSquad(id) {
    var c = C(id), list = clubPlayers(id);
    var need = { GK: 2, CB: 3, LB: 1, RB: 1, CM: 2, ST: 2 };
    Object.keys(need).forEach(function (pos) {
      var have = list.filter(function (p) { return p.pos === pos; }).length;
      while (have < need[pos]) {
        var fa = Object.keys(S.w.players).map(P).filter(function (p) { return p.c === "FREE" && p.pos === pos; }).sort(function (a, b) { return b.ovr - a.ovr; })[0];
        if (fa) { fa.c = id; fa.con = 1 + Math.floor(Math.random() * 2); c.pl.push(fa.id); fa.since = S.season * 50; }
        else youth(id, 1);
        have++;
      }
    });
  }

  // ------------------------------------------------------------ transfers
  function asking(p) {
    var club = C(p.c), list = club ? clubPlayers(p.c).sort(function (a, b) { return b.ovr - a.ovr; }) : [];
    var key = list.indexOf(p) >= 0 && list.indexOf(p) < 3 ? 1.35 : 1.12;
    if (p.listed || p.wantOut) key = 0.9;
    if (p.con <= 1) key *= 0.8;
    return round1(p.val * key);
  }
  function wantWage(p, toClub) {
    var w = BD.wage(p.ovr) * (1 + 0.05 * (p.form || 0));
    if (C(toClub) && C(toClub).lg === "CH") w *= 1.15;
    return Math.round(w);
  }
  // would the player even talk to this club?
  function willing(p, toClub) {
    var c = C(toClub);
    if (c.lg === "CH" && p.ovr >= 84) return "Cầu thủ không muốn xuống chơi ở Hạng Nhất.";
    if (c.lg === "CH" && p.ovr >= 80 && Math.random() < 0.5) return "Cầu thủ chưa muốn chơi ở Hạng Nhất.";
    var rk = strength(toClub);
    if (p.ovr - rk > 10) return "Cầu thủ thấy CLB chưa đủ tầm.";
    return "";
  }
  // user buys: fee in £M; returns {ok, msg}
  function buy(pid, fee, swapPid) {
    var p = P(pid), me = C(S.user);
    if (!p) return { ok: false, msg: "Không tìm thấy cầu thủ." };
    if (!inWindow() && p.c !== "FREE") return { ok: false, msg: "Đang ngoài kỳ chuyển nhượng (mở: tuần 0–3 và tuần 22–25)." };
    if (clubPlayers(S.user).length >= 32) return { ok: false, msg: "Đội đã đủ 32 người. Bán bớt trước nhé." };
    var why = willing(p, S.user);
    if (why) return { ok: false, msg: why };
    var swap = swapPid ? P(swapPid) : null, swapVal = swap ? swap.val * 0.9 : 0;
    var ask = p.c === "FREE" ? 0 : asking(p);
    if (fee > me.fin.tb + 0.001) return { ok: false, msg: "Không đủ tiền chuyển nhượng (còn £" + me.fin.tb + "M)." };
    if (p.c !== "FREE" && fee + swapVal < ask * 0.96) return { ok: false, msg: clubName(p.c) + " từ chối. Họ muốn khoảng £" + round1(Math.max(0, ask - swapVal)) + "M" + (swap ? " kèm " + nameOf(swap) : "") + "." };
    var w = wantWage(p, S.user);
    if (wageBill(S.user) - (swap ? swap.wage : 0) + w > me.fin.wb * 1.08) return { ok: false, msg: "Vượt quỹ lương (cầu thủ đòi " + w + "k£/tuần). Tăng quỹ lương ở mục Tài chính hoặc bán bớt." };
    var from = p.c;
    if (from !== "FREE") { var fc = C(from); fc.pl.splice(fc.pl.indexOf(p.id), 1); fc.fin.tb = round1(fc.fin.tb + fee * 0.8); fc.fin.bal = round1(fc.fin.bal + fee); }
    me.fin.tb = round1(me.fin.tb - fee); me.fin.bal = round1(me.fin.bal - fee);
    p.c = S.user; p.wage = w; p.con = 3 + Math.floor(Math.random() * 2); p.since = S.season * 50 + S.week; p.listed = 0; p.wantOut = 0; p.benchWeeks = 0;
    me.pl.push(p.id);
    if (swap) { me.pl.splice(me.pl.indexOf(swap.id), 1); swap.c = from; swap.since = S.season * 50 + S.week; C(from).pl.push(swap.id); }
    news("✍️ " + clubName(S.user) + " chiêu mộ " + nameOf(p) + (from === "FREE" ? " (tự do)" : " từ " + clubName(from) + " giá £" + fee + "M") + (swap ? ", kèm " + nameOf(swap) + " sang chiều ngược lại" : "") + ".");
    S.xfers = S.xfers || []; S.xfers.push({ s: S.season, w: S.week, p: p.n, from: from, to: S.user, fee: fee });
    save();
    return { ok: true, msg: "Đã chiêu mộ " + nameOf(p) + "!" };
  }
  function listForSale(pid, price) { var p = P(pid); p.listed = price || asking(p); news("🏷️ Đã rao bán " + nameOf(p) + " giá £" + p.listed + "M."); save(); }
  function unlist(pid) { var p = P(pid); p.listed = 0; save(); }
  function offersForListed() {
    if (!inWindow()) return;
    clubPlayers(S.user).forEach(function (p) {
      if (!p.listed && !p.wantOut) return;
      if (S.offers.some(function (o) { return o.p === p.id; })) return;
      var price = p.listed || asking(p), chance = BD.clamp(0.55 - (price / p.val - 1) * 0.9, 0.05, 0.7);
      if (Math.random() > chance) return;
      var buyers = Object.keys(S.w.clubs).filter(function (id) { var c = C(id); return id !== S.user && c.lg !== "L1" && c.fin.tb >= price * 0.9 && strength(id) >= p.ovr - 12; });
      if (!buyers.length) return;
      var b = buyers[Math.floor(Math.random() * buyers.length)], fee = round1(Math.min(C(b).fin.tb, price * (0.88 + Math.random() * 0.15)));
      S.offers.push({ p: p.id, club: b, fee: fee, w: S.week });
      news("📨 " + clubName(b) + " gửi đề nghị £" + fee + "M cho " + nameOf(p) + ". Vào Chuyển nhượng → Đề nghị để trả lời.");
    });
  }
  function answerOffer(i, yes) {
    var o = S.offers[i]; if (!o) return "";
    S.offers.splice(i, 1);
    var p = P(o.p);
    if (!yes || !p || p.c !== S.user) { if (p) news("🙅 Từ chối đề nghị của " + clubName(o.club) + " cho " + nameOf(p) + "."); save(); return "Đã từ chối."; }
    var me = C(S.user), to = C(o.club);
    me.pl.splice(me.pl.indexOf(p.id), 1); to.pl.push(p.id); p.c = o.club; p.listed = 0; p.wantOut = 0; p.since = S.season * 50 + S.week;
    me.fin.tb = round1(me.fin.tb + o.fee * 0.85); me.fin.bal = round1(me.fin.bal + o.fee);
    to.fin.tb = round1(to.fin.tb - o.fee); to.fin.bal = round1(to.fin.bal - o.fee);
    if (me.lineup) { me.lineup = null; }
    news("💰 Bán " + nameOf(p) + " cho " + clubName(o.club) + " giá £" + o.fee + "M.");
    S.xfers = S.xfers || []; S.xfers.push({ s: S.season, w: S.week, p: p.n, from: S.user, to: o.club, fee: o.fee });
    save();
    return "Đã bán " + nameOf(p) + ".";
  }
  // quick sale to the market (no waiting): 75% of value
  function quickSell(pid) {
    var p = P(pid), price = round1(p.val * 0.75);
    var buyers = Object.keys(S.w.clubs).filter(function (id) { var c = C(id); return id !== S.user && c.lg !== "L1" && c.fin.tb >= price; });
    if (!inWindow()) return "Đang ngoài kỳ chuyển nhượng.";
    if (!buyers.length) return "Chưa có CLB nào đủ tiền mua.";
    var b = buyers[Math.floor(Math.random() * buyers.length)];
    S.offers.push({ p: pid, club: b, fee: price, w: S.week });
    return answerOffer(S.offers.length - 1, true);
  }
  function release(pid) {
    var p = P(pid), me = C(S.user), pay = round1(p.wage * 52 * Math.max(1, p.con) / 1000 * 0.5);
    if (me.fin.bal < pay) return "Không đủ tiền đền hợp đồng (£" + pay + "M).";
    me.fin.bal = round1(me.fin.bal - pay); freeAgent(p); if (me.lineup) me.lineup = null;
    news("📄 Thanh lý hợp đồng " + nameOf(p) + " (đền £" + pay + "M).");
    save();
    return "Đã thanh lý.";
  }
  function renew(pid, years) {
    var p = P(pid), w = wantWage(p, S.user), me = C(S.user);
    if (wageBill(S.user) - p.wage + w > me.fin.wb * 1.08) return "Vượt quỹ lương (cầu thủ đòi " + w + "k£/tuần).";
    p.wage = w; p.con = years; p.wantOut = 0;
    news("🖊️ " + nameOf(p) + " gia hạn " + years + " năm, lương " + w + "k£/tuần.");
    save();
    return "Đã gia hạn.";
  }
  function moveWageBudget(deltaM) {
    var me = C(S.user);
    // £1M transfer budget = 20k£/week of wages (rough)
    if (deltaM > 0 && me.fin.tb < deltaM) return "Không đủ tiền chuyển nhượng.";
    if (deltaM < 0 && me.fin.wb + deltaM * 20 < wageBill(S.user)) return "Quỹ lương không thể thấp hơn lương đang trả.";
    me.fin.tb = round1(me.fin.tb - deltaM); me.fin.wb = Math.round(me.fin.wb + deltaM * 20);
    save();
    return "";
  }
  function aiTransfers() {
    var ids = Object.keys(S.w.clubs).filter(function (id) { return id !== S.user && C(id).lg !== "L1"; });
    for (var n = 0; n < 2; n++) {
      if (Math.random() > 0.55) continue;
      var buyer = ids[Math.floor(Math.random() * ids.length)], bc = C(buyer);
      var list = clubPlayers(buyer);
      if (list.length >= 30) continue;
      var lvl = strength(buyer);
      var pool = Object.keys(S.w.players).map(P).filter(function (p) {
        return p.c !== buyer && p.c !== S.user && p.c !== "FREE" && C(p.c) && C(p.c).lg !== "L1" && p.ovr >= lvl - 2 && p.ovr <= lvl + 6 && asking(p) <= bc.fin.tb;
      });
      if (!pool.length) continue;
      var p = pool[Math.floor(Math.random() * pool.length)], fee = asking(p), from = C(p.c);
      if (clubPlayers(p.c).length <= 20) continue;
      from.pl.splice(from.pl.indexOf(p.id), 1); bc.pl.push(p.id);
      from.fin.tb = round1(from.fin.tb + fee * 0.8); from.fin.bal = round1(from.fin.bal + fee);
      bc.fin.tb = round1(bc.fin.tb - fee); bc.fin.bal = round1(bc.fin.bal - fee);
      news("🔄 Tin chuyển nhượng: " + nameOf(p) + " rời " + clubName(from.id) + " sang " + clubName(buyer) + " giá £" + fee + "M.");
      p.c = buyer; p.since = S.season * 50 + S.week;
    }
  }
  function market(filter) {
    filter = filter || {};
    return Object.keys(S.w.players).map(P).filter(function (p) {
      if (p.c === S.user) return false;
      if (filter.free) return p.c === "FREE";
      if (p.c === "FREE") return false;
      if (filter.pos && p.pos !== filter.pos) return false;
      if (filter.max && asking(p) > filter.max) return false;
      if (filter.lg && C(p.c).lg !== filter.lg) return false;
      return true;
    }).sort(function (a, b) { return b.ovr - a.ovr; });
  }

  // ------------------------------------------------------------ news, assistant
  function news(t) { if (!S) return; S.news.unshift({ s: S.season, w: S.week, t: t }); if (S.news.length > 80) S.news.length = 80; }
  function assistant(oppId) {
    var tips = [], me = lineupOf(S.user), list = clubPlayers(S.user);
    var tired = list.filter(function (p) { return me.xi.indexOf(p) >= 0 && p.cond < 65; });
    if (tired.length) tips.push("😓 " + tired.map(nameOf).slice(0, 3).join(", ") + " đang mệt (dưới 65%). Nên cho nghỉ hoặc thay sớm.");
    var susp = list.filter(function (p) { return p.susp || p.inj; });
    if (susp.length) tips.push("🚫 Không thể ra sân: " + susp.map(function (p) { return nameOf(p) + (p.inj ? " (chấn thương)" : " (treo giò)"); }).slice(0, 4).join(", ") + ".");
    if (oppId) {
      var a = strength(S.user), b = strength(oppId);
      if (b - a > 3) tips.push("🛡️ " + clubName(oppId) + " mạnh hơn (" + b.toFixed(0) + " so với " + a.toFixed(0) + "). Thử lối đá Phản công hoặc Phòng ngự.");
      else if (a - b > 3) tips.push("⚔️ Mình mạnh hơn " + clubName(oppId) + ". Tấn công tổng lực hoặc Kiểm soát bóng để ghi nhiều bàn.");
      else tips.push("⚖️ Hai đội ngang sức. Lối đá Cân bằng hoặc Pressing là hợp.");
    }
    var hot = list.filter(function (p) { return (p.form || 0) >= 2; });
    if (hot.length) tips.push("🔥 Đang có phong độ cao: " + hot.map(nameOf).slice(0, 3).join(", ") + ".");
    var exp = list.filter(function (p) { return p.con <= 1 && p.ovr >= 70; });
    if (exp.length) tips.push("📄 Hợp đồng hết vào cuối mùa: " + exp.map(nameOf).slice(0, 4).join(", ") + (exp.length > 4 ? "…" : "") + ". Gia hạn trong mục Đội hình nếu muốn giữ.");
    var unhappy = list.filter(function (p) { return p.wantOut; });
    if (unhappy.length) tips.push("😠 Muốn ra đi: " + unhappy.map(nameOf).slice(0, 3).join(", ") + ". Cho đá chính hoặc bán đi.");
    return tips;
  }

  // ------------------------------------------------------------ training (mini-game rewards)
  function trainReward(pid, drill, score) {
    var p = P(pid); if (!p) return "";
    var stats = { fk: ["sho", "com"], dri: ["dri", "acc"], gk: ["ref", "cat"], pas: ["pas", "vis"] }[drill] || ["sta"];
    S.xp[pid] = S.xp[pid] || {};
    var gained = [];
    stats.forEach(function (k) {
      S.xp[pid][k] = (S.xp[pid][k] || 0) + score;
      while (S.xp[pid][k] >= 6) {
        S.xp[pid][k] -= 6;
        var cap = Math.max(p.pot + 3, p.s[k]);
        if (p.s[k] < Math.min(99, cap)) { p.s[k]++; gained.push(BD.STN[k]); }
      }
    });
    p.ovr = BD.ovrAt(p, p.pos); p.val = BD.value(p);
    var money = round1(score * 0.04);
    C(S.user).fin.bal = round1(C(S.user).fin.bal + money);
    S.trainUsed = S.season * 100 + S.week;
    save();
    return (gained.length ? "⬆ " + gained.join(", ") + " +1. " : "Thêm kinh nghiệm luyện tập. ") + "Thưởng £" + money + "M.";
  }
  function canTrain() { return S.trainUsed !== S.season * 100 + S.week; }

  // ------------------------------------------------------------ save system
  function key(slot) { return "bongda_save_" + slot; }
  // compact form: players as arrays (keeps a save around 250 KB)
  var PF = ["id", "n", "c", "pos", "age", "num", "ovr", "pot", "form", "cond", "sp", "inj", "susp", "yc", "face", "val", "wage", "con", "since", "listed", "wantOut", "benchWeeks", "pers"];
  function pack(s) {
    var o = {}, k;
    for (k in s) if (k !== "w") o[k] = s[k];
    var pl = [];
    for (k in s.w.players) {
      var p = s.w.players[k];
      pl.push(PF.map(function (f) { return p[f] === undefined ? null : p[f]; }).concat([BD.ST.map(function (x) { return p.s[x]; }), [p.st.ap, p.st.g, p.st.a, Math.round(p.st.r * 10) / 10, Math.round(p.st.min)]]));
    }
    var clubs = {};
    for (k in s.w.clubs) clubs[k] = s.w.clubs[k];
    o.w = { clubs: clubs, pl: pl };
    return o;
  }
  function unpack(o) {
    if (!o.w || !o.w.pl) return o;
    var players = {};
    o.w.pl.forEach(function (a) {
      var p = {};
      PF.forEach(function (f, i) { if (a[i] !== null) p[f] = a[i]; });
      p.pers = p.pers || [];
      var st = a[PF.length], ss = a[PF.length + 1];
      p.s = {}; BD.ST.forEach(function (x, i) { p.s[x] = st[i]; });
      p.st = { ap: ss[0], g: ss[1], a: ss[2], r: ss[3], min: ss[4] };
      players[p.id] = p;
    });
    o.w = { clubs: o.w.clubs, players: players };
    return o;
  }
  function save() {
    if (!S) return;
    try {
      var data = JSON.stringify(pack(S));
      var prev = localStorage.getItem(key(S.slot));
      if (prev) localStorage.setItem(key(S.slot) + "_bak", prev);
      localStorage.setItem(key(S.slot), data);
      localStorage.setItem(key(S.slot) + "_info", JSON.stringify({ coach: S.coach.n, club: S.user, season: S.season, week: S.week, t: Date.now(), v: SAVE_VER }));
    } catch (e) { if (window.MP) MP.toast("⚠ Bộ nhớ đầy, chưa lưu được", 2500); }
  }
  function info(slot) { try { return JSON.parse(localStorage.getItem(key(slot) + "_info") || "null"); } catch (e) { return null; } }
  function load(slot) {
    var raw = localStorage.getItem(key(slot));
    try { S = unpack(JSON.parse(raw)); } catch (e) { S = null; }
    if (!S) { try { S = unpack(JSON.parse(localStorage.getItem(key(slot) + "_bak"))); } catch (e2) { S = null; } }
    if (!S) return null;
    migrate(S);
    return S;
  }
  function migrate(s) { if (!s.v) s.v = 1; if (!s.offers) s.offers = []; if (!s.xp) s.xp = {}; if (!s.seasonLog) s.seasonLog = []; }
  function remove(slot) { ["", "_bak", "_info"].forEach(function (x) { localStorage.removeItem(key(slot) + x); }); }

  return {
    LEAGUES: LEAGUES, CUP_WEEKS: CUP_WEEKS, CUP_NAMES: CUP_NAMES, WIN_SUMMER: WIN_SUMMER, WIN_JAN: WIN_JAN, SLOTS: SLOTS,
    create: create, load: load, save: save, info: info, remove: remove, get: function () { return S; },
    P: P, C: C, clubPlayers: clubPlayers, lineupOf: lineupOf, nameOf: nameOf, clubName: clubName, strength: strength,
    beginWeek: beginWeek, endWeek: endWeek, userFixture: userFixture, fixturesThisWeek: fixturesThisWeek, leagueRoundAt: leagueRoundAt, findPending: findPending,
    table: table, playoffStage: playoffStage, playoffDone: playoffDone, seasonEnd: seasonEnd, simFixture: simFixture, apply: apply, cupOpp: cupOpp,
    asking: asking, wantWage: wantWage, buy: buy, listForSale: listForSale, unlist: unlist, answerOffer: answerOffer, quickSell: quickSell, release: release, renew: renew,
    moveWageBudget: moveWageBudget, market: market, inWindow: inWindow, wageBill: wageBill, news: news, assistant: assistant, trainReward: trainReward, canTrain: canTrain, goalText: goalText,
  };
})();
