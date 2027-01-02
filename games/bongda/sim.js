/* Tuyệt Chiêu Sân Cỏ – mô phỏng nhanh một trận (không vẽ sân).
 * Dùng đúng BD.duel / BD.shot như trận đá trực tiếp, nên cùng điều kiện thì cùng cơ hội thắng. ES5. */
var BDSIM = (function () {
  "use strict";
  // side: {club, xi:[players], bench:[players], style, set:{width,tempo,line,flank}}
  function lineRole(pos) { return pos === "GK" ? "g" : ["CB", "LB", "RB"].indexOf(pos) >= 0 ? "d" : ["DM", "CM", "AM"].indexOf(pos) >= 0 ? "m" : "f"; }
  function pick(list, w) {
    var t = 0, i; for (i = 0; i < list.length; i++) t += w(list[i]);
    var r = Math.random() * t;
    for (i = 0; i < list.length; i++) { r -= w(list[i]); if (r <= 0) return list[i]; }
    return list[list.length - 1];
  }
  function lead(side) { return side.on.some(function (p) { return BD.persHas(p, "lead"); }); }
  function mid(side) {
    var t = 0, n = 0;
    side.on.forEach(function (p) { if (lineRole(p.pos) !== "g") { t += BD.eff(p, "pas") * 0.5 + BD.eff(p, "vis") * 0.2 + BD.eff(p, "sta") * 0.3; n++; } });
    return n ? t / n : 50;
  }
  function gk(side) { return side.on.filter(function (p) { return p.pos === "GK"; })[0] || side.on[0]; }
  function newStats(side) {
    side.on = side.xi.slice(); side.subs = 0;
    side.on.forEach(function (p) { p._m = { min: 0, g: 0, a: 0, sh: 0, tk: 0, r: 6.4, yc: 0, rc: 0 }; });
    side.bench.forEach(function (p) { p._m = { min: 0, g: 0, a: 0, sh: 0, tk: 0, r: 6.0, yc: 0, rc: 0 }; });
  }
  function drain(side, mins, press) {
    side.on.forEach(function (p) {
      var k = (BD.persHas(p, "iron") ? 0.75 : 1) * (0.32 + press * 0.22) * (1.15 - p.s.sta / 200);
      p.cond = Math.max(5, p.cond - k * mins);
      p._m.min += mins;
    });
  }
  function aiSubs(side, minute, ev) {
    if (side.human || side.subs >= 5 || minute < 58) return;
    var tired = side.on.filter(function (p) { return p.pos !== "GK" && p.cond < 55; }).sort(function (a, b) { return a.cond - b.cond; });
    if (!tired.length || Math.random() > 0.35) return;
    var out = tired[0], bench = side.bench.filter(function (p) { return !p._on && !p._off && p.pos !== "GK"; });
    if (!bench.length) return;
    var inn = bench.sort(function (a, b) { return BD.ovrAt(b, out.pos) - BD.ovrAt(a, out.pos); })[0];
    side.on[side.on.indexOf(out)] = inn; out._off = 1; inn._on = 1; side.subs++;
    ev.push({ m: minute, t: "sub", side: side.k, out: out.id, inn: inn.id });
  }
  // One attack. Returns nothing; writes events / goals.
  function attack(A, B, minute, res, ev) {
    var st = BD.STYLES[A.style] || BD.STYLES.bal, sd = BD.STYLES[B.style] || BD.STYLES.bal;
    var field = A.on.filter(function (p) { return p.pos !== "GK"; });
    var defs = B.on.filter(function (p) { return p.pos !== "GK"; });
    if (!field.length || !defs.length) return;
    var actx = { lead: lead(A), chem: A.chem || 0 }, dctx = { lead: lead(B), chem: B.chem || 0 };
    var carrier = pick(field, function (p) { var r = lineRole(p.pos); return r === "m" ? 3 : r === "f" ? 2.4 : 1; });
    var dist = 40 - (st.push + 12) * 0.5, assist = null;
    // up to three duels on the way to goal
    for (var step = 0; step < 2; step++) {
      var def = pick(defs, function (p) { var r = lineRole(p.pos); return step === 0 ? (r === "m" ? 3 : 1) : (r === "d" ? 3 : 1); });
      var choice = BD.aiAttack(carrier, { dist: dist, canPass: true, mate: true, wing: ["LW", "RW", "LB", "RB"].indexOf(carrier.pos) >= 0 });
      var dc = BD.aiDefend(def, choice.a, { press: Math.random() < sd.press });
      if (choice.sp >= 0) carrier.cond -= BD.SP_COST;
      if (dc.sp >= 0) def.cond -= BD.SP_COST;
      if (choice.a === "sho") {
        // shot straight away (a defender tries to block)
        var d0 = BD.duel(carrier, def, "sho", dc.d, { sp: -1, dsp: dc.sp, actx: actx, dctx: dctx });
        if (d0.win === "def") { def._m.tk++; def._m.r += 0.15; if (Math.random() < 0.35) res.corner[A.k]++; return; }
        return doShot(A, B, carrier, assist, dist, choice.sp, minute, res, ev, 0.3);
      }
      var d = BD.duel(carrier, def, choice.a, dc.d, { sp: choice.sp, dsp: dc.sp, actx: actx, dctx: dctx, pos: st.risk * 10 });
      if (d.foul) {
        res.fouls[B.k]++;
        if (d.card) cardFor(B, def, d.card, minute, ev);
        if (dist < 30 && Math.random() < 0.45) { // free kick or penalty
          if (dist < 17 && Math.random() < 0.3) return doShot(A, B, bestShooter(A), null, 11, -1, minute, res, ev, 0, "pen");
          return doShot(A, B, bestShooter(A), null, dist + 4, -1, minute, res, ev, 0.2, "fk");
        }
        continue;
      }
      if (d.win === "def") { def._m.tk++; def._m.r += 0.1; carrier._m.r -= 0.04; return; }
      carrier._m.r += 0.05;
      if (choice.a === "pas" || choice.a === "one") {
        assist = carrier;
        carrier = pick(field.filter(function (p) { return p !== carrier; }), function (p) { var r = lineRole(p.pos); return r === "f" ? 3.5 : r === "m" ? 2 : 0.6; });
        dist -= 9 + Math.random() * 6;
      } else dist -= 7 + Math.random() * 6;
      if (dist < 24 && Math.random() < 0.55) break;
    }
    doShot(A, B, carrier, assist, Math.max(7, dist), -1, minute, res, ev, 0.15);
  }
  function bestShooter(side) {
    return side.on.filter(function (p) { return p.pos !== "GK"; }).sort(function (a, b) { return b.s.sho - a.s.sho; })[0];
  }
  function cardFor(side, p, card, minute, ev) {
    if (card === "y") { p._m.yc++; ev.push({ m: minute, t: "yc", side: side.k, p: p.id }); if (p._m.yc >= 2) card = "r"; }
    if (card === "r") {
      p._m.rc = 1; ev.push({ m: minute, t: "rc", side: side.k, p: p.id });
      var i = side.on.indexOf(p); if (i >= 0) side.on.splice(i, 1);
      p._m.r -= 1.5;
    }
  }
  function doShot(A, B, sh, assist, dist, sp, minute, res, ev, press, kind) {
    var k = B.on.filter(function (p) { return p.pos === "GK"; })[0] || B.on[0];
    var dist2 = kind === "pen" ? 11 : dist;
    var gsp = BD.aiKeeper(k, { dist: dist2, power: sh.s.sho });
    if (sp < 0 && sh.sp >= 0 && BD.SPEC[sh.sp].k === "shot" && sh.cond > 35 && Math.random() < 0.35) { sp = sh.sp; sh.cond -= BD.SP_COST; }
    if (gsp.sp >= 0) k.cond -= BD.SP_COST / 2;
    var r = BD.shot(sh, k, { dist: dist2, angle: kind === "pen" ? 0 : Math.random() * 0.6, press: press, sp: sp, gkAct: gsp.act, gsp: gsp.sp });
    if (kind === "pen") r = Math.random() < 0.78 ? { res: "goal" } : { res: "hold" };
    res.shots[A.k]++; sh._m.sh++;
    if (r.res !== "miss") res.on[A.k]++;
    if (r.res === "goal") {
      res.g[A.k]++; sh._m.g++; sh._m.r += 1.1;
      if (assist && assist !== sh) { assist._m.a++; assist._m.r += 0.6; }
      k._m.r -= 0.4;
      ev.push({ m: minute, t: "goal", side: A.k, p: sh.id, a: assist && assist !== sh ? assist.id : null, sp: sp, kind: kind || "" });
    } else if (r.res !== "miss") { k._m.r += 0.35; if (r.res === "parry" && Math.random() < 0.4) res.corner[A.k]++; }
  }
  // Play a whole match (or from minute m0 to 90 / 120). Returns result object.
  // home/away: side objects as above. opt: {cup (extra time + penalties), m0, state}
  function play(home, away, opt) {
    opt = opt || {};
    home.k = 0; away.k = 1;
    if (!opt.keep) { newStats(home); newStats(away); }
    var res = opt.res || { g: [0, 0], shots: [0, 0], on: [0, 0], fouls: [0, 0], corner: [0, 0], poss: [0, 0], ev: [], pen: null };
    var ev = res.ev, end = opt.m0 > 90 ? 120 : 90;
    for (var m = (opt.m0 || 0) + 1; m <= end; m++) {
      var sa = BD.STYLES[home.style] || BD.STYLES.bal, sb = BD.STYLES[away.style] || BD.STYLES.bal;
      var ma = mid(home) * (1 + sa.poss) * (1 + (home.homeAdv || 0.04)), mb = mid(away) * (1 + sb.poss);
      var pA = ma / (ma + mb);
      res.poss[0] += pA; res.poss[1] += 1 - pA;
      var att = Math.random() < pA ? home : away, def = att === home ? away : home;
      var rate = 0.72 * (BD.STYLES[att.style] || BD.STYLES.bal).tempo * (att.on.length / 11) * (1 + ((BD.STYLES[def.style] || BD.STYLES.bal).risk) * 0.5);
      if (Math.random() < rate) attack(att, def, m, res, ev);
      drain(home, 1, sa.press); drain(away, 1, sb.press);
      aiSubs(home, m, ev); aiSubs(away, m, ev);
      if (m === 90 && opt.cup && res.g[0] === res.g[1] && end === 90) end = 120;
    }
    if (opt.cup && res.g[0] === res.g[1]) res.pen = shootout(home, away);
    res.poss = [Math.round(res.poss[0] / (res.poss[0] + res.poss[1]) * 100), 0];
    res.poss[1] = 100 - res.poss[0];
    return finish(home, away, res);
  }
  function shootout(A, B) {
    var s = [0, 0], i, kA = gk(A), kB = gk(B);
    var ta = A.on.filter(function (p) { return p.pos !== "GK"; }).sort(function (a, b) { return b.s.sho - a.s.sho; });
    var tb = B.on.filter(function (p) { return p.pos !== "GK"; }).sort(function (a, b) { return b.s.sho - a.s.sho; });
    function kick(p, k) { var pr = 0.68 + (p.s.sho + p.s.com - k.s.ref - k.s.rea) / 400; return Math.random() < pr; }
    for (i = 0; i < 5; i++) {
      if (kick(ta[i % ta.length], kB)) s[0]++;
      if (kick(tb[i % tb.length], kA)) s[1]++;
    }
    while (s[0] === s[1]) { i++; if (kick(ta[i % ta.length], kB)) s[0]++; if (kick(tb[i % tb.length], kA)) s[1]++; if (i > 30) { s[0]++; } }
    return s;
  }
  function finish(home, away, res) {
    [home, away].forEach(function (side, k) {
      var conceded = res.g[1 - k];
      side.on.concat(side.bench).forEach(function (p) {
        if (!p._m || !p._m.min) return;
        if (["GK", "CB", "LB", "RB", "DM"].indexOf(p.pos) >= 0) p._m.r += conceded === 0 ? 0.6 : -0.2 * conceded;
        p._m.r += res.g[k] > res.g[1 - k] ? 0.3 : res.g[k] < res.g[1 - k] ? -0.2 : 0;
        p._m.r = Math.round(BD.clamp(p._m.r + (Math.random() - 0.5) * 0.6, 3, 10) * 10) / 10;
      });
    });
    var all = home.on.concat(home.bench, away.on, away.bench).filter(function (p) { return p._m && p._m.min; });
    res.motm = all.sort(function (a, b) { return b._m.r - a._m.r; })[0].id;
    return res;
  }
  return { play: play, newStats: newStats, finish: finish, shootout: shootout, lineRole: lineRole };
})();
