/* Tuyệt Chiêu Sân Cỏ – mini-game luyện tập: sút phạt, lừa qua cọc, thủ môn, chuyền trúng đích. ES5. */
var BDT = (function () {
  "use strict";
  var T = null;
  var $ = function (id) { return document.getElementById(id); };
  var DRILLS = {
    fk: { n: "🎯 Sút phạt", d: "Bấm OK để chốt LỰC, rồi bấm OK để chốt HƯỚNG. Cả hai trong vùng xanh là vào. 5 cú." },
    dri: { n: "💨 Lừa qua cọc", d: "Mũi tên hiện ra thì bấm đúng hướng đó thật nhanh. 8 cọc." },
    gk: { n: "🧤 Thủ môn", d: "Bóng bay sang trái, giữa hay phải: bấm ◀, OK hoặc ▶ kịp lúc. 8 cú." },
    pas: { n: "⚽ Chuyền trúng đích", d: "Bấm OK khi vòng ngắm nằm trên mục tiêu. 5 lần." },
  };
  // window size from the player's stat (better player = easier)
  function easy(p, k) { return 0.55 + (p.s[k] - 50) / 90; }
  function start(drill, p, done) {
    T = { drill: drill, p: p, done: done, i: 0, hits: 0, phase: "", t: 0, raf: 0 };
    $("tTitle").textContent = DRILLS[drill].n + " · " + p.n;
    $("tHelp").textContent = DRILLS[drill].d;
    $("tArena").innerHTML = "";
    if (drill === "fk") fkNext(); else if (drill === "dri") driNext(); else if (drill === "gk") gkNext(); else pasNext();
  }
  function stop() { if (T) { cancelAnimationFrame(T.raf); clearTimeout(T.to); } T = null; }
  function score(n, of) { $("tScore").textContent = "Thành công: " + n + " / " + of; }
  function finish(of) {
    var t = T, pts = Math.round(t.hits / of * 5 * 10) / 10;
    stop();
    setTimeout(function () { t.done(t.hits, of); }, 600);
  }
  // ---------------------------------------------- free kick: two meters
  function fkNext() {
    if (T.i >= 5) return finish(5);
    var w = Math.max(0.14, 0.3 * easy(T.p, "sho"));
    T.phase = "pow"; T.win = { pow: [0.62, 0.62 + w], aim: [0.5 - w / 2, 0.5 + w / 2] }; T.v = 0; T.dir = 1; T.val = {};
    $("tArena").innerHTML = '<div class="meter"><div class="zone" id="tz"></div><div class="needle" id="tn"></div></div><div class="tbig" id="tb">LỰC SÚT</div>';
    var z = $("tz"); z.style.left = T.win.pow[0] * 100 + "%"; z.style.width = (T.win.pow[1] - T.win.pow[0]) * 100 + "%";
    score(T.hits, 5);
    var last = Date.now();
    (function tick() {
      if (!T) return;
      var now = Date.now(), dt = (now - last) / 1000; last = now;
      T.v += T.dir * dt * (T.phase === "pow" ? 1.15 : 1.4);
      if (T.v > 1) { T.v = 1; T.dir = -1; } if (T.v < 0) { T.v = 0; T.dir = 1; }
      $("tn").style.left = T.v * 100 + "%";
      T.raf = requestAnimationFrame(tick);
    })();
  }
  function fkOk() {
    if (T.phase === "pow") {
      T.val.pow = T.v; T.phase = "aim";
      var z = $("tz"); z.style.left = T.win.aim[0] * 100 + "%"; z.style.width = (T.win.aim[1] - T.win.aim[0]) * 100 + "%";
      $("tb").textContent = "HƯỚNG SÚT"; T.v = 0; T.dir = 1;
      return;
    }
    if (T.phase !== "aim") return;
    T.val.aim = T.v; T.phase = "res";
    cancelAnimationFrame(T.raf);
    var ok = T.val.pow >= T.win.pow[0] && T.val.pow <= T.win.pow[1] && T.val.aim >= T.win.aim[0] && T.val.aim <= T.win.aim[1];
    if (ok) T.hits++;
    $("tb").textContent = ok ? "⚽ VÀO!" : T.val.pow > T.win.pow[1] ? "Vọt xà!" : T.val.pow < T.win.pow[0] ? "Trúng hàng rào!" : "Chệch cột!";
    MP.play && MP.play(ok ? "win" : "lose");
    T.i++;
    T.to = setTimeout(fkNext, 900);
  }
  // ---------------------------------------------- dribble: arrows in time
  var ARR = { l: "◀", r: "▶", u: "▲", d: "▼" };
  function driNext() {
    if (T.i >= 8) return finish(8);
    var ks = ["l", "r", "u", "d"], k = ks[Math.floor(Math.random() * 4)];
    T.want = k; T.phase = "wait";
    var win = Math.max(0.45, 1.1 * easy(T.p, "dri"));
    $("tArena").innerHTML = '<div class="tpoles">' + new Array(9).join("🚩").split("").slice(0, 0).join("") + "</div><div class=\"tarrow\" id=\"ta\">" + ARR[k] + '</div><div class="tbig" id="tb">Cọc ' + (T.i + 1) + "/8</div>";
    score(T.hits, 8);
    T.to = setTimeout(function () { if (T && T.phase === "wait") { T.phase = "res"; $("tb").textContent = "Chậm quá!"; $("ta").className = "tarrow bad"; T.i++; T.to = setTimeout(driNext, 700); } }, win * 1000);
  }
  function driKey(k) {
    if (T.phase !== "wait") return;
    T.phase = "res"; clearTimeout(T.to);
    var ok = k === T.want;
    if (ok) T.hits++;
    $("ta").className = "tarrow " + (ok ? "good" : "bad");
    $("tb").textContent = ok ? "Qua người!" : "Sai hướng!";
    T.i++;
    T.to = setTimeout(driNext, 550);
  }
  // ---------------------------------------------- keeper: react to the side
  function gkNext() {
    if (T.i >= 8) return finish(8);
    var sides = ["l", "c", "r"], k = sides[Math.floor(Math.random() * 3)];
    T.want = k; T.phase = "ready";
    $("tArena").innerHTML = '<div class="tgoal"><div class="tball" id="tball">⚽</div></div><div class="tbig" id="tb">Chuẩn bị…</div>';
    score(T.hits, 8);
    T.to = setTimeout(function () {
      if (!T) return;
      T.phase = "wait";
      var b = $("tball"); b.className = "tball go " + k; $("tb").textContent = "Cứu thua!";
      var win = Math.max(0.42, 0.95 * easy(T.p, "ref"));
      T.to = setTimeout(function () { if (T && T.phase === "wait") { T.phase = "res"; $("tb").textContent = "Thủng lưới!"; T.i++; T.to = setTimeout(gkNext, 700); } }, win * 1000);
    }, 600 + Math.random() * 900);
  }
  function gkKey(k) {
    if (T.phase !== "wait") { if (T.phase === "ready") { $("tb").textContent = "Vội quá!"; } return; }
    T.phase = "res"; clearTimeout(T.to);
    var ok = k === T.want;
    if (ok) T.hits++;
    $("tb").textContent = ok ? "🧤 Cản phá!" : "Sai hướng!";
    T.i++;
    T.to = setTimeout(gkNext, 700);
  }
  // ---------------------------------------------- pass: crosshair over target
  function pasNext() {
    if (T.i >= 5) return finish(5);
    T.phase = "aim"; T.v = 0; T.dir = 1;
    var tg = 0.2 + Math.random() * 0.6, w = Math.max(0.06, 0.14 * easy(T.p, "pas"));
    T.tg = [tg - w / 2, tg + w / 2];
    $("tArena").innerHTML = '<div class="meter"><div class="zone" style="left:' + T.tg[0] * 100 + "%;width:" + w * 100 + '%"></div><div class="needle" id="tn"></div></div><div class="tbig" id="tb">Chuyền ' + (T.i + 1) + "/5</div>";
    score(T.hits, 5);
    var last = Date.now();
    (function tick() {
      if (!T) return;
      var now = Date.now(), dt = (now - last) / 1000; last = now;
      T.v += T.dir * dt * 1.5;
      if (T.v > 1) { T.v = 1; T.dir = -1; } if (T.v < 0) { T.v = 0; T.dir = 1; }
      var n = $("tn"); if (n) n.style.left = T.v * 100 + "%";
      T.raf = requestAnimationFrame(tick);
    })();
  }
  function pasOk() {
    if (T.phase !== "aim") return;
    T.phase = "res"; cancelAnimationFrame(T.raf);
    var ok = T.v >= T.tg[0] && T.v <= T.tg[1];
    if (ok) T.hits++;
    $("tb").textContent = ok ? "🎯 Chuẩn!" : "Lệch rồi!";
    T.i++;
    T.to = setTimeout(pasNext, 700);
  }
  // ---------------------------------------------- input
  function key(k) {
    if (!T) return false;
    if (T.drill === "fk" && k === "ok") fkOk();
    else if (T.drill === "pas" && k === "ok") pasOk();
    else if (T.drill === "dri" && k !== "ok") driKey(k);
    else if (T.drill === "gk") gkKey(k === "ok" ? "c" : k === "l" ? "l" : k === "r" ? "r" : "x");
    return true;
  }
  return { DRILLS: DRILLS, start: start, stop: stop, key: key, active: function () { return !!T; } };
})();
