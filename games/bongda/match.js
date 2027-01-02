/* Tuyệt Chiêu Sân Cỏ – trận đấu trực tiếp: sân nhìn từ trên xuống, máy chạy chỗ, bảng lệnh kiểu Tsubasa.
 * Chế độ "ctrl": mình điều khiển người giữ bóng / người gần bóng; "auto": máy tự quyết hết. ES5. */
var BDM = (function () {
  "use strict";
  var PW = 105, PH = 68, GW = 7.32;
  var M = null; // current match
  var $ = function (id) { return document.getElementById(id); };
  function dist(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  var IMG = {};
  function img(n) { if (!IMG[n]) { IMG[n] = new Image(); IMG[n].src = "img/" + n + ".jpg"; } return IMG[n]; }

  // ------------------------------------------------------------ setup
  // opt: {home:{club, xi:[p], bench:[p], style, form, set, colors}, away:{...}, mode:"ctrl"|"auto", human:0|1|-1,
  //       half: minutes of real time per half, cup:bool, onEnd(res), names(p)->string, speed}
  function start(opt) {
    var cv = $("pitch");
    M = { opt: opt, cv: cv, ctx: cv.getContext("2d"), sides: [opt.home, opt.away], mode: opt.mode, human: opt.human,
      t: 0, minute: 0, half: 1, state: "kick", wait: 1.2, speed: opt.speed || 1, zoom: opt.zoom || 1,
      ball: { x: PW / 2, y: PH / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, last: 0 },
      P: [[], []], ctrl: null, keys: {}, duelCd: 0, aiT: 0, cam: { x: PW / 2, y: PH / 2 }, msg: "", msgT: 0, flight: null,
      res: { g: [0, 0], shots: [0, 0], on: [0, 0], fouls: [0, 0], corner: [0, 0], poss: [0, 0], ev: [], pen: null }, possT: [0, 0], kickTeam: 0, overlay: null };
    M.sides[0].k = 0; M.sides[1].k = 1;
    BDSIM.newStats(M.sides[0]); BDSIM.newStats(M.sides[1]);
    // away kit if colours are too close
    M.col = [opt.home.colors || ["#ffffff", "#000000"], opt.away.colors || ["#000000", "#ffffff"]];
    if (colorNear(M.col[0][0], M.col[1][0])) M.col[1] = [M.col[1][1] && !colorNear(M.col[1][1], M.col[0][0]) ? M.col[1][1] : (light(M.col[0][0]) ? "#1b1b1b" : "#f4f4f4"), M.col[1][0]];
    for (var k = 0; k < 2; k++) buildTeam(k);
    resetPositions(0);
    resize();
    M.last = Date.now();
    M.raf = requestAnimationFrame(loop);
    say("Bóng lăn! " + opt.homeName + " – " + opt.awayName);
  }
  function hex(c) { c = c.replace("#", ""); if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]; return [parseInt(c.substr(0, 2), 16), parseInt(c.substr(2, 2), 16), parseInt(c.substr(4, 2), 16)]; }
  function colorNear(a, b) { var x = hex(a), y = hex(b); return Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]) < 160; }
  function light(c) { var x = hex(c); return x[0] * 0.3 + x[1] * 0.59 + x[2] * 0.11 > 150; }
  function buildTeam(k) {
    var side = M.sides[k], slots = BD.FORM[side.form] || BD.FORM["4-4-2"];
    M.P[k] = side.on.map(function (p, i) {
      return { p: p, k: k, i: i, slot: slots[i] || slots[slots.length - 1], x: 0, y: 0, tx: 0, ty: 0, fx: k === 0 ? 1 : -1, fy: 0, stun: 0, dash: 0, engaged: false };
    });
  }
  function dirOf(k) { return k === 0 ? 1 : -1; }
  function home(o, k) { // formation spot in metres
    var s = o.slot, set = M.sides[k].set || {}, w = set.width === 0 ? 0.82 : set.width === 2 ? 1.14 : 1;
    var fx = s[1] / 100, x = k === 0 ? fx * PW * 0.92 + 2 : PW - (fx * PW * 0.92 + 2);
    var y = PH / 2 + (s[2] / 100 * PH - PH / 2) * w;
    return { x: x, y: y };
  }
  function resetPositions(kickTeam) {
    M.kickTeam = kickTeam;
    for (var k = 0; k < 2; k++) M.P[k].forEach(function (o) {
      var h = home(o, k), d = dirOf(k);
      // everyone in own half at kick-off
      var x = k === 0 ? Math.min(h.x * 0.55 + 2, PW / 2 - 1) : Math.max(PW - ((PW - h.x) * 0.55 + 2), PW / 2 + 1);
      var yy = h.y;
      if (k !== kickTeam) { var dx = x - PW / 2, dy = yy - PH / 2, dd = Math.sqrt(dx * dx + dy * dy); if (dd < 10) { x = PW / 2 + (k === 0 ? -1 : 1) * Math.sqrt(Math.max(0, 100 - dy * dy)); } }
      o.x = o.tx = x; o.y = o.ty = yy; o.stun = 0; o.dash = 0; o.fx = d; o.fy = 0;
    });
    var taker = nearestTo(M.P[kickTeam], { x: PW / 2, y: PH / 2 }, true);
    taker.x = PW / 2 - dirOf(kickTeam) * 0.8; taker.y = PH / 2;
    M.ball.x = PW / 2; M.ball.y = PH / 2; M.ball.z = 0; M.ball.vx = M.ball.vy = M.ball.vz = 0;
    give(taker);
    M.state = "kick"; M.wait = 1.0; M.flight = null; M.duelCd = 2.5;
  }
  function nearestTo(list, pt, fieldOnly) {
    var best = null, bd = 1e9;
    list.forEach(function (o) { if (fieldOnly && o.p.pos === "GK") return; var d = dist(o, pt); if (d < bd) { bd = d; best = o; } });
    return best;
  }
  function give(o) {
    M.ball.owner = o; M.ball.last = o.k; M.ball.vx = M.ball.vy = M.ball.vz = 0; M.ball.z = 0;
    o.engaged = false;
    M.aiT = 0.35 + Math.random() * 0.3;
    if (isHumanTeam(o.k)) M.ctrl = o;
  }
  function isHumanTeam(k) { return M.mode === "ctrl" && M.human === k; }

  // ------------------------------------------------------------ loop
  function loop() {
    if (!M) return;
    var now = Date.now(), dt = Math.min(0.05, (now - M.last) / 1000);
    M.last = now;
    if (!M.overlay && M.state !== "end") {
      var n = M.speed;
      for (var i = 0; i < n; i++) { step(dt); if (!M || M.overlay || M.state === "end") break; }
      if (!M) return;
    }
    draw();
    if (M) M.raf = requestAnimationFrame(loop);
  }
  function halfSecs() { return (M.opt.half || 3) * 60; }
  function step(dt) {
    M.t += dt;
    if (M.msgT > 0) M.msgT -= dt;
    if (M.state === "goal" || M.state === "kick" || M.state === "setpiece") {
      M.wait -= dt;
      if (M.wait > 0) { moveAll(dt, true); return; }
      if (M.state === "goal") { resetPositions(M.afterGoal); return; }
      if (M.state === "setpiece" && M.setpiece) { var sp = M.setpiece; M.setpiece = null; M.state = "play"; sp(); return; }
      M.state = "play";
    }
    if (M.state !== "play") return;
    // clock
    var total = M.half === 1 ? 45 : M.half === 2 ? 90 : M.half === 3 ? 105 : 120;
    var len = M.half <= 2 ? halfSecs() : halfSecs() / 3;
    M.minute = Math.min(total, M.minute + dt * (M.half <= 2 ? 45 : 15) / len);
    if (M.ball.owner) M.possT[M.ball.owner.k] += dt;
    tire(dt);
    if (M.minute >= total && !M.flight) { endHalf(); return; }
    M.duelCd -= dt;
    teamAI(dt);
    if (M.ball.owner) carrierLogic(dt);
    moveAll(dt, false);
    ballPhysics(dt);
    if (!M.ball.owner && !M.flight) loosePickup();
    if (M.ball.owner) duelCheck();
    outOfPlay();
  }
  function tire(dt) {
    var f = dt * 90 / (halfSecs() * 2);
    for (var k = 0; k < 2; k++) {
      var press = (BD.STYLES[M.sides[k].style] || BD.STYLES.bal).press;
      M.P[k].forEach(function (o) {
        var run = o.dash > 0 ? 2.2 : o.engaged ? 1.5 : 1;
        var c = (BD.persHas(o.p, "iron") ? 0.75 : 1) * (0.32 + press * 0.22) * (1.15 - o.p.s.sta / 200) * run;
        o.p.cond = Math.max(5, o.p.cond - c * f);
        o.p._m.min += f;
      });
    }
  }
  function endHalf() {
    if (M.half === 1) {
      M.half = 2; M.minute = 45;
      for (var k = 0; k < 2; k++) M.P[k].forEach(function (o) { o.p.cond = Math.min(100, o.p.cond + 8); });
      aiSubs();
      toast("Hết hiệp 1  " + M.res.g[0] + " – " + M.res.g[1]);
      resetPositions(1);
      return;
    }
    if (M.half === 2 && M.opt.cup && M.res.g[0] === M.res.g[1]) { M.half = 3; M.minute = 90; toast("Hiệp phụ!"); resetPositions(0); return; }
    if (M.half === 3) { M.half = 4; M.minute = 105; resetPositions(1); return; }
    if (M.opt.cup && M.res.g[0] === M.res.g[1]) M.res.pen = BDSIM.shootout(M.sides[0], M.sides[1]);
    finish();
  }
  function finish() {
    M.state = "end";
    var tot = M.possT[0] + M.possT[1] || 1;
    M.res.poss = [Math.round(M.possT[0] / tot * 100), 0]; M.res.poss[1] = 100 - M.res.poss[0];
    var res = BDSIM.finish(M.sides[0], M.sides[1], M.res);
    var cb = M.opt.onEnd;
    stop();
    if (cb) cb(res);
  }
  function stop() {
    if (!M) return;
    cancelAnimationFrame(M.raf);
    closeOverlay();
    M = null;
  }
  // simulate the rest of the match with the same rules
  function simulateRest() {
    var m0 = Math.floor(M.minute);
    closeOverlay();
    var res = BDSIM.play(M.sides[0], M.sides[1], { keep: true, res: M.res, m0: m0, cup: M.opt.cup });
    var cb = M.opt.onEnd;
    stop();
    if (cb) cb(res);
  }

  // ------------------------------------------------------------ team AI (positions)
  function teamAI(dt) {
    var b = M.ball, owner = b.owner, attK = owner ? owner.k : (b.last);
    for (var k = 0; k < 2; k++) {
      var st = BD.STYLES[M.sides[k].style] || BD.STYLES.bal, set = M.sides[k].set || {}, d = dirOf(k);
      var hasBall = owner && owner.k === k;
      var line = set.line === 0 ? -5 : set.line === 2 ? 5 : 0;
      var chasers = [];
      if (!hasBall) {
        var sorted = M.P[k].filter(function (o) { return o.p.pos !== "GK"; }).sort(function (a, c) { return dist(a, b) - dist(c, b); });
        chasers.push(sorted[0]);
        if (Math.random() < st.press * dt * 4 && sorted[1]) sorted[1]._press = 1.2;
        if (sorted[1] && sorted[1]._press > 0) chasers.push(sorted[1]);
      }
      M.P[k].forEach(function (o) {
        if (o._press > 0) o._press -= dt;
        if (o === M.ctrl && isHumanTeam(k) && (owner === o || anyKey())) { o.engaged = !hasBall && owner && dist(o, owner) < 4; return; }
        var h = home(o, k);
        if (o.p.pos === "GK") {
          var gx = k === 0 ? 2.5 : PW - 2.5;
          o.tx = gx + d * clamp(Math.abs(b.x - gx) * 0.06, 0, 4);
          o.ty = clamp(PH / 2 + (b.y - PH / 2) * 0.25, PH / 2 - 3, PH / 2 + 3);
          o.engaged = false;
          if (!owner && !M.flight && dist(o, b) < 14 && Math.abs(b.x - gx) < 16) { o.tx = b.x; o.ty = b.y; }
          return;
        }
        var shift = (b.x - PW / 2) * 0.5;
        var x = h.x + shift + d * (st.push * 0.6 + line) + d * (hasBall ? 7 : -4);
        var y = h.y + (b.y - PH / 2) * 0.3;
        if (hasBall && owner !== o) {
          var role = BDSIM.lineRole(o.p.pos);
          if (role === "f") x = Math.max(x * d, (b.x + d * 12) * d) * d;
          if (role === "m" && dist(o, owner) < 8) y += o.y < owner.y ? -6 : 6;
          // stay onside-ish: not past the last defender
          var lastDef = lastLine(1 - k);
          if ((x - lastDef) * d > -1) x = lastDef - d * 1;
        }
        o.engaged = false;
        if (chasers.indexOf(o) >= 0 && owner) { x = owner.x - d * 0.6; y = owner.y; o.engaged = true; }
        else if (chasers.indexOf(o) >= 0 && !owner) { x = b.x; y = b.y; }
        o.tx = clamp(x, 1, PW - 1); o.ty = clamp(y, 1, PH - 1);
      });
    }
  }
  function lastLine(k) { // x of the second-deepest player of team k
    var xs = M.P[k].map(function (o) { return o.x; }).sort(function (a, b) { return a - b; });
    return k === 0 ? xs[1] : xs[xs.length - 2];
  }
  function anyKey() { var K = M.keys; return K.l || K.r || K.u || K.d; }
  function speedOf(o) {
    var s = 5.2 + (BD.eff(o.p, "spd") - 50) * 0.055;
    if (o.dash > 0) s *= 1.25;
    if (o.stun > 0) s *= 0.25;
    return s;
  }
  function moveAll(dt, idle) {
    for (var k = 0; k < 2; k++) M.P[k].forEach(function (o) {
      if (o.stun > 0) o.stun -= dt;
      if (o.dash > 0) o.dash -= dt;
      var tx = o.tx, ty = o.ty, sp = speedOf(o) * (idle ? 0.6 : 1);
      if (!idle && o === M.ctrl && isHumanTeam(k)) {
        var K = M.keys, ix = (K.r ? 1 : 0) - (K.l ? 1 : 0), iy = (K.d ? 1 : 0) - (K.u ? 1 : 0);
        if (ix || iy) { var n = Math.sqrt(ix * ix + iy * iy); tx = o.x + ix / n * 5; ty = o.y + iy / n * 5; }
        else if (M.ball.owner === o) { tx = o.x; ty = o.y; }
      }
      if (M.ball.owner === o) sp *= 0.9 * (pressureOn(o) ? 0.88 : 1);
      var dx = tx - o.x, dy = ty - o.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d > 0.05) {
        var m = Math.min(d, sp * dt);
        o.x += dx / d * m; o.y += dy / d * m;
        if (d > 0.3) { o.fx = dx / d; o.fy = dy / d; }
      }
      o.x = clamp(o.x, 0.5, PW - 0.5); o.y = clamp(o.y, 0.5, PH - 0.5);
    });
  }
  function pressureOn(o) {
    var opp = M.P[1 - o.k];
    for (var i = 0; i < opp.length; i++) if (dist(opp[i], o) < 4) return true;
    return false;
  }

  // ------------------------------------------------------------ player with the ball
  function goalOf(k) { return { x: k === 0 ? PW : 0, y: PH / 2 }; }
  function carrierLogic(dt) {
    var o = M.ball.owner;
    if (isHumanTeam(o.k) && o === M.ctrl) return; // human decides (keys / menu / duel)
    M.aiT -= dt;
    var g = goalOf(o.k), d = dist(o, g);
    // dribble toward goal, away from the nearest defender
    var opp = nearestTo(M.P[1 - o.k], o), away = opp && dist(opp, o) < 6 ? { x: o.x - opp.x, y: o.y - opp.y } : { x: 0, y: 0 };
    var dx = g.x - o.x, dy = g.y - o.y, n = Math.sqrt(dx * dx + dy * dy) || 1;
    o.tx = o.x + dx / n * 4 + away.x * 0.4; o.ty = o.y + dy / n * 4 * 0.6 + away.y * 0.5;
    if (M.aiT > 0) return;
    M.aiT = 0.35 + Math.random() * 0.35;
    var st = BD.STYLES[M.sides[o.k].style] || BD.STYLES.bal;
    if (d < 24 && Math.random() < (d < 14 ? 0.7 : 0.35)) { doShot(o, -1, false); return; }
    var sp = o.p.sp >= 0 ? BD.SPEC[o.p.sp] : null;
    if (sp && sp.k === "shot" && o.p.cond > 35 && d < (sp.far ? 34 : 26) && Math.random() < 0.3) { doShot(o, o.p.sp, false); return; }
    var pressed = pressureOn(o);
    if (Math.random() < (pressed ? 0.55 : 0.28) * (st.poss > 0 ? 1.3 : 1) * (st.tempo > 1.1 ? 1.15 : 1)) {
      var t = bestPass(o);
      if (t) { doPass(o, t, false); return; }
    }
  }
  function bestPass(o, dirHint) {
    var best = null, bv = -1e9, d = dirOf(o.k);
    M.P[o.k].forEach(function (m) {
      if (m === o || m.p.pos === "GK" && (m.x - o.x) * d < 0 && Math.random() < 0.8) return;
      var L = dist(o, m);
      if (L < 4 || L > 40) return;
      var opp = nearestTo(M.P[1 - o.k], m), open = opp ? Math.min(8, dist(opp, m)) : 8;
      var v = (m.x - o.x) * d * 0.6 + open * 1.5 - L * 0.15;
      if (dirHint) { var hx = m.x - o.x, hy = m.y - o.y, hn = Math.sqrt(hx * hx + hy * hy) || 1; v += ((hx / hn) * dirHint.x + (hy / hn) * dirHint.y) * 12; }
      if (v > bv) { bv = v; best = m; }
    });
    return best;
  }
  // pass: check an interception along the line (same duel rule as the simulation)
  function doPass(o, t, oneTwo) {
    var opp = M.P[1 - o.k], cut = null, cd = 1e9;
    opp.forEach(function (q) {
      var d = segDist(o, t, q);
      if (d < 2.2 && dist(o, q) > 1 && dist(o, q) < dist(o, t) && d < cd) { cd = d; cut = q; }
    });
    o.p._m.r += 0.01;
    var target = t;
    if (cut) {
      var dc = M.mode === "auto" || !isHumanTeam(cut.k) ? BD.aiDefend(cut.p, "pas", {}) : { d: "int", sp: -1 };
      var r = BD.duel(o.p, cut.p, oneTwo ? "one" : "pas", "int", { dsp: -1, actx: ctxOf(o.k), dctx: ctxOf(cut.k), pos: (2.2 - cd) * -4 });
      if (r.win === "def") { target = cut; cut.p._m.tk++; say(name(cut) + " cắt bóng!"); }
    }
    kick(o, target, 0, oneTwo ? o : null);
  }
  function segDist(a, b, p) {
    var dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy || 1, t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / L, 0, 1);
    var x = a.x + t * dx, y = a.y + t * dy; return Math.sqrt((p.x - x) * (p.x - x) + (p.y - y) * (p.y - y));
  }
  function kick(o, t, lob, giveBackTo) {
    var b = M.ball, lead = { x: t.x + t.fx * 1.5, y: t.y + t.fy * 1.5 };
    var dx = lead.x - b.x, dy = lead.y - b.y, L = Math.sqrt(dx * dx + dy * dy) || 1, sp = clamp(10 + L * 0.5, 12, 26);
    b.owner = null; b.vx = dx / L * sp; b.vy = dy / L * sp; b.vz = lob ? 6 : 0; b.last = o.k;
    M.passTo = t; M.passFrom = o; M.oneTwo = giveBackTo;
    if (giveBackTo) { giveBackTo.dash = 1.6; giveBackTo.tx = o.x + dirOf(o.k) * 14; }
    o.stun = 0.15;
  }
  function ctxOf(k) { var side = M.sides[k]; return { lead: side.on.some(function (p) { return BD.persHas(p, "lead"); }), chem: side.chem || 0 }; }

  // ------------------------------------------------------------ shots
  function doShot(o, sp, humanAsk) {
    var g = goalOf(o.k), d = dist(o, g), ang = Math.abs(o.y - PH / 2) / Math.max(4, d);
    var k = M.P[1 - o.k].filter(function (q) { return q.p.pos === "GK"; })[0] || M.P[1 - o.k][0];
    var press = pressureOn(o) ? 0.5 : 0;
    if (sp >= 0) { o.p.cond -= BD.SP_COST; cutIn(BD.SPEC[sp], name(o)); }
    var go = function (gkAct, gsp) {
      if (gsp >= 0) { k.p.cond -= BD.SP_COST / 2; cutIn(BD.SPEC[gsp], name(k)); }
      var r = BD.shot(o.p, k.p, { dist: d, angle: Math.min(1, ang), press: press, sp: sp, gkAct: gkAct, gsp: gsp });
      M.res.shots[o.k]++; o.p._m.sh++;
      if (r.res !== "miss") M.res.on[o.k]++;
      flyShot(o, k, r.res, sp);
    };
    if (isHumanTeam(1 - o.k) && M.opt.askKeeper !== false && M.mode === "ctrl") {
      keeperMenu(o, k, d, function (act, gsp) { go(act, gsp); });
    } else { var a = BD.aiKeeper(k.p, { dist: d, power: o.p.s.sho }); go(a.act, a.sp); }
  }
  function flyShot(o, k, res, sp) {
    var b = M.ball, g = goalOf(o.k), side = Math.random() < 0.5 ? -1 : 1;
    var ty = res === "miss" ? PH / 2 + side * (GW / 2 + 1 + Math.random() * 4) : res === "goal" ? PH / 2 + side * Math.random() * (GW / 2 - 0.4) : k.y;
    var tx = res === "hold" || res === "parry" ? k.x : g.x + dirOf(o.k) * 1.2;
    b.owner = null; b.last = o.k;
    var dx = tx - b.x, dy = ty - b.y, L = Math.sqrt(dx * dx + dy * dy) || 1, v = sp >= 0 ? 34 : 27;
    b.vx = dx / L * v; b.vy = dy / L * v; b.vz = res === "miss" && Math.random() < 0.5 ? 4 : 1.2;
    M.flight = { res: res, shooter: o, keeper: k, tx: tx, ty: ty, sp: sp, t: L / v };
    if (sp >= 0) M.trail = { t: 0.9, col: ["#ff7a00", "#7fd4ff", "#fff", "#ff5cf0", "#d6f6ff", "#ffea00"][sp % 6] };
  }
  function shotLanded() {
    var f = M.flight, b = M.ball;
    M.flight = null;
    if (f.res === "goal") {
      var k = f.shooter.k;
      M.res.g[k]++; f.shooter.p._m.g++; f.shooter.p._m.r += 1.1;
      var asst = M.lastPasser && M.lastPasser.k === k && M.lastPasser !== f.shooter ? M.lastPasser : null;
      if (asst) { asst.p._m.a++; asst.p._m.r += 0.6; }
      f.keeper.p._m.r -= 0.4;
      M.res.ev.push({ m: Math.ceil(M.minute), t: "goal", side: k, p: f.shooter.p.id, a: asst ? asst.p.id : null, sp: f.sp, kind: "" });
      M.state = "goal"; M.wait = 2.6; M.afterGoal = 1 - k;
      goalFx(name(f.shooter));
      MP.play && MP.play("win");
      return;
    }
    if (f.res === "hold") { give(f.keeper); f.keeper.p._m.r += 0.35; say(name(f.keeper) + " bắt gọn!"); return; }
    if (f.res === "parry") {
      f.keeper.p._m.r += 0.35; say(name(f.keeper) + " đấm bóng ra!");
      b.vx = -dirOf(f.shooter.k) * (6 + Math.random() * 6); b.vy = (Math.random() - 0.5) * 16; b.vz = 3;
      return;
    }
    say("Bóng đi chệch cột dọc!");
    goalKick(1 - f.shooter.k);
  }
  // ------------------------------------------------------------ ball
  function ballPhysics(dt) {
    var b = M.ball;
    if (b.owner) {
      var o = b.owner; b.x = o.x + o.fx * 0.7; b.y = o.y + o.fy * 0.7; b.z = 0; return;
    }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= 14 * dt;
    if (b.z < 0) { b.z = 0; b.vz = Math.abs(b.vz) > 2 ? -b.vz * 0.35 : 0; }
    var fr = b.z > 0.2 ? 0.995 : 0.975;
    b.vx *= Math.pow(fr, dt * 60); b.vy *= Math.pow(fr, dt * 60);
    if (M.trail) { M.trail.t -= dt; if (M.trail.t <= 0) M.trail = null; }
    if (M.flight) {
      M.flight.t -= dt;
      if (M.flight.t <= 0) shotLanded();
    }
  }
  function loosePickup() {
    var b = M.ball, cand = [];
    if (b.z > 1.4) return;
    for (var k = 0; k < 2; k++) M.P[k].forEach(function (o) { if (o.stun <= 0 && dist(o, b) < (o.p.pos === "GK" ? 1.6 : 1.1)) cand.push(o); });
    if (!cand.length) return;
    var win = cand[0];
    if (cand.length > 1 && cand.some(function (o) { return o.k !== cand[0].k; })) {
      // contest for a loose ball: speed, strength, reactions
      var best = -1;
      cand.forEach(function (o) { var v = BD.eff(o.p, "spd") * 0.35 + BD.eff(o.p, "str") * 0.35 + BD.eff(o.p, "rea") * 0.3 + Math.random() * 18; if (v > best) { best = v; win = o; } });
    }
    if (M.passTo && win === M.passTo && M.passFrom) M.lastPasser = M.passFrom;
    else if (M.passFrom && win.k !== M.passFrom.k) M.lastPasser = null;
    if (M.oneTwo && win.k === M.oneTwo.k && win !== M.oneTwo) {
      var back = M.oneTwo; M.oneTwo = null; give(win);
      setTimeout(function () { if (M && M.ball.owner === win) doPass(win, back, false); }, 250);
      return;
    }
    M.passTo = null;
    give(win);
  }
  function outOfPlay() {
    var b = M.ball;
    if (M.flight) return;
    if (b.y < 0 || b.y > PH) { // throw-in
      var k = 1 - b.last, spot = { x: clamp(b.x, 2, PW - 2), y: b.y < 0 ? 0.6 : PH - 0.6 };
      restartAt(k, spot, "Ném biên");
      return;
    }
    if (b.x < 0 || b.x > PW) {
      var defK = b.x < 0 ? 0 : 1;
      if (b.last === defK) { corner(1 - defK, b.y < PH / 2); } else goalKick(defK);
    }
  }
  function restartAt(k, spot, why) {
    var t = nearestTo(M.P[k], spot, true);
    t.x = spot.x; t.y = spot.y;
    M.ball.x = spot.x; M.ball.y = spot.y; M.ball.vx = M.ball.vy = 0; M.ball.z = 0;
    give(t);
    M.state = "setpiece"; M.wait = 0.6; M.setpiece = null;
    if (why) say(why);
  }
  function goalKick(k) {
    var kp = M.P[k].filter(function (q) { return q.p.pos === "GK"; })[0];
    var spot = { x: k === 0 ? 5 : PW - 5, y: PH / 2 };
    if (kp) { kp.x = spot.x; kp.y = spot.y; M.ball.x = spot.x; M.ball.y = spot.y; M.ball.vx = M.ball.vy = 0; give(kp); M.state = "setpiece"; M.wait = 0.8; }
    else restartAt(k, spot, "");
  }
  function corner(k, top) {
    M.res.corner[k]++;
    var spot = { x: k === 0 ? PW - 0.5 : 0.5, y: top ? 0.5 : PH - 0.5 };
    var taker = nearestTo(M.P[k], spot, true);
    taker.x = spot.x; taker.y = spot.y; M.ball.x = spot.x; M.ball.y = spot.y; M.ball.vx = M.ball.vy = 0; give(taker);
    say("Phạt góc cho " + teamName(k));
    M.state = "setpiece"; M.wait = 1.0;
    M.setpiece = function () { cornerCross(taker); };
  }
  function cornerCross(taker) {
    var k = taker.k, box = { x: k === 0 ? PW - 9 : 9, y: PH / 2 };
    var att = M.P[k].filter(function (o) { return o !== taker && o.p.pos !== "GK"; }).sort(function (a, b) { return (b.p.s.hea + b.p.s.jmp) - (a.p.s.hea + a.p.s.jmp); })[0];
    var def = M.P[1 - k].filter(function (o) { return o.p.pos !== "GK"; }).sort(function (a, b) { return (b.p.s.hea + b.p.s.jmp) - (a.p.s.hea + a.p.s.jmp); })[0];
    if (!att || !def) return;
    att.x = box.x + (Math.random() - 0.5) * 4; att.y = box.y + (Math.random() - 0.5) * 10;
    def.x = att.x + dirOf(k) * 0.8; def.y = att.y;
    var hsp = att.p.sp >= 0 && BD.SPEC[att.p.sp].k === "hea" && att.p.cond > 35 ? att.p.sp : -1;
    // header duel: jumping + heading vs jumping + blocking
    var A = BD.eff(att.p, "hea") * 0.5 + BD.eff(att.p, "jmp") * 0.5 + (hsp >= 0 ? BD.SPEC[hsp].b : 0);
    var D = BD.eff(def.p, "hea") * 0.3 + BD.eff(def.p, "jmp") * 0.4 + BD.eff(def.p, "blk") * 0.3;
    var pr = clamp(1 / (1 + Math.exp(-((A - D) * 0.65 - 4) / 16)), 0.12, 0.8);
    kick(taker, att, true, null);
    M.lastPasser = taker;
    setTimeout(function () {
      if (!M) return;
      if (Math.random() < pr) {
        if (hsp >= 0) { att.p.cond -= BD.SP_COST; cutIn(BD.SPEC[hsp], name(att)); }
        M.ball.owner = null; M.ball.x = att.x; M.ball.y = att.y;
        var kp = M.P[1 - k].filter(function (q) { return q.p.pos === "GK"; })[0];
        var go = function (act, gsp) {
          var r = BD.shot(att.p, kp.p, { dist: dist(att, goalOf(k)), angle: 0.3, press: 0.4, sp: hsp, head: true, gkAct: act, gsp: gsp });
          M.res.shots[k]++; att.p._m.sh++; if (r.res !== "miss") M.res.on[k]++;
          flyShot(att, kp, r.res, hsp);
        };
        if (isHumanTeam(1 - k) && M.mode === "ctrl") keeperMenu(att, kp, 9, go); else { var a = BD.aiKeeper(kp.p, { dist: 9, power: att.p.s.hea }); go(a.act, a.sp); }
        say(name(att) + " bật cao đánh đầu!");
      } else { say(name(def) + " phá bóng!"); def.p._m.tk++; M.ball.vx = -dirOf(k) * 14; M.ball.vy = (Math.random() - 0.5) * 12; M.ball.vz = 4; M.ball.last = 1 - k; }
    }, 650);
  }
  function foul(att, def, card) {
    M.res.fouls[def.k]++;
    if (card) {
      var side = M.sides[def.k];
      if (card === "y") { def.p._m.yc++; M.res.ev.push({ m: Math.ceil(M.minute), t: "yc", side: def.k, p: def.p.id }); if (def.p._m.yc >= 2) card = "r"; toast("🟨 " + name(def)); }
      if (card === "r") {
        def.p._m.rc = 1; M.res.ev.push({ m: Math.ceil(M.minute), t: "rc", side: def.k, p: def.p.id }); toast("🟥 Thẻ đỏ! " + name(def));
        var i = side.on.indexOf(def.p); if (i >= 0) side.on.splice(i, 1);
        M.P[def.k].splice(M.P[def.k].indexOf(def), 1);
        if (M.ctrl === def) M.ctrl = null;
      }
    }
    var k = att.k, g = goalOf(k), d = dist(att, g), inBox = Math.abs(att.x - g.x) < 16.5 && Math.abs(att.y - PH / 2) < 20;
    if (inBox) { penalty(att); return; }
    if (d < 30) { freeKick(att, d); return; }
    restartAt(k, { x: att.x, y: att.y }, "Phạm lỗi! Đá phạt cho " + teamName(k));
  }
  function penalty(att) {
    var k = att.k, spot = { x: k === 0 ? PW - 11 : 11, y: PH / 2 };
    var taker = M.P[k].filter(function (o) { return o.p.pos !== "GK"; }).sort(function (a, b) { return b.p.s.sho + b.p.s.com - a.p.s.sho - a.p.s.com; })[0];
    taker.x = spot.x - dirOf(k) * 0.6; taker.y = spot.y; M.ball.x = spot.x; M.ball.y = spot.y; give(taker);
    toast("⚠ PENALTY!");
    M.state = "setpiece"; M.wait = 1.4;
    M.setpiece = function () {
      var kp = M.P[1 - k].filter(function (q) { return q.p.pos === "GK"; })[0];
      var go = function () { var r = Math.random() < 0.6 + (taker.p.s.sho + taker.p.s.com - kp.p.s.ref - kp.p.s.rea) / 500 ? "goal" : (Math.random() < 0.6 ? "hold" : "miss"); M.res.shots[k]++; if (r !== "miss") M.res.on[k]++; flyShot(taker, kp, r, -1); };
      go();
    };
  }
  function freeKick(att, d) {
    var k = att.k, spot = { x: att.x, y: att.y };
    var taker = M.P[k].filter(function (o) { return o.p.pos !== "GK"; }).sort(function (a, b) { return b.p.s.sho + b.p.s.pas - a.p.s.sho - a.p.s.pas; })[0];
    taker.x = spot.x - dirOf(k) * 0.6; taker.y = spot.y; M.ball.x = spot.x; M.ball.y = spot.y; give(taker);
    say("Đá phạt trực tiếp! " + name(taker) + " đặt bóng");
    M.state = "setpiece"; M.wait = 1.2;
    M.setpiece = function () {
      if (isHumanTeam(k)) { M.ctrl = taker; openMenu("fk"); return; }
      if (d < 27 && Math.random() < 0.7) doShot(taker, -1, false); else { var t = bestPass(taker); if (t) doPass(taker, t, false); }
    };
  }

  // ------------------------------------------------------------ duels
  function duelCheck() {
    var o = M.ball.owner;
    if (M.duelCd > 0 || M.state !== "play") return;
    var opp = M.P[1 - o.k], def = null;
    for (var i = 0; i < opp.length; i++) if (opp[i].engaged && opp[i].stun <= 0 && dist(opp[i], o) < 1.7) { def = opp[i]; break; }
    if (!def) return;
    M.duelCd = 1.6;
    var humanAtt = isHumanTeam(o.k) && o === M.ctrl, humanDef = isHumanTeam(def.k) && def === M.ctrl;
    if (humanAtt) { openDuel(o, def, "att"); return; }
    if (humanDef) { openDuel(o, def, "def"); return; }
    resolveDuel(o, def, null, null);
  }
  // a: {a, sp}  d: {d, sp}; missing side = AI choice
  function resolveDuel(o, def, a, d) {
    var dGoal = dist(o, goalOf(o.k));
    a = a || BD.aiAttack(o.p, { dist: dGoal, canPass: !!bestPass(o), mate: true, wing: ["LW", "RW"].indexOf(o.p.pos) >= 0 });
    d = d || BD.aiDefend(def.p, a.a, { press: (BD.STYLES[M.sides[def.k].style] || BD.STYLES.bal).press > 0.6 });
    if (a.sp >= 0) { o.p.cond -= BD.SP_COST; cutIn(BD.SPEC[a.sp], name(o)); }
    if (d.sp >= 0) { def.p.cond -= BD.SP_COST; cutIn(BD.SPEC[d.sp], name(def)); }
    if (a.a === "sho") {
      var r0 = BD.duel(o.p, def.p, "sho", d.d, { sp: -1, dsp: d.sp, actx: ctxOf(o.k), dctx: ctxOf(def.k) });
      if (r0.win === "def") { say(name(def) + " chặn cú sút!"); def.p._m.tk++; looseAt(o, def); return; }
      doShot(o, a.sp, false);
      return;
    }
    var r = BD.duel(o.p, def.p, a.a, d.d, { sp: a.sp, dsp: d.sp, actx: ctxOf(o.k), dctx: ctxOf(def.k) });
    var an = BD.ATT[a.a], dn = BD.DEF[d.d];
    if (r.foul) { def.stun = 1; say(name(def) + " phạm lỗi với " + name(o) + "!"); foul(o, def, r.card); return; }
    if (r.win === "att") {
      o.p._m.r += 0.05;
      if (a.a === "dri") { def.stun = 1.4; o.dash = 0.9; say(name(o) + " " + an.toLowerCase() + " qua " + name(def) + "!"); }
      else { def.stun = 0.8; var t = bestPass(o); if (t) doPass(o, t, a.a === "one"); say(name(o) + " " + an.toLowerCase() + " thoát pressing"); }
    } else {
      def.p._m.tk++; def.p._m.r += 0.1; o.stun = 0.9;
      say(name(def) + " " + dn.toLowerCase() + " thành công!");
      if (d.d === "blk") looseAt(o, def); else give(def);
    }
  }
  function looseAt(o, def) {
    var b = M.ball; b.owner = null; b.vx = (def.x - o.x) * 3 + (Math.random() - 0.5) * 6; b.vy = (Math.random() - 0.5) * 8; b.vz = 1; b.last = def.k;
    o.stun = 0.5;
  }

  // ------------------------------------------------------------ human input
  function setKeys(K) { if (M) M.keys = K; }
  // quick actions from keys / touch buttons
  function action(kind) {
    if (!M || M.overlay || M.state !== "play") return;
    var o = M.ball.owner;
    if (M.mode !== "ctrl") return;
    if (o && isHumanTeam(o.k) && o === M.ctrl) {
      var hint = { x: (M.keys.r ? 1 : 0) - (M.keys.l ? 1 : 0), y: (M.keys.d ? 1 : 0) - (M.keys.u ? 1 : 0) };
      if (!hint.x && !hint.y) hint = { x: dirOf(o.k), y: 0 };
      if (kind === "pas") { var t = bestPass(o, hint); if (t) doPass(o, t, false); }
      else if (kind === "sho") doShot(o, -1, false);
      else if (kind === "dri") { o.dash = 1.1; }
      return;
    }
    if (!isHumanTeam(M.human)) return;
    // defending: switch player / tackle
    var car = M.ball.owner;
    if (kind === "pas") { switchPlayer(); return; }
    if (car && M.ctrl && dist(M.ctrl, car) < 2.6) { M.duelCd = 1.6; openDuel(car, M.ctrl, "def", kind === "sho" ? "tac" : "blk"); }
    else if (M.ctrl) M.ctrl.dash = 0.8;
  }
  function switchPlayer() {
    if (!M || !isHumanTeam(M.human)) return;
    var list = M.P[M.human].filter(function (o) { return o.p.pos !== "GK" && o !== M.ctrl; });
    var n = nearestTo(list, M.ball);
    if (n) M.ctrl = n;
  }
  function okPressed() {
    if (!M || M.overlay) return;
    if (M.state !== "play") return;
    var o = M.ball.owner;
    if (M.mode === "ctrl" && o && isHumanTeam(o.k) && o === M.ctrl) { openMenu("att"); return; }
    if (M.mode === "ctrl" && isHumanTeam(M.human)) {
      if (o && M.ctrl && dist(M.ctrl, o) < 2.6) { M.duelCd = 1.6; openDuel(o, M.ctrl, "def"); return; }
      switchPlayer(); return;
    }
    pauseMenu();
  }
  function keepControl() {
    // when the human team is defending, keep the nearest player selected (unless the player is steering)
    if (!M || !isHumanTeam(M.human)) return;
    var o = M.ball.owner;
    if (o && o.k === M.human) { M.ctrl = o; return; }
    if (!M.ctrl || (!anyKey() && dist(M.ctrl, M.ball) > 12)) switchPlayer();
  }
  setInterval(function () { if (M && M.state === "play" && !M.overlay) keepControl(); }, 400);

  // ------------------------------------------------------------ overlays (command menu, keeper, cut-in)
  function closeOverlay() { var ov = $("mOverlay"); if (ov) { ov.style.display = "none"; ov.innerHTML = ""; } if (M) M.overlay = null; }
  function card(o) {
    var p = o.p, sp = p.sp >= 0 ? BD.SPEC[p.sp] : null;
    return '<div class="dcard"><img src="img/' + p.face + '.jpg"><div><b>' + MP.esc(name(o)) + "</b><small>" + p.pos + " · " + p.ovr + "</small>" +
      '<div class="bar"><i style="width:' + Math.round(p.cond) + '%"></i></div><small>Thể lực ' + Math.round(p.cond) + "%" + (sp ? " · ✨ " + sp.n : "") + "</small></div></div>";
  }
  function statLine(p, keys) { return keys.map(function (k) { return BD.STN[k] + " " + p.s[k]; }).join(" · "); }
  function showOverlay(html, opts, onPick, isPause) {
    var ov = $("mOverlay");
    M.overlay = { pick: onPick, pause: !!isPause };
    ov.innerHTML = html + '<div class="dopts">' + opts.map(function (x, i) {
      return '<div class="btn dopt' + (x.off ? " off" : "") + '" data-act="mPick" data-i="' + i + '"><b>' + x.n + "</b><small>" + x.d + "</small></div>";
    }).join("") + "</div>";
    ov.style.display = "flex";
    M.overlay.opts = opts;
    var first = ov.querySelector(".dopt:not(.off)") || ov.querySelector(".dopt");
    if (first) MP.setFocus(first);
  }
  function pick(i) {
    if (!M || !M.overlay) return;
    var x = M.overlay.opts[i];
    if (!x || x.off) { toast(x && x.why ? x.why : "Chưa dùng được"); return; }
    var cb = M.overlay.pick;
    closeOverlay();
    cb(x.v);
  }
  function spOk(o, kind, d) {
    var p = o.p; if (p.sp < 0) return null;
    var S = BD.SPEC[p.sp]; if (S.k !== kind) return null;
    if (p.cond < BD.SP_COST + 5) return { S: S, off: true, why: "Không đủ thể lực để tung tuyệt chiêu" };
    if (kind === "shot" && d > (S.far ? 36 : 28)) return { S: S, off: true, why: "Quá xa để tung " + S.n };
    return { S: S };
  }
  function openDuel(o, def, side, quick) {
    var dGoal = dist(o, goalOf(o.k));
    var head = '<div class="dhead">⚔ ĐỐI ĐẦU</div><div class="dcards">' + card(o) + '<div class="vs">VS</div>' + card(def) + "</div>" +
      '<div class="dstat">' + statLine(o.p, ["dri", "spd", "pas", "sho"]) + "<br>" + statLine(def.p, ["tac", "int", "blk"]) + "</div>";
    if (side === "att") {
      var sp1 = spOk(o, "shot", dGoal), sp2 = spOk(o, "dri", dGoal), opts = [
        { n: "💨 Lừa bóng", d: "Khắc chế bằng kỹ thuật và tốc độ.", v: { a: "dri", sp: -1 } },
        { n: "🎯 Chuyền", d: "Tránh đối đầu, tìm đồng đội thuận lợi.", v: { a: "pas", sp: -1 } },
        { n: "🥅 Sút ngay", d: dGoal < 30 ? "Tận dụng khoảng trống trước khi bị áp sát." : "Hơi xa (" + Math.round(dGoal) + "m).", v: { a: "sho", sp: -1 } },
        { n: "🔁 Phối hợp 1-2", d: "Chuyền rồi băng lên nhận lại.", v: { a: "one", sp: -1 } },
      ];
      var sp = sp1 || sp2;
      if (sp) opts.push({ n: "✨ " + sp.S.n, d: "Tuyệt chiêu! Tốn " + BD.SP_COST + "% thể lực.", v: { a: sp.S.k === "shot" ? "sho" : "dri", sp: o.p.sp }, off: sp.off, why: sp.why });
      M.pausedBy = "duel";
      showOverlay(head, opts, function (v) { resolveDuel(o, def, v, null); });
    } else {
      var sd = spOk(def, "tac", 0) || spOk(def, "blk", 0), opts2 = [
        { n: "🦵 Xoạc bóng", d: "Đoạt bóng mạnh, sai thời điểm dễ phạm lỗi.", v: { d: "tac", sp: -1 } },
        { n: "✋ Cắt bóng", d: "Hiệu quả khi đọc đúng hướng chuyền.", v: { d: "int", sp: -1 } },
        { n: "🧱 Chặn / áp sát", d: "Đứng chắn, hợp để chặn sút và lừa bóng.", v: { d: "blk", sp: -1 } },
      ];
      if (sd) opts2.push({ n: "✨ " + sd.S.n, d: "Tuyệt chiêu phòng ngự!", v: { d: sd.S.k === "tac" ? "tac" : "blk", sp: def.p.sp }, off: sd.off, why: sd.why });
      if (quick) { resolveDuel(o, def, null, { d: quick, sp: -1 }); return; }
      showOverlay(head, opts2, function (v) { resolveDuel(o, def, null, v); });
    }
  }
  function openMenu(kind) {
    var o = M.ctrl; if (!o || M.ball.owner !== o) return;
    var dGoal = dist(o, goalOf(o.k)), sp = spOk(o, "shot", dGoal) || spOk(o, "dri", dGoal);
    var head = '<div class="dhead">' + (kind === "fk" ? "🎯 ĐÁ PHẠT" : "⚽ CHỌN LỆNH") + '</div><div class="dcards">' + card(o) + "</div>";
    var opts = [
      { n: "🎯 Chuyền", d: "Chuyền cho đồng đội thoáng nhất.", v: "pas" },
      { n: "🥅 Sút", d: "Cách khung thành " + Math.round(dGoal) + "m.", v: "sho" },
    ];
    if (kind !== "fk") opts.push({ n: "💨 Lừa bóng", d: "Tăng tốc dẫn bóng.", v: "dri" }, { n: "🔁 Phối hợp 1-2", d: "Chuyền rồi băng lên.", v: "one" });
    if (sp && sp.S.k === "shot") opts.push({ n: "✨ " + sp.S.n, d: "Tuyệt chiêu! Tốn " + BD.SP_COST + "% thể lực.", v: "sp", off: sp.off, why: sp.why });
    opts.push({ n: "⏸ Tạm dừng", d: "Thay người, chiến thuật, tốc độ.", v: "pause" });
    showOverlay(head, opts, function (v) {
      if (v === "pas") { var t = bestPass(o); if (t) doPass(o, t, false); }
      else if (v === "sho") doShot(o, -1, false);
      else if (v === "dri") o.dash = 1.2;
      else if (v === "one") { var t2 = bestPass(o); if (t2) doPass(o, t2, true); }
      else if (v === "sp") doShot(o, o.p.sp, false);
      else if (v === "pause") pauseMenu();
    });
  }
  function keeperMenu(sh, kp, d, cb) {
    var spk = kp.p.sp >= 0 && BD.SPEC[kp.p.sp].k === "gk" ? BD.SPEC[kp.p.sp] : null;
    var head = '<div class="dhead">🧤 THỦ MÔN</div><div class="dcards">' + card(sh) + '<div class="vs">VS</div>' + card(kp) + "</div>";
    var opts = [
      { n: "🧤 Bắt bóng", d: "Chắc chắn với cú sút vừa sức.", v: ["cat", -1] },
      { n: "👊 Đấm bóng", d: "An toàn với cú sút mạnh.", v: ["pun", -1] },
      { n: "🏃 Lao ra", d: d < 14 ? "Áp sát khi tiền đạo đã vào gần." : "Tiền đạo còn xa, lao ra rất mạo hiểm.", v: ["rush", -1] },
    ];
    if (spk) opts.push({ n: "✨ " + spk.n, d: "Tuyệt chiêu thủ môn!", v: [spk.id === 16 ? "pun" : "cat", spk.id], off: kp.p.cond < 20, why: "Không đủ thể lực" });
    showOverlay(head, opts, function (v) { cb(v[0], v[1]); });
  }
  function cutIn(S, who) {
    var el = $("cutin");
    if (!el || (M && M.opt.noFx)) return;
    el.innerHTML = '<div class="cbg" style="background-image:url(img/fx_' + S.fx + '.jpg)"></div><img src="img/' + S.img + '.jpg"><div class="ctx"><small>' + MP.esc(who) + "</small>" + MP.esc(S.n) + "!</div>";
    el.className = "show";
    clearTimeout(cutIn.t);
    cutIn.t = setTimeout(function () { el.className = ""; }, 1300);
    MP.play && MP.play("select");
  }
  function goalFx(who) {
    var el = $("cutin");
    if (!el) return;
    el.innerHTML = '<div class="cbg" style="background-image:url(img/fx_2.jpg)"></div><div class="ctx goal">VÀO!!!<small>' + MP.esc(who) + "</small></div>";
    el.className = "show";
    clearTimeout(cutIn.t);
    cutIn.t = setTimeout(function () { el.className = ""; }, 1800);
  }
  function say(t) { if (M) { M.msg = t; M.msgT = 2.4; } }
  function toast(t) { MP.toast(t, 1800); }
  function name(o) { return M.opt.names ? M.opt.names(o.p) : o.p.n; }
  function teamName(k) { return k === 0 ? M.opt.homeName : M.opt.awayName; }

  // ------------------------------------------------------------ pause menu (subs, tactics, speed)
  function pauseMenu() {
    if (!M) return;
    var prevOverlay = M.overlay;
    M.overlay = { pick: null, pause: true };
    var hk = M.human >= 0 ? M.human : 0;
    var html = '<div class="dhead">⏸ TẠM DỪNG · ' + Math.floor(M.minute) + "'</div>";
    var opts = [
      { n: "▶ Đá tiếp", d: "", v: "go" },
      { n: M.mode === "ctrl" ? "🤖 Chuyển sang Tự động" : "🎮 Chuyển sang Điều khiển", d: M.mode === "ctrl" ? "Máy tự chọn lệnh và quyết định." : "Mình điều khiển và chọn lệnh.", v: "mode", off: M.human < 0, why: "Trận này không có đội của bạn" },
      { n: "🔁 Thay người", d: "Còn " + (5 - (M.sides[hk].subs || 0)) + " lượt.", v: "sub", off: M.human < 0 },
      { n: "📋 Lối đá: " + (BD.STYLES[M.sides[hk].style] || BD.STYLES.bal).n, d: "Đổi lối đá ngay trong trận.", v: "style", off: M.human < 0 },
      { n: "⏩ Tốc độ x" + M.speed, d: "Nhanh hơn / chậm lại.", v: "speed" },
      { n: "🔍 Góc nhìn: " + ["Gần", "Vừa", "Xa"][M.zoom], d: "", v: "zoom" },
      { n: "⚡ Mô phỏng phần còn lại", d: "Tính nhanh kết quả, cùng luật như đá thật.", v: "sim" },
    ];
    showOverlay(html, opts, function (v) {
      if (v === "go") return;
      if (v === "mode") { M.mode = M.mode === "ctrl" ? "auto" : "ctrl"; toast(M.mode === "ctrl" ? "🎮 Điều khiển" : "🤖 Tự động"); if (M.opt.onMode) M.opt.onMode(M.mode); }
      if (v === "sub") { subMenu(hk); return; }
      if (v === "style") { var ks = Object.keys(BD.STYLES), i = ks.indexOf(M.sides[hk].style); M.sides[hk].style = ks[(i + 1) % ks.length]; pauseMenu(); return; }
      if (v === "speed") { M.speed = M.speed >= 4 ? 1 : M.speed * 2; pauseMenu(); return; }
      if (v === "zoom") { M.zoom = (M.zoom + 1) % 3; pauseMenu(); return; }
      if (v === "sim") simulateRest();
    }, true);
  }
  function subMenu(k) {
    var side = M.sides[k];
    if ((side.subs || 0) >= 5) { toast("Hết lượt thay người"); pauseMenu(); return; }
    var on = M.P[k].slice().sort(function (a, b) { return a.p.cond - b.p.cond; });
    var html = '<div class="dhead">🔁 Chọn người ra sân</div>';
    showOverlay(html, on.map(function (o) { return { n: (o.p.pos) + " " + MP.esc(name(o)), d: "Thể lực " + Math.round(o.p.cond) + "% · " + o.p.ovr, v: o }; }).concat([{ n: "↩ Quay lại", d: "", v: null }]), function (out) {
      if (!out) { pauseMenu(); return; }
      var bench = side.bench.filter(function (p) { return !p._on && !p._off && !p._m.rc; });
      showOverlay('<div class="dhead">🔁 ' + MP.esc(name(out)) + " ra · chọn người vào</div>", bench.map(function (p) {
        return { n: p.pos + " " + MP.esc(M.opt.names ? M.opt.names(p) : p.n), d: "Hợp vị trí " + out.p.pos + ": " + BD.ovrAt(p, out.p.pos) + " · thể lực " + Math.round(p.cond) + "%", v: p };
      }).concat([{ n: "↩ Quay lại", d: "", v: null }]), function (inn) {
        if (!inn) { pauseMenu(); return; }
        doSub(k, out, inn);
      }, true);
    }, true);
  }
  function doSub(k, out, innP) {
    var side = M.sides[k];
    var i = side.on.indexOf(out.p);
    side.on[i] = innP; out.p._off = 1; innP._on = 1; side.subs = (side.subs || 0) + 1;
    M.res.ev.push({ m: Math.ceil(M.minute), t: "sub", side: k, out: out.p.id, inn: innP.id });
    var o = { p: innP, k: k, i: out.i, slot: out.slot, x: out.x, y: out.y, tx: out.tx, ty: out.ty, fx: out.fx, fy: out.fy, stun: 0, dash: 0, engaged: false };
    M.P[k][M.P[k].indexOf(out)] = o;
    if (M.ball.owner === out) give(o);
    if (M.ctrl === out) M.ctrl = o;
    toast("🔁 " + name(o) + " vào sân");
  }
  function aiSubs() {
    for (var k = 0; k < 2; k++) {
      if (isHumanTeam(k) || M.human === k) continue;
      var side = M.sides[k];
      var tired = M.P[k].filter(function (o) { return o.p.pos !== "GK" && o.p.cond < 60; }).sort(function (a, b) { return a.p.cond - b.p.cond; });
      tired.slice(0, 2).forEach(function (o) {
        if ((side.subs || 0) >= 5) return;
        var b = side.bench.filter(function (p) { return !p._on && !p._off && p.pos !== "GK"; }).sort(function (x, y) { return BD.ovrAt(y, o.p.pos) - BD.ovrAt(x, o.p.pos); })[0];
        if (b) doSub(k, o, b);
      });
    }
  }

  // ------------------------------------------------------------ drawing
  function resize() {
    if (!M) return;
    var cv = M.cv, r = cv.parentNode.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    cv.style.width = r.width + "px"; cv.style.height = r.height + "px";
    M.dpr = dpr;
  }
  window.addEventListener("resize", function () { resize(); });
  function draw() {
    if (!M) return;
    var c = M.ctx, W = M.cv.width, H = M.cv.height, b = M.ball;
    var s = Math.min(W, H * 1.78) / [30, 42, 62][M.zoom], viewW = W / s, viewH = H / s;
    // camera follows the ball
    M.cam.x += (b.x - M.cam.x) * 0.12; M.cam.y += (b.y - M.cam.y) * 0.12;
    var cx = viewW >= PW + 10 ? PW / 2 : clamp(M.cam.x, viewW / 2 - 5, PW - viewW / 2 + 5);
    var cy = viewH >= PH + 8 ? PH / 2 : clamp(M.cam.y, viewH / 2 - 4, PH - viewH / 2 + 4);
    var ox = W / 2 - cx * s, oy = H / 2 - cy * s;
    function X(x) { return ox + x * s; } function Y(y) { return oy + y * s; }
    // grass
    c.fillStyle = "#2f8f3a"; c.fillRect(0, 0, W, H);
    for (var i = -2; i < 14; i++) { c.fillStyle = i % 2 ? "#2b8535" : "#34983f"; c.fillRect(X(i * 9), Y(-6), 9 * s, (PH + 12) * s); }
    // lines
    c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = Math.max(1.5, s * 0.14);
    c.strokeRect(X(0), Y(0), PW * s, PH * s);
    line(c, X(PW / 2), Y(0), X(PW / 2), Y(PH));
    circle(c, X(PW / 2), Y(PH / 2), 9.15 * s, false);
    [0, 1].forEach(function (k) {
      var x0 = k === 0 ? 0 : PW, d = k === 0 ? 1 : -1;
      c.strokeRect(X(Math.min(x0, x0 + d * 16.5)), Y(PH / 2 - 20.16), 16.5 * s, 40.32 * s);
      c.strokeRect(X(Math.min(x0, x0 + d * 5.5)), Y(PH / 2 - 9.16), 5.5 * s, 18.32 * s);
      c.fillStyle = "#fff"; c.beginPath(); c.arc(X(x0 + d * 11), Y(PH / 2), Math.max(2, s * 0.25), 0, 7); c.fill();
      // goal
      c.fillStyle = "rgba(255,255,255,.25)"; c.fillRect(X(Math.min(x0, x0 + d * -2)), Y(PH / 2 - GW / 2), 2 * s, GW * s);
      c.strokeStyle = "#fff"; c.strokeRect(X(Math.min(x0, x0 + d * -2)), Y(PH / 2 - GW / 2), 2 * s, GW * s);
      c.strokeStyle = "rgba(255,255,255,.85)";
    });
    // players
    var all = M.P[0].concat(M.P[1]).sort(function (a, bb) { return a.y - bb.y; });
    all.forEach(function (o) {
      var px = X(o.x), py = Y(o.y), r = 0.78 * s;
      c.fillStyle = "rgba(0,0,0,.25)"; c.beginPath(); c.ellipse ? c.ellipse(px + r * 0.2, py + r * 0.7, r, r * 0.45, 0, 0, 7) : c.arc(px, py + r * 0.6, r, 0, 7); c.fill();
      var col = M.col[o.k], shirt = o.p.pos === "GK" ? (o.k === 0 ? "#2ecc71" : "#f1c40f") : col[0];
      c.fillStyle = shirt; c.beginPath(); c.arc(px, py, r, 0, 7); c.fill();
      c.lineWidth = Math.max(1, s * 0.1); c.strokeStyle = light(shirt) ? "#333" : "#fff"; c.stroke();
      c.fillStyle = "#f0c79a"; c.beginPath(); c.arc(px + o.fx * r * 0.45, py + o.fy * r * 0.45, r * 0.42, 0, 7); c.fill();
      if (s > 9) { c.fillStyle = light(shirt) ? "#111" : "#fff"; c.font = "bold " + Math.round(r * 0.9) + "px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(o.p.num || "", px - o.fx * r * 0.25, py - o.fy * r * 0.25 + 1); }
      if (o.stun > 0) { c.fillStyle = "#ffe14d"; c.font = Math.round(r) + "px sans-serif"; c.fillText("💫", px, py - r * 1.6); }
      if (o === M.ctrl && M.mode === "ctrl") {
        c.strokeStyle = "#ffe14d"; c.lineWidth = Math.max(2, s * 0.16); c.beginPath(); c.arc(px, py, r * 1.45, 0, 7); c.stroke();
        c.fillStyle = "#ffe14d"; c.beginPath(); c.moveTo(px, py - r * 2.3); c.lineTo(px - r * 0.5, py - r * 3); c.lineTo(px + r * 0.5, py - r * 3); c.fill();
      }
      if (o === b.owner && s > 14) { c.font = "bold " + Math.round(Math.max(11, r * 0.75)) + "px sans-serif"; c.textAlign = "center"; c.lineWidth = 3; c.strokeStyle = "rgba(0,0,0,.7)"; var nn = name(o); nn = nn.split(" ").pop(); c.strokeText(nn, px, py + r * 2.1); c.fillStyle = "#fff"; c.fillText(nn, px, py + r * 2.1); }
      if (o.p.sp >= 0 && s > 9 && o === b.owner) { c.fillStyle = "#fff"; c.font = Math.round(r * 0.9) + "px sans-serif"; c.fillText("✨", px + r, py - r); }
    });
    // ball
    var bx = X(b.x), by = Y(b.y), br = Math.max(3, 0.36 * s);
    if (M.trail) { c.strokeStyle = M.trail.col; c.globalAlpha = 0.7; c.lineWidth = br * 1.6; c.beginPath(); c.moveTo(bx, by - b.z * s * 0.5); c.lineTo(bx - b.vx * s * 0.12, by - b.vy * s * 0.12); c.stroke(); c.globalAlpha = 1; }
    c.fillStyle = "rgba(0,0,0,.3)"; c.beginPath(); c.arc(bx + b.z * s * 0.2, by + br * 0.4, br, 0, 7); c.fill();
    c.fillStyle = "#fff"; c.beginPath(); c.arc(bx, by - b.z * s * 0.5, br, 0, 7); c.fill();
    c.fillStyle = "#222"; c.beginPath(); c.arc(bx, by - b.z * s * 0.5, br * 0.38, 0, 7); c.fill();
    hud();
  }
  function line(c, a, b, x, y) { c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); }
  function circle(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, 7); if (fill) c.fill(); else c.stroke(); }
  function hud() {
    var h = $("mHud"), o = M.ctrl;
    var mm = Math.floor(M.minute);
    var t = '<span class="tm" style="border-color:' + M.col[0][0] + '">' + MP.esc(M.opt.homeShort) + "</span><b>" + M.res.g[0] + " – " + M.res.g[1] + '</b><span class="tm" style="border-color:' + M.col[1][0] + '">' + MP.esc(M.opt.awayShort) + '</span><span class="clk">' + mm + "'</span>" +
      '<span class="md">' + (M.mode === "ctrl" ? "🎮" : "🤖") + (M.speed > 1 ? " x" + M.speed : "") + "</span>";
    if (h.getAttribute("data-t") !== t) { h.innerHTML = t; h.setAttribute("data-t", t); }
    var pc = $("mPlayer");
    if (M.mode === "ctrl" && o) {
      var html = '<img src="img/' + o.p.face + '.jpg"><div><b>' + MP.esc(name(o)) + '</b><div class="bar"><i style="width:' + Math.round(o.p.cond) + '%"></i></div></div>';
      if (pc.getAttribute("data-t") !== html) { pc.innerHTML = html; pc.setAttribute("data-t", html); }
      pc.style.display = "flex";
    } else pc.style.display = "none";
    var msg = $("mMsg");
    msg.textContent = M.msgT > 0 ? M.msg : "";
    radar();
  }
  function radar() {
    var rc = $("radar"); if (!rc) return;
    var c = rc.getContext("2d"), W = rc.width, H = rc.height, sx = W / PW, sy = H / PH;
    c.clearRect(0, 0, W, H);
    c.fillStyle = "rgba(0,60,20,.55)"; c.fillRect(0, 0, W, H);
    c.strokeStyle = "rgba(255,255,255,.6)"; c.lineWidth = 1; c.strokeRect(0.5, 0.5, W - 1, H - 1);
    c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.stroke();
    for (var k = 0; k < 2; k++) M.P[k].forEach(function (o) {
      c.fillStyle = o === M.ctrl ? "#ffe14d" : M.col[k][0]; c.beginPath(); c.arc(o.x * sx, o.y * sy, 2.6, 0, 7); c.fill();
      c.strokeStyle = "rgba(0,0,0,.6)"; c.stroke();
    });
    c.fillStyle = "#fff"; c.beginPath(); c.arc(M.ball.x * sx, M.ball.y * sy, 2, 0, 7); c.fill();
  }

  return { start: start, stop: stop, setKeys: setKeys, action: action, ok: okPressed, pause: pauseMenu, pick: pick, active: function () { return !!M; },
    overlay: function () { return M && M.overlay; }, closeOverlay: function () { if (M && M.overlay && M.overlay.pause) closeOverlay(); }, resize: resize, state: function () { return M; } };
})();
