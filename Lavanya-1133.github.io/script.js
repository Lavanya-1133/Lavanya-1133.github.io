// Lavanya Bhatnagar — Portfolio (dark edition)
// UI behaviours + the animated "live schematic" canvases.
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var COL = { cyan: '#5ec8ff', amber: '#ffb347', green: '#7cffb2', ink: '#e9eef4', soft: '#9fabba', faint: '#667283', bg: '#080b10' };

  /* ------------------------------------------------------------
     Canvas plumbing: one rAF loop, only draws canvases in view
     ------------------------------------------------------------ */
  var vizzes = [];

  function makeViz(canvas, drawFactory) {
    var ctx = canvas.getContext('2d');
    var v = { canvas: canvas, ctx: ctx, w: 0, h: 0, active: false, draw: drawFactory() };
    v.resize = function () {
      var r = canvas.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      v.w = Math.max(1, r.width); v.h = Math.max(1, r.height);
      canvas.width = Math.round(v.w * dpr);
      canvas.height = Math.round(v.h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!v.active) v.render(performance.now());
    };
    v.render = function (now) { v.draw(ctx, v.w, v.h, reduce ? 3 : now / 1000); };
    vizzes.push(v);
    v.resize();
    return v;
  }

  var vizIO = 'IntersectionObserver' in window
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          for (var i = 0; i < vizzes.length; i++) if (vizzes[i].canvas === e.target) vizzes[i].active = e.isIntersecting;
        });
      }, { threshold: 0 })
    : null;

  function loop(now) {
    for (var i = 0; i < vizzes.length; i++) if (vizzes[i].active) vizzes[i].render(now);
    requestAnimationFrame(loop);
  }

  window.addEventListener('resize', function () { vizzes.forEach(function (v) { v.resize(); }); });

  /* ---------- drawing helpers ---------- */
  function clear(ctx, w, h) { ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, w, h); }
  function grid(ctx, w, h, step) {
    ctx.strokeStyle = 'rgba(255,255,255,0.045)'; ctx.lineWidth = 1; ctx.beginPath();
    for (var x = 0; x <= w; x += step) { ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, h); }
    for (var y = 0; y <= h; y += step) { ctx.moveTo(0, y + .5); ctx.lineTo(w, y + .5); }
    ctx.stroke();
  }
  function circle(ctx, x, y, r, fill, stroke) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function label(ctx, txt, x, y, color, size, align) {
    ctx.font = (size || 10) + 'px "IBM Plex Mono", monospace';
    ctx.fillStyle = color || COL.soft; ctx.textAlign = align || 'left'; ctx.fillText(txt, x, y);
  }
  function drone(ctx, x, y, s, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.6; ctx.beginPath();
    ctx.moveTo(-9, -9); ctx.lineTo(9, 9); ctx.moveTo(9, -9); ctx.lineTo(-9, 9); ctx.stroke();
    [[-9, -9], [9, -9], [-9, 9], [9, 9]].forEach(function (p, i) {
      ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(94,200,255,' + (0.18 + 0.12 * Math.sin(t * 40 + i)) + ')'; ctx.fill();
      ctx.strokeStyle = COL.cyan; ctx.lineWidth = 1; ctx.stroke();
    });
    ctx.fillStyle = COL.amber; ctx.fillRect(-3.5, -3.5, 7, 7);
    ctx.restore();
  }
  function rayRect(ox, oy, dx, dy, r) {
    var tmin = -Infinity, tmax = Infinity;
    if (Math.abs(dx) < 1e-9) { if (ox < r.x || ox > r.x + r.w) return Infinity; }
    else { var a = (r.x - ox) / dx, b = (r.x + r.w - ox) / dx; tmin = Math.max(tmin, Math.min(a, b)); tmax = Math.min(tmax, Math.max(a, b)); }
    if (Math.abs(dy) < 1e-9) { if (oy < r.y || oy > r.y + r.h) return Infinity; }
    else { var c = (r.y - oy) / dy, d = (r.y + r.h - oy) / dy; tmin = Math.max(tmin, Math.min(c, d)); tmax = Math.min(tmax, Math.max(c, d)); }
    if (tmax < Math.max(tmin, 0)) return Infinity;
    return tmin >= 0 ? tmin : tmax;
  }

  /* ------------------------------------------------------------
     HERO — drifting waypoint network + a drone tracing a path
     ------------------------------------------------------------ */
  function heroViz() {
    var nodes = [];
    for (var i = 0; i < 46; i++) nodes.push({ x: Math.random(), y: Math.random(), vx: (Math.random() - .5) * 0.00006, vy: (Math.random() - .5) * 0.00006 });
    var trail = [];
    return function (ctx, w, h, t) {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, w, h);
      grid(ctx, w, h, 48);
      nodes.forEach(function (n) {
        if (!reduce) { n.x += n.vx * 16; n.y += n.vy * 16; if (n.x < 0 || n.x > 1) n.vx *= -1; if (n.y < 0 || n.y > 1) n.vy *= -1; }
      });
      var maxD = Math.min(w, 900) * 0.17;
      ctx.lineWidth = 1;
      for (var a = 0; a < nodes.length; a++) {
        for (var b = a + 1; b < nodes.length; b++) {
          var dx = (nodes[a].x - nodes[b].x) * w, dy = (nodes[a].y - nodes[b].y) * h, d = Math.sqrt(dx * dx + dy * dy);
          if (d < maxD) { ctx.strokeStyle = 'rgba(94,200,255,' + (0.18 * (1 - d / maxD)) + ')'; ctx.beginPath(); ctx.moveTo(nodes[a].x * w, nodes[a].y * h); ctx.lineTo(nodes[b].x * w, nodes[b].y * h); ctx.stroke(); }
        }
        circle(ctx, nodes[a].x * w, nodes[a].y * h, 1.6, 'rgba(94,200,255,.55)');
      }
      // roaming drone along a Lissajous path
      var px = w * (0.5 + 0.38 * Math.sin(t * 0.23 + 0.6)), py = h * (0.5 + 0.3 * Math.sin(t * 0.37));
      trail.push([px, py]); if (trail.length > 90) trail.shift();
      for (var k = 1; k < trail.length; k++) {
        ctx.strokeStyle = 'rgba(255,179,71,' + (k / trail.length * 0.5) + ')'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(trail[k - 1][0], trail[k - 1][1]); ctx.lineTo(trail[k][0], trail[k][1]); ctx.stroke();
      }
      drone(ctx, px, py, 1.1, t);
      ctx.strokeStyle = 'rgba(124,255,178,.5)'; ctx.lineWidth = 1;
      ctx.strokeRect(px - 20, py - 20, 40, 40);
      label(ctx, 'TRK-01', px + 24, py - 22, COL.green, 9);
    };
  }

  /* ------------------------------------------------------------
     P01 NIDAR — detection sweep + geotag pins, two drones
     ------------------------------------------------------------ */
  function nidarViz() {
    var people = [[.12, .34, .93], [.27, .7, .88], [.41, .27, .91], [.56, .62, .86], [.7, .38, .95], [.84, .72, .9], [.9, .25, .84]];
    return function (ctx, w, h, t) {
      clear(ctx, w, h); grid(ctx, w, h, 26);
      // debris
      ctx.fillStyle = 'rgba(255,255,255,.04)';
      for (var i = 0; i < 14; i++) ctx.fillRect(((i * 97) % 100) / 100 * w, ((i * 53) % 100) / 100 * h, 18 + (i % 4) * 9, 6 + (i % 3) * 5);
      var cycle = 7, sx = ((t % cycle) / cycle) * 1.25 * w - 0.1 * w;
      // scan band
      var g = ctx.createLinearGradient(sx - 60, 0, sx, 0);
      g.addColorStop(0, 'rgba(94,200,255,0)'); g.addColorStop(1, 'rgba(94,200,255,.22)');
      ctx.fillStyle = g; ctx.fillRect(sx - 60, 0, 60, h);
      ctx.strokeStyle = COL.cyan; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, h); ctx.stroke();
      people.forEach(function (p, idx) {
        var x = p[0] * w, y = p[1] * h;
        circle(ctx, x, y - 6, 3, 'rgba(233,238,244,.7)'); ctx.fillStyle = 'rgba(233,238,244,.55)'; ctx.fillRect(x - 2.5, y - 2, 5, 12);
        var age = (sx - x) / w;
        if (age > 0 && age < 0.45) {
          var a = 1 - age / 0.45;
          ctx.strokeStyle = 'rgba(124,255,178,' + a + ')'; ctx.lineWidth = 1.4; ctx.strokeRect(x - 13, y - 16, 26, 36);
          label(ctx, 'person ' + p[2].toFixed(2), x - 13, y - 20, 'rgba(124,255,178,' + a + ')', 9);
          // geotag pin
          ctx.fillStyle = 'rgba(255,179,71,' + a + ')'; ctx.beginPath(); ctx.moveTo(x, y + 36); ctx.lineTo(x - 4, y + 26); ctx.lineTo(x + 4, y + 26); ctx.fill();
          circle(ctx, x, y + 25, 3.2, 'rgba(255,179,71,' + a + ')');
          label(ctx, 'GEOTAG #' + (idx + 1), x - 22, y + 48, 'rgba(255,179,71,' + a + ')', 8);
        }
      });
      // two coordinated drones
      var d1x = w * (0.2 + 0.1 * Math.cos(t * .5)), d1y = h * (0.2 + 0.08 * Math.sin(t * .7));
      var d2x = w * (0.78 + 0.08 * Math.cos(t * .6 + 2)), d2y = h * (0.8 + 0.07 * Math.sin(t * .5 + 1));
      ctx.strokeStyle = 'rgba(255,179,71,.35)'; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.moveTo(d1x, d1y); ctx.lineTo(d2x, d2y); ctx.stroke(); ctx.setLineDash([]);
      drone(ctx, d1x, d1y, .8, t); drone(ctx, d2x, d2y, .8, t + 1);
      label(ctx, 'UAV-A', d1x + 14, d1y - 10, COL.amber, 9); label(ctx, 'UAV-B', d2x + 14, d2y - 10, COL.amber, 9);
      label(ctx, 'YOLOv8 · JETSON ORIN NANO', 10, 16, COL.faint, 9);
    };
  }

  /* ------------------------------------------------------------
     P02 Rover — LiDAR fan in a warehouse aisle
     ------------------------------------------------------------ */
  function roverViz() {
    var wp = [[.06, .355], [.94, .355], [.94, .5], [.94, .645], [.06, .645], [.06, .5], [.06, .355]];
    var trail = [];
    return function (ctx, w, h, t) {
      clear(ctx, w, h); grid(ctx, w, h, 26);
      var shelves = [{ x: .1, y: .12, w: .8, h: .15 }, { x: .1, y: .43, w: .8, h: .14 }, { x: .1, y: .73, w: .8, h: .15 }].map(function (s) { return { x: s.x * w, y: s.y * h, w: s.w * w, h: s.h * h }; });
      shelves.forEach(function (s) {
        ctx.fillStyle = '#10161f'; ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 1; ctx.strokeRect(s.x + .5, s.y + .5, s.w, s.h);
        for (var i = 1; i < 12; i++) { ctx.beginPath(); ctx.moveTo(s.x + s.w * i / 12, s.y); ctx.lineTo(s.x + s.w * i / 12, s.y + s.h); ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.stroke(); }
      });
      var pts = wp.map(function (p) { return [p[0] * w, p[1] * h]; }), lens = [], tot = 0;
      for (var i = 1; i < pts.length; i++) { var l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); lens.push(l); tot += l; }
      var dist = ((t * 70) % tot), seg = 0;
      while (seg < lens.length - 1 && dist > lens[seg]) { dist -= lens[seg]; seg++; }
      var f = dist / lens[seg], rx = pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * f, ry = pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * f;
      var hd = Math.atan2(pts[seg + 1][1] - pts[seg][1], pts[seg + 1][0] - pts[seg][0]);
      if (trail.length && Math.hypot(trail[trail.length - 1][0] - rx, trail[trail.length - 1][1] - ry) > 40) trail.length = 0;
      trail.push([rx, ry]); if (trail.length > 160) trail.shift();
      ctx.strokeStyle = 'rgba(255,179,71,.35)'; ctx.lineWidth = 1.5; ctx.beginPath();
      trail.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.stroke();
      // lidar
      var range = Math.min(w, h) * 0.5, N = 72;
      for (var k = 0; k < N; k++) {
        var a = k / N * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a), best = range;
        shelves.forEach(function (s) { var d = rayRect(rx, ry, dx, dy, s); if (d < best) best = d; });
        ctx.strokeStyle = 'rgba(94,200,255,.1)'; ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + dx * best, ry + dy * best); ctx.stroke();
        if (best < range) circle(ctx, rx + dx * best, ry + dy * best, 1.5, COL.cyan);
      }
      // QR scan beam on the nearest shelf row
      var beam = (Math.sin(t * 3) + 1) / 2;
      ctx.strokeStyle = 'rgba(124,255,178,' + (0.3 + 0.4 * beam) + ')'; ctx.lineWidth = 2;
      var near = shelves.reduce(function (b, s) { var cy = s.y + s.h / 2, d = Math.abs(cy - ry); return d < b.d ? { d: d, s: s } : b; }, { d: 1e9, s: shelves[0] }).s;
      var by = ry < near.y + near.h / 2 ? near.y : near.y + near.h;
      ctx.beginPath(); ctx.moveTo(rx - 14, by); ctx.lineTo(rx + 14, by); ctx.stroke();
      // rover
      ctx.save(); ctx.translate(rx, ry); ctx.rotate(hd);
      ctx.fillStyle = COL.amber; ctx.fillRect(-9, -7, 18, 14); ctx.fillStyle = '#04121b'; ctx.fillRect(3, -3, 5, 6); ctx.restore();
      label(ctx, 'NAV2 · AMCL · SLAM', 10, 16, COL.faint, 9);
      label(ctx, 'QR ✓', rx + 14, ry - 12, COL.green, 9);
    };
  }

  /* ------------------------------------------------------------
     P03 IRoC-U — planning a path through inflated obstacles
     ------------------------------------------------------------ */
  function irocViz() {
    var obs = [[.25, .8, .075], [.4, .42, .085], [.55, .78, .075], [.7, .24, .085], [.84, .72, .075], [.2, .3, .07], [.64, .16, .05], [.3, .55, .05]];
    var path = [[.07, .84], [.2, .64], [.36, .66], [.47, .58], [.6, .5], [.74, .5], [.86, .34], [.93, .16]];
    return function (ctx, w, h, t) {
      clear(ctx, w, h); grid(ctx, w, h, 26);
      var s = Math.min(w, h * 1.4);
      obs.forEach(function (o) {
        var x = o[0] * w, y = o[1] * h, r = o[2] * s;
        circle(ctx, x, y, r * 1.8, 'rgba(255,179,71,.05)'); ctx.strokeStyle = 'rgba(255,179,71,.3)'; ctx.setLineDash([3, 4]); ctx.stroke(); ctx.setLineDash([]);
        circle(ctx, x, y, r, '#1a2230', 'rgba(255,255,255,.2)');
      });
      var pts = path.map(function (p) { return [p[0] * w, p[1] * h]; }), lens = [], tot = 0;
      for (var i = 1; i < pts.length; i++) { var l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); lens.push(l); tot += l; }
      var prog = Math.min(1, ((t % 10) / 8)), dist = prog * tot;
      // planned path
      ctx.strokeStyle = 'rgba(94,200,255,.35)'; ctx.setLineDash([5, 5]); ctx.lineWidth = 1.4; ctx.beginPath();
      pts.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.stroke(); ctx.setLineDash([]);
      // travelled
      var rx = pts[0][0], ry = pts[0][1], acc = 0; ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (var j = 0; j < lens.length; j++) {
        if (acc + lens[j] <= dist) { ctx.lineTo(pts[j + 1][0], pts[j + 1][1]); acc += lens[j]; rx = pts[j + 1][0]; ry = pts[j + 1][1]; }
        else { var f = (dist - acc) / lens[j]; rx = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f; ry = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f; ctx.lineTo(rx, ry); break; }
      }
      ctx.stroke();
      // waypoints
      pts.forEach(function (p, i) { circle(ctx, p[0], p[1], 2.4, i === 0 ? COL.green : 'rgba(94,200,255,.7)'); });
      // goal
      var gx = pts[pts.length - 1][0], gy = pts[pts.length - 1][1], pulse = 6 + 3 * Math.sin(t * 4);
      ctx.strokeStyle = COL.green; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(gx, gy, pulse, 0, Math.PI * 2); ctx.stroke();
      label(ctx, 'GOAL', gx - 36, gy + 3, COL.green, 9); label(ctx, 'START', pts[0][0] + 8, pts[0][1] + 16, COL.green, 9);
      // vision cone
      var ang = Math.atan2(pts[Math.min(pts.length - 1, Math.max(1, Math.floor(dist / tot * (pts.length - 1)) + 1))][1] - ry, pts[Math.min(pts.length - 1, Math.max(1, Math.floor(dist / tot * (pts.length - 1)) + 1))][0] - rx);
      ctx.fillStyle = 'rgba(124,255,178,.08)'; ctx.beginPath(); ctx.moveTo(rx, ry); ctx.arc(rx, ry, 56, ang - .45, ang + .45); ctx.closePath(); ctx.fill();
      ctx.fillStyle = COL.amber; ctx.save(); ctx.translate(rx, ry); ctx.rotate(ang); ctx.fillRect(-8, -6, 16, 12); ctx.fillStyle = '#04121b'; ctx.fillRect(2, -2.5, 5, 5); ctx.restore();
      label(ctx, 'PLANNER · COSTMAP · CLOSED LOOP', 10, 16, COL.faint, 9);
    };
  }

  /* ------------------------------------------------------------
     P04 ATTIS — wavefronts + direction-of-arrival estimate
     ------------------------------------------------------------ */
  function attisViz() {
    return function (ctx, w, h, t) {
      clear(ctx, w, h); grid(ctx, w, h, 26);
      var cx = w / 2, cy = h * 0.84, R = h * 0.68;
      var th = Math.PI / 2 + 0.95 * Math.sin(t * 0.5);
      var sx = cx + R * Math.cos(th), sy = cy - R * Math.sin(th);
      // wavefronts
      for (var k = 0; k < 4; k++) {
        var rr = (((t * 0.45) + k / 4) % 1) * R * 1.25;
        ctx.strokeStyle = 'rgba(255,179,71,' + (0.5 * (1 - rr / (R * 1.25))) + ')'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(sx, sy, rr, 0, Math.PI * 2); ctx.stroke();
      }
      circle(ctx, sx, sy, 5, COL.amber); label(ctx, 'SOURCE', sx + 9, sy - 8, COL.amber, 9);
      // mic array
      var mics = [[-26, 4], [26, 4], [0, -18]].map(function (m) { return [cx + m[0], cy + m[1]]; });
      ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); mics.forEach(function (m, i) { i ? ctx.lineTo(m[0], m[1]) : ctx.moveTo(m[0], m[1]); }); ctx.closePath(); ctx.stroke();
      mics.forEach(function (m, i) { circle(ctx, m[0], m[1], 4.5, COL.cyan); label(ctx, 'M' + (i + 1), m[0] + 8, m[1] + 3, COL.cyan, 9); });
      // DoA estimate (with small noise)
      var est = th + 0.025 * Math.sin(t * 7);
      ctx.strokeStyle = COL.green; ctx.lineWidth = 1.6; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.moveTo(cx, cy - 4); ctx.lineTo(cx + R * 0.95 * Math.cos(est), cy - 4 - R * 0.95 * Math.sin(est)); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(cx, cy - 4, 34, -Math.PI / 2, -est, est > Math.PI / 2); ctx.strokeStyle = 'rgba(124,255,178,.6)'; ctx.stroke();
      label(ctx, 'DoA ' + (est * 180 / Math.PI).toFixed(1) + '°', 10, h - 12, COL.green, 11);
      label(ctx, 'TDOA · 3-MIC ARRAY · ESP32', 10, 16, COL.faint, 9);
    };
  }

  /* ------------------------------------------------------------
     P05 LifeBlink — PPG + EOG traces and classifier readout
     ------------------------------------------------------------ */
  function lifeblinkViz() {
    function ppg(tt) { var p = ((tt % 0.95) + 0.95) % 0.95 / 0.95; return Math.exp(-Math.pow((p - 0.18) / 0.045, 2)) + 0.38 * Math.exp(-Math.pow((p - 0.48) / 0.08, 2)); }
    function eog(tt) { var k = Math.round(tt / 2.7), d = tt - k * 2.7; return 0.06 * Math.sin(tt * 9) + 1.2 * Math.exp(-Math.pow(d / 0.09, 2)) - 0.55 * Math.exp(-Math.pow((d - 0.26) / 0.12, 2)); }
    return function (ctx, w, h, t) {
      clear(ctx, w, h); grid(ctx, w, h, 26);
      var speed = 0.9, top = h * 0.3, bot = h * 0.72, amp = h * 0.16;
      function trace(fn, y0, color) {
        ctx.strokeStyle = color; ctx.lineWidth = 1.8; ctx.beginPath();
        for (var x = 0; x <= w; x += 2) { var tt = t - (w - x) / (w * speed) * 4; var y = y0 - fn(tt) * amp; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
        var g = ctx.createLinearGradient(0, 0, w * 0.4, 0); g.addColorStop(0, COL.bg); g.addColorStop(1, 'rgba(8,11,16,0)'); ctx.fillStyle = g; ctx.fillRect(0, y0 - amp * 1.5, w * 0.4, amp * 3);
      }
      ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(w, top); ctx.moveTo(0, bot); ctx.lineTo(w, bot); ctx.stroke();
      trace(ppg, top + amp * 0.55, COL.cyan); trace(eog, bot, COL.amber);
      label(ctx, 'PPG · blood-pressure channel', 10, 16, COL.cyan, 9); label(ctx, 'EOG · blink / iris channel', 10, bot - amp * 1.5, COL.amber, 9);
      var k = Math.round(t / 2.7), d = t - k * 2.7, blink = d > -0.05 && d < 0.75;
      ctx.fillStyle = blink ? 'rgba(124,255,178,.14)' : 'rgba(255,255,255,.04)'; ctx.fillRect(w - 168, h - 34, 158, 24);
      ctx.strokeStyle = blink ? COL.green : COL.faint; ctx.lineWidth = 1; ctx.strokeRect(w - 168 + .5, h - 34 + .5, 158, 24);
      label(ctx, blink ? 'LSTM → BLINK ✓' : 'LSTM → idle', w - 158, h - 18, blink ? COL.green : COL.faint, 10);
    };
  }

  /* ------------------------------------------------------------
     P06 BTP — "loading" placeholder
     ------------------------------------------------------------ */
  function btpViz() {
    return function (ctx, w, h, t) {
      clear(ctx, w, h); grid(ctx, w, h, 26);
      var cx = w / 2, cy = h / 2;
      for (var i = 0; i < 3; i++) {
        var r = 26 + i * 22, a = t * (0.8 - i * 0.2) * (i % 2 ? -1 : 1);
        ctx.strokeStyle = 'rgba(94,200,255,' + (0.5 - i * 0.12) + ')'; ctx.setLineDash([10, 8]); ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(cx, cy, r, a, a + Math.PI * 1.5); ctx.stroke();
      }
      ctx.setLineDash([]); circle(ctx, cx, cy, 4, COL.amber);
      label(ctx, 'B.TECH PROJECT · DETAILS COMING SOON' + '...'.slice(0, Math.floor(t * 2) % 4), cx, cy + 96, COL.soft, 11, 'center');
    };
  }

  var factories = { nidar: nidarViz, rover: roverViz, iroc: irocViz, attis: attisViz, lifeblink: lifeblinkViz, btp: btpViz };

  /* ------------------------------------------------------------
     Page behaviours
     ------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', function () {
    // hero canvas
    var hc = document.getElementById('heroCanvas');
    if (hc) { var hv = makeViz(hc, heroViz); hv.active = true; if (vizIO) vizIO.observe(hc); }

    // project canvases
    document.querySelectorAll('canvas[data-viz]').forEach(function (c) {
      var f = factories[c.getAttribute('data-viz')]; if (!f) return;
      makeViz(c, f); if (vizIO) vizIO.observe(c); else vizzes[vizzes.length - 1].active = true;
    });
    requestAnimationFrame(loop);

    // nav border, progress bar, active link
    var nav = document.getElementById('siteNav'), prog = document.getElementById('progress');
    function onScroll() {
      var y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight;
      if (nav) nav.classList.toggle('is-scrolled', y > 8);
      if (prog) prog.style.transform = 'scaleX(' + (max > 0 ? y / max : 0) + ')';
    }
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

    var links = {}; document.querySelectorAll('.nav-links a').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
    if ('IntersectionObserver' in window) {
      var spy = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting && links[e.target.id]) { Object.keys(links).forEach(function (k) { links[k].classList.remove('active'); }); links[e.target.id].classList.add('active'); } });
      }, { rootMargin: '-45% 0px -50% 0px' });
      Object.keys(links).forEach(function (id) { var el = document.getElementById(id); if (el) spy.observe(el); });
    }

    // reveal + counters + bars
    function countUp(el) {
      var to = parseFloat(el.dataset.to), dec = parseInt(el.dataset.dec || '0', 10), pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
      if (reduce) { el.textContent = pre + to.toFixed(dec) + suf; return; }
      var t0 = performance.now(), dur = 1600;
      (function step(now) {
        var p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        el.textContent = pre + (to * e).toFixed(dec) + suf;
        if (p < 1) requestAnimationFrame(step);
      })(t0);
    }
    var revealEls = document.querySelectorAll('.reveal');
    if (reduce || !('IntersectionObserver' in window)) {
      revealEls.forEach(function (el) { el.classList.add('is-visible'); });
      document.querySelectorAll('.count').forEach(countUp);
      var b0 = document.getElementById('bars'); if (b0) b0.classList.add('go');
    } else {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          e.target.classList.add('is-visible');
          e.target.querySelectorAll('.count').forEach(countUp);
          io.unobserve(e.target);
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
      revealEls.forEach(function (el) { io.observe(el); });
      var barIO = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('go'); barIO.unobserve(e.target); } }); }, { threshold: 0.4 });
      var bars = document.getElementById('bars'); if (bars) barIO.observe(bars);
    }

    // rotating hero words
    var rot = document.getElementById('rotor');
    if (rot && !reduce) {
      var words = ['autonomous navigation', 'robot perception', 'embedded systems', 'precision landing', 'sim-to-real pipelines'], wi = 0;
      setInterval(function () { rot.classList.add('out'); setTimeout(function () { wi = (wi + 1) % words.length; rot.textContent = words[wi]; rot.classList.remove('out'); }, 350); }, 2600);
    }

    // fake-but-plausible telemetry ticker (decorative HUD)
    var tele = { alt: 42.0, alt2: 38.4, gs: 11.2, bat: 87 };
    function tick() {
      tele.alt = 42 + Math.sin(Date.now() / 1700) * 0.6; tele.alt2 = 38.4 + Math.sin(Date.now() / 1300) * 1.2;
      tele.gs = 11.2 + Math.sin(Date.now() / 900) * 0.8; tele.bat = Math.max(62, 87 - ((Date.now() / 6000) % 25));
      document.querySelectorAll('[data-tele]').forEach(function (el) {
        var k = el.getAttribute('data-tele'), v = tele[k];
        el.textContent = k === 'bat' ? Math.round(v) : v.toFixed(1);
      });
    }
    if (!reduce) setInterval(tick, 400);

    // portrait tilt + cursor glow
    var portrait = document.getElementById('portrait');
    var glow = document.getElementById('cursorGlow');
    if (window.matchMedia('(pointer: fine)').matches && !reduce) {
      document.addEventListener('pointermove', function (e) {
        if (glow) { glow.style.setProperty('--mx', e.clientX + 'px'); glow.style.setProperty('--my', e.clientY + 'px'); }
        if (portrait) {
          var r = portrait.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          var dx = (e.clientX - cx) / window.innerWidth, dy = (e.clientY - cy) / window.innerHeight;
          portrait.querySelector('.portrait-frame').style.setProperty('--ry', (dx * 12).toFixed(2) + 'deg');
          portrait.querySelector('.portrait-frame').style.setProperty('--rx', (-dy * 10).toFixed(2) + 'deg');
        }
      });
    }

    // lightbox
    var lb = document.getElementById('lightbox'), lbImg = lb ? lb.querySelector('img') : null;
    function closeLb() { if (lb) { lb.hidden = true; document.body.style.overflow = ''; } }
    document.querySelectorAll('.zoomable').forEach(function (z) {
      z.addEventListener('click', function () {
        var img = z.querySelector('img'); if (!img || !lb) return;
        lbImg.src = img.currentSrc || img.src; lbImg.alt = img.alt; lb.hidden = false; document.body.style.overflow = 'hidden';
      });
    });
    if (lb) lb.addEventListener('click', closeLb);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeLb(); });

    // click-to-load YouTube embeds
    document.querySelectorAll('.video-card[data-yt]').forEach(function (card) {
      card.addEventListener('click', function () {
        var f = document.createElement('iframe');
        f.src = 'https://www.youtube-nocookie.com/embed/' + card.getAttribute('data-yt') + '?autoplay=1&rel=0';
        f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.title = 'Video';
        card.classList.add('playing'); card.appendChild(f);
      }, { once: true });
    });
  });
})();
