// Origami circle: the blue circle is a sheet of paper, blue on the front and pale on the back.
// Its edges fold in to the front along straight creases into a triangle, diamond, pentagon,
// hexagon and octagon, unfolding back to the circle between each one.
// Each crease sits where the shape's edge would be; the curved flap beyond it turns over.
// Used by the site to animate the tab icon. signature/make_origami_gif.py draws the same
// geometry for the email signature, so keep the two in step.
(function () {
  const FRONT = '#1E90FF', BACK = '#CFE6FC';
  // Each shape is a list of creases: the angle of the crease's outward normal (0 = right,
  // 90 = down) and its distance from the centre as a fraction of the radius.
  const poly = (n, rot) => Array.from({ length: n }, (_, i) => ({ a: rot + i * 360 / n, d: Math.cos(Math.PI / n) }));
  const SHAPES = [poly(3, 90), poly(4, 45), poly(5, 90), poly(6, 0), poly(8, 22.5)];   // triangle (point up), diamond, pentagon, hexagon, octagon
  const T = { fold: 620, hold: 950, unfold: 420, rest: 420, stagger: 90 };   // ms
  const SHAPE_MS = T.fold + T.hold + T.unfold + T.rest;
  const LOOP_MS = SHAPE_MS * SHAPES.length;
  const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const clamp = x => Math.max(0, Math.min(1, x));

  // How far each crease is folded (0 flat, 1 folded over) at time t in the loop
  function state(t) {
    t = ((t % LOOP_MS) + LOOP_MS) % LOOP_MS;
    const shape = SHAPES[Math.floor(t / SHAPE_MS)], s = t % SHAPE_MS;
    const gap = Math.min(T.stagger, T.fold * .45 / Math.max(1, shape.length - 1));   // many creases: shorter stagger
    const amounts = shape.map((_, i) => {
      const lag = i * gap, foldSpan = T.fold - (shape.length - 1) * gap;
      if (s < T.fold) return ease(clamp((s - lag) / foldSpan));
      if (s < T.fold + T.hold) return 1;
      if (s < T.fold + T.hold + T.unfold) return 1 - ease(clamp((s - T.fold - T.hold - lag * .6) / (T.unfold - (shape.length - 1) * gap * .6)));
      return 0;
    });
    return { shape, amounts };
  }

  const ARC = 96;   // points around the circle
  const circlePts = Array.from({ length: ARC }, (_, i) => { const a = i / ARC * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; });
  // Clip a polygon to the half-plane dot(p, n) <= d (or >= d when keepOut)
  function clip(pts, n, d, keepOut) {
    const out = [], side = p => (p[0] * n[0] + p[1] * n[1] - d) * (keepOut ? -1 : 1);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length], sp = side(p), sq = side(q);
      if (sp <= 0) out.push(p);
      if ((sp < 0) !== (sq < 0) && sp !== sq) { const k = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); }
    }
    return out;
  }

  // Draw one frame into a 2D context: circle of radius r centred at (cx, cy)
  function draw(ctx, t, cx, cy, r) {
    const { shape, amounts } = state(t);
    const creases = shape.map(c => ({ n: [Math.cos(c.a * Math.PI / 180), Math.sin(c.a * Math.PI / 180)], d: c.d }));
    const P = 3.2;                                    // perspective: lifted paper grows slightly
    const fill = (pts, colour, edge) => {
      if (pts.length < 3) return;
      ctx.beginPath();
      pts.forEach((p, i) => i ? ctx.lineTo(cx + p[0] * r, cy + p[1] * r) : ctx.moveTo(cx + p[0] * r, cy + p[1] * r));
      ctx.closePath(); ctx.fillStyle = colour; ctx.fill();
      // a flap's edge is drawn a shade darker so the fold reads; elsewhere the stroke just closes seams
      ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(.6, r * .012); ctx.strokeStyle = edge || colour; ctx.stroke();
    };
    // The body: what's left inside every crease that's moving. Flat flaps stay part of it,
    // so there are no seams while the paper rests.
    let body = circlePts;
    creases.forEach((c, i) => { if (amounts[i] > 0) body = clip(body, c.n, c.d, false); });
    fill(body, FRONT);
    // The moving flaps, least folded first so a flap that's further over lands on top
    creases.map((c, i) => ({ c, f: amounts[i] })).filter(x => x.f > 0).sort((a, b) => a.f - b.f).forEach(({ c, f }) => {
      const th = f * Math.PI, cos = Math.cos(th), sin = Math.sin(th);
      const flap = clip(circlePts, c.n, c.d, true).map(p => {
        const s = p[0] * c.n[0] + p[1] * c.n[1] - c.d;           // distance beyond the crease
        const foot = [p[0] - c.n[0] * s, p[1] - c.n[1] * s];
        const z = s * sin, k = P / (P - z);
        return [(foot[0] + c.n[0] * s * cos) * k, (foot[1] + c.n[1] * s * cos) * k];
      });
      const front = cos >= 0, light = Math.abs(cos);
      fill(flap, shade(front ? FRONT : BACK, front ? -.26 * (1 - light) : -.12 * (1 - light)), shade(front ? FRONT : BACK, -.1));
    });
  }
  // Darken a hex colour by k (0..1)
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16), f = 1 + k;
    const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(Math.max(0, Math.min(255, v * f))));
    return 'rgb(' + c.join(',') + ')';
  }

  window.Origami = { draw, LOOP_MS, FRONT, BACK };
})();
