/* LoopZero blog: hero loop animation + Adam random-walk demo. No dependencies. */
(function () {
  const SVGNS = 'http://www.w3.org/2000/svg';
  const css = getComputedStyle(document.documentElement);
  const C = name => css.getPropertyValue(name).trim();
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, attrs, parent) {
    const n = document.createElementNS(SVGNS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  /* ------------------------------------------------------------------
     Hero: per-layer view, minimal style.
     Top: original model (N=1). Below: LoopZero, one row per pass.
     m⁽ᵖ⁾ is the final state of pass p; it appears when the pass ends and is
     fed to every layer of pass p+1, lighting the stubs one layer at a time.
  ------------------------------------------------------------------ */
  function heroLoop() {
    const svg = document.getElementById('loop-anim');
    if (!svg) return;
    const PRE = 6, CORE = 12, CODA = 6;
    const ACC = C('--accent') || '#2f5bd3';
    const BLUE = '#7b97e6', BLUE_LINE = '#8fa8ea';   // softer blues for fills and wires
    const INK = C('--ink') || '#1b1b1a', INK3 = C('--ink-3') || '#85837d';
    const LINE = '#d6d2ca', FILL = '#e8e5de', CUR = '#9a968d';
    const AFILL = '#d9e3fb', ASTROKE = '#b3c4f1';
    const TOG_FILL = '#e4ebfc', TOG_EDGE = '#c5d2f4';   // toggles use softer blues than the blocks
    const SUP = '⁰¹²³';

    const W = 16, H = 30, G = 8, GG = 20, RX = 4;
    const LX = 176;
    const preX = i => LX + i * (W + G);
    const coreX0 = preX(PRE - 1) + W + GG, coreX = i => coreX0 + i * (W + G);
    const tailX0 = coreX(CORE - 1) + W + GG, tailX = i => tailX0 + i * (W + G);
    const TAILW = CODA * (W + G) - G;
    const OUTX = tailX0 + TAILW + 34, VBW = OUTX + 24;
    const YB = 34, Y0 = YB + H + 60, ROWH = H + 92;
    const rowY = p => Y0 + p * ROWH;

    const toggle = document.getElementById('anim-toggle');
    const rlBtns = Array.from(document.querySelectorAll('[data-rl]'));
    const nBtns = Array.from(document.querySelectorAll('[data-loop-n]'));
    const STEP = 70;                                   // ms per layer column when the toggles flip
    let pendingFlip = false, N = 2, trained = 0, playing = !reduceMotion, auto = true, timer = null, raf = null, seq = [], k = 0, R = {};

    const text = (x, y, s, o) => {
      const t = el('text', { x, y, 'text-anchor': o.anchor || 'start' }, svg);
      t.textContent = s;
      Object.assign(t.style, { fontSize: (o.size || 11) + 'px', fill: o.fill || INK3, fontWeight: o.weight || 400, letterSpacing: o.ls || '0', fontFamily: o.font || 'var(--sans)' });
      return t;
    };
    const line = (d, o) => el('path', Object.assign({ d, fill: 'none', stroke: LINE, 'stroke-width': 1.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, o || {}), svg);
    const cell = (x, y) => el('rect', { x: x + 0.5, y: y + 0.5, width: W - 1, height: H - 1, rx: RX, fill: '#fff', stroke: LINE, 'stroke-width': 1, style: 'transition: fill .3s ease, stroke .3s ease' }, svg);
    const row = (xf, n, y) => Array.from({ length: n }, (_, i) => cell(xf(i), y));
    const outDot = y => el('circle', { cx: OUTX, cy: y + H / 2, r: 5, fill: '#fff', stroke: LINE, 'stroke-width': 1.3, style: 'transition: fill .3s, stroke .3s' }, svg);

    function build() {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.setAttribute('viewBox', `0 0 ${VBW} ${rowY(N - 1) + H + 26}`);
      R = { rows: [], rails: [], stubs: [], gates: [], lows: [], gLbl: [], msgs: [], halves: [], dots: [], lbl: [] };

      const cap = (x0, x1, s) => text((x0 + x1) / 2, YB - 12, s, { anchor: 'middle', size: 10.5 });
      cap(preX(0), preX(PRE - 1) + W, 'prelude');
      cap(coreX(0), coreX(CORE - 1) + W, 'core · 12 layers');
      cap(tailX0, tailX0 + TAILW, 'coda');

      // original model
      text(0, YB + H / 2 + 5, 'NON-LOOP', { size: 13.5, weight: 600, ls: '0.05em', fill: INK });
      text(LX - 16, YB + H / 2 + 4, 'N = 1', { anchor: 'end', size: 10.5, font: 'var(--mono)' });
      R.bPre = row(preX, PRE, YB); R.bCore = row(coreX, CORE, YB); R.bCoda = row(tailX, CODA, YB);
      R.bTail = line(`M${tailX0 + TAILW + 6} ${YB + H / 2}H${OUTX - 9}`);
      R.bOut = outDot(YB);

      // LoopZero
      text(0, Y0 + H / 2 + 5, 'LOOPZERO', { size: 13.5, weight: 600, ls: '0.05em', fill: ACC });
      R.pre = row(preX, PRE, Y0);
      const sx = preX(PRE - 1) + W + GG / 2;               // h_pre spine in the gap
      if (N > 1) {
        line(`M${sx} ${Y0 + H / 2}V${rowY(N - 1) + H / 2}`);
        text(sx - 5, Y0 + H + 14, 'h_pre', { anchor: 'end', size: 9.5, font: 'var(--mono)' });
      }
      for (let p = 0; p < N; p++) {
        const y = rowY(p);
        R.lbl[p] = text(LX - 16, y + H / 2 + 4, `pass ${p}`, { anchor: 'end', size: 10.5, font: 'var(--mono)' });
        if (p > 0) el('circle', { cx: sx, cy: y + H / 2, r: 2.2, fill: LINE }, svg);
        R.rows[p] = row(coreX, CORE, y);
        if (p < N - 1) {
          // every layer's hidden state can feed H (gray comb); this model reads two of them (blue)
          const yb = y + H, yc = yb + 14, my = yb + 38, HALF = CORE / 2, PW = 40, PH = 22;
          const xr = i => coreX(i) + W, xi = i => xr(i) + G / 2, ym = y + H / 2;   // outputs leave on the right of each layer
          const xc = (coreX(0) + coreX(CORE - 1) + W) / 2;
          line(`M${xi(0)} ${yc}H${xi(CORE - 1)}M${xc} ${yc}V${my - PH / 2}` + R.rows[p].map((_, i) => `M${xr(i)} ${ym}H${xi(i)}V${yc}`).join(''), { stroke: '#e3dfd8' });
          R.halves = [HALF - 1, CORE - 1].map(i => ({
            parts: [line(`M${xr(i)} ${ym}H${xi(i)}V${yc}H${xc}`, { stroke: '#e3dfd8', style: 'transition: stroke .3s' })]
          }));
          R.trunk = line(`M${xc} ${yc}V${my - PH / 2}`, { stroke: '#e3dfd8' });
          const g = el('g', {}, svg);
          el('rect', { x: xc - PW / 2, y: my - PH / 2, width: PW, height: PH, rx: PH / 2, fill: '#fff', stroke: LINE, 'stroke-width': 1.2, style: 'transition: stroke .3s' }, g);
          const t = el('text', { x: xc, y: my + 5, 'text-anchor': 'middle' }, g);
          t.textContent = 'H';
          Object.assign(t.style, { fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: '15px', fill: INK3 });
          R.msgs[p] = [g]; R.msgX = xc; R.msgY = my + PH / 2;
        } else {
          R.coda = row(tailX, CODA, y);
          R.tail = line(`M${tailX0 + TAILW + 6} ${y + H / 2}H${OUTX - 9}`);
          R.out = outDot(y);
        }
        if (p > 0) {
          // shared rail from H down to this row, then a stub into every core layer
          const yr = y - 30, gy = y - 14, tc = gy - 4, pv = gy + 4, xm = R.msgX;
          R.rails[p] = line(`M${xm} ${R.msgY}V${yr}M${coreX(0) + W / 2} ${yr}H${coreX(CORE - 1) + W / 2}`, { 'stroke-width': 1.3, style: 'transition: stroke .3s, opacity .3s' });
          R.railSegs = [`M${xm} ${R.msgY}V${yr}`, `M${xm} ${yr}H${coreX(0) + W / 2}`, `M${xm} ${yr}H${coreX(CORE - 1) + W / 2}`];
          // stub → gate → layer. At RL step 0 every gate is closed (= 0): nothing passes below it.
          R.stubs[p] = R.rows[p].map((_, i) => line(`M${coreX(i) + W / 2} ${yr}V${tc}`, { 'stroke-width': 1.3, style: 'transition: stroke .25s, opacity .25s' }));
          R.lows[p] = R.rows[p].map((_, i) => line(`M${coreX(i) + W / 2} ${pv}V${y}`, { 'stroke-width': 1.3, style: 'transition: opacity .25s' }));
          // a toggle per layer: off = gate is zero (nothing passes), on = the layer reads m
          R.gates[p] = R.rows[p].map((_, i) => {
            const x = coreX(i) + W / 2;
            const pill = el('rect', { x: x - 7, y: gy - 4, width: 14, height: 8, rx: 4, 'stroke-width': 1, style: 'transition: fill .3s, stroke .3s' }, svg);
            // knobs flip in a wave (pass by pass, layer by layer) with a slight spring
            const delay = i * STEP;                         // toggles flip column by column, left to right
            const knob = el('circle', { cx: x - 3, cy: gy, r: 2.7, fill: '#fff', 'stroke-width': 0.9, style: `transition: transform .4s cubic-bezier(.3,1.25,.6,1) ${delay}ms, stroke .3s; transform-box: view-box` }, svg);
            return { pill, knob, x, y: gy };
          });
          R.gLbl[p] = text(coreX(CORE - 1) + W + 12, gy + 4, '', { size: 10, font: 'var(--mono)' });
        }
      }
      R.dots.forEach(d => d && svg.appendChild(d));


      // comparison of the two outputs
      const ya = YB + H / 2 + 9, yb = rowY(N - 1) + H / 2 - 9, my = (ya + yb) / 2;
      R.cmpA = line(`M${OUTX} ${ya}V${my - 15}`);
      R.cmpB = line(`M${OUTX} ${my + 15}V${yb}`);
      R.sym = text(OUTX, my + 7, '', { anchor: 'middle', size: 20, font: 'var(--serif)', fill: INK });
    }

    function buildSeq() {
      seq = [{ sw: 1, d: 12 * STEP + 250 }];         // same short pause in both directions while the toggles flip
      for (let i = 0; i < PRE; i++) seq.push({ pre: i, d: 50 });
      seq.push({ d: 160 });
      for (let p = 0; p < N; p++) {
        if (p > 0) seq.push({ fly: p, d: 760 });
        for (let i = 0; i < CORE; i++) {
          seq.push({ p, i, d: p === 0 ? 75 : 105 });
          if (p < N - 1 && (i + 1) % (CORE / 2) === 0) seq.push({ half: (i + 1) / (CORE / 2) - 1, d: 320 });   // this half's update is ready
        }
        if (p === 0) { for (let i = 0; i < CODA; i++) seq.push({ bcoda: i, d: 40 }); seq.push({ bout: 1, d: 80 }); }
        if (p < N - 1) { seq.push({ trunk: 1, d: 130 }); seq.push({ msg: p, d: 380 }); }
      }
      for (let i = 0; i < CODA; i++) seq.push({ coda: i, d: 50 });
      seq.push({ out: 1, d: 350 });
      seq.push({ cmp: 1, d: 2600 });
    }

    function paint(c, state, blue) {           // state: 0 idle, 1 done, 2 current
      if (state === 0) { c.style.filter = ''; c.setAttribute('fill', '#fff'); c.setAttribute('stroke', LINE); return; }
      c.style.filter = blue && state === 2 ? 'drop-shadow(0 0 3px rgba(47, 91, 211, .25))' : '';
      if (blue) { c.setAttribute('fill', state === 2 ? ACC : AFILL); c.setAttribute('stroke', state === 2 ? ACC : ASTROKE); }
      else { c.setAttribute('fill', state === 2 ? CUR : FILL); c.setAttribute('stroke', state === 2 ? CUR : '#d2cec6'); }
    }

    function render(upTo) {
      const on = trained === 1;
      [...R.bPre, ...R.bCore, ...R.bCoda, ...R.pre, ...R.coda, ...R.rows.flat()].forEach(c => paint(c, 0));
      [R.bOut, R.out].forEach(o => { o.setAttribute('fill', '#fff'); o.setAttribute('stroke', LINE); });
      const lightMsg = blue => R.msgs.flat().forEach(g => { g.querySelector('rect').setAttribute('stroke', blue ? ACC : LINE); g.querySelector('text').style.fill = blue ? ACC : INK3; });
      const lightHalf = (s, c) => R.halves[s].parts.forEach(w => w.setAttribute('stroke', c ? ACC : '#e3dfd8'));
      R.trunk.setAttribute('stroke', '#e3dfd8'); lightMsg(false); lightHalf(0, false); lightHalf(1, false);
      for (let p = 1; p < N; p++) {
        R.rails[p].setAttribute('stroke', LINE); R.rails[p].removeAttribute('stroke-dasharray'); R.rails[p].style.opacity = 1;
        // same wiring at both stages: connected all the way; only the gate decides whether the signal gets through
        R.stubs[p].forEach(s => { s.setAttribute('stroke', LINE); s.removeAttribute('stroke-dasharray'); s.style.opacity = 1; });
        R.lows[p].forEach(s => { s.setAttribute('stroke', LINE); s.style.opacity = 1; });
        R.gates[p].forEach(g => {                       // step 0: off; after RL: on
          g.pill.setAttribute('fill', on ? TOG_FILL : '#efede8'); g.pill.setAttribute('stroke', on ? TOG_EDGE : '#d6d2ca');
          g.knob.setAttribute('stroke', on ? TOG_EDGE : '#cfcbc3');
          g.knob.style.transform = on ? 'translateX(6px)' : 'translateX(0px)';
        });
        R.gLbl[p].textContent = on ? 'gate ≠ 0' : 'gate = 0';
        R.gLbl[p].style.fill = on ? ACC : INK3;
        R.lbl[p].style.fill = INK3;
      }
      R.lbl[0].style.fill = INK3;
      let shown = false;
      for (let s = 0; s <= upTo && s < seq.length; s++) {
        const e = seq[s], cur = s === upTo, st = cur ? 2 : 1;
        if (e.pre !== undefined) { paint(R.pre[e.pre], st); paint(R.bPre[e.pre], st); }
        else if (e.fly) { if (!cur) R.rails[e.fly].setAttribute('stroke', ACC); else feedWire(e.fly, 0, on); }   // while current, the flow animation draws it
        else if (e.i !== undefined) {
          const blue = on && e.p > 0;
          paint(R.rows[e.p][e.i], st, blue);
          R.lbl[e.p].style.fill = blue ? ACC : INK;
          if (e.p === 0) paint(R.bCore[e.i], st);
          if (e.p > 0) { const gt = R.gates[e.p][e.i]; R.stubs[e.p][e.i].setAttribute('stroke', ACC); 
            if (cur && e.i + 1 < CORE) feedWire(e.p, e.i + 1, on);      // the next layer's wire is already filling
            if (blue) { const tc = cur ? BLUE : '#a9bcf0'; gt.pill.setAttribute('fill', tc); gt.pill.setAttribute('stroke', tc); gt.knob.setAttribute('stroke', tc); R.lows[e.p][e.i].setAttribute('stroke', ACC); } }   // step 0: blue stops at the off toggle
        }
        else if (e.bcoda !== undefined) paint(R.bCoda[e.bcoda], st);
        else if (e.bout) { R.bOut.setAttribute('fill', INK); R.bOut.setAttribute('stroke', INK); }
        else if (e.half !== undefined) lightHalf(e.half, true);
        else if (e.trunk) R.trunk.setAttribute('stroke', ACC);
        else if (e.msg !== undefined) lightMsg(true);
        else if (e.coda !== undefined) paint(R.coda[e.coda], st);
        else if (e.out) { const c = on ? ACC : INK; R.out.setAttribute('fill', c); R.out.setAttribute('stroke', c); }
        else if (e.cmp) shown = true;
      }
      R.sym.textContent = shown ? (on ? '≠' : '=') : '';
      R.sym.style.fill = on ? ACC : INK;
    }

    // the wire into layer i of pass p is lit ahead of the layer; pour() hides it until it is drawn
    function feedWire(p, i, on) {
      R.stubs[p][i].setAttribute('stroke', ACC);
      if (on) { R.lows[p][i].setAttribute('stroke', ACC); const g = R.gates[p][i]; g.pill.setAttribute('fill', BLUE); g.pill.setAttribute('stroke', BLUE); g.knob.setAttribute('stroke', BLUE); }
    }
    // stub (rail → toggle), then, if the gate is on, the low wire (toggle → layer); done before the layer lights
    function feed(p, i, delay) {
      pour(R.stubs[p][i], delay, 55);
      activate(p, i, delay + 55);                       // the toggle reacts the moment the line reaches it
      if (trained) {
        const g = R.gates[p][i], t = delay + 55;
        if (!reduceMotion) {                            // keep its resting colour until the line arrives
          g.pill.animate([{ fill: TOG_FILL, stroke: TOG_EDGE }, { fill: TOG_FILL, stroke: TOG_EDGE }], { duration: t });
          g.knob.animate([{ stroke: TOG_EDGE }, { stroke: TOG_EDGE }], { duration: t });
        }
        pour(R.lows[p][i], t, 40);
      }
    }

    // m flows along the rail: a blue stroke drawn progressively over the gray wire
    function fly(p, dur) {
      const path = R.rails[p];
      if (!path) return;
      // trunk first, then both sides of the rail together
      const t1 = dur * 0.18;
      const flows = R.railSegs.map((d, n) => {
        const f = el('path', { class: 'fx', d, fill: 'none', stroke: ACC, 'stroke-width': 1.3, style: 'pointer-events: none' }, svg);
        const L = f.getTotalLength();
        f.setAttribute('stroke-dasharray', `${L} ${L}`);
        const a = f.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: n ? dur - t1 : t1, delay: n ? t1 : 0, easing: n ? 'cubic-bezier(.2,0,.25,1)' : 'linear', fill: 'both' });
        return { f, a };
      });
      flows[1].a.onfinish = () => { path.setAttribute('stroke', ACC); flows.forEach(x => x.f.remove()); };
    }

    // a short wire fills downward (used for the stub into a toggle and the link into a layer)
    function pour(path, delay, dur = 160) {
      if (reduceMotion || !path) return;
      const L = path.getTotalLength();
      path.animate([{ strokeDasharray: `${L} ${L}`, strokeDashoffset: L }, { strokeDasharray: `${L} ${L}`, strokeDashoffset: 0 }],
                   { duration: dur, delay, easing: 'linear', fill: 'backwards' });
    }

    // a layer reads m: a ripple from its toggle when the gate is on, a blocked nudge when it is off
    function activate(p, i, delay = 0) {
      const g = R.gates[p] && R.gates[p][i];
      if (!g || reduceMotion) return;
      if (trained) {
        const ring = el('circle', { class: 'fx', cx: g.x, cy: g.y, r: 6, fill: 'none', stroke: BLUE, 'stroke-width': 0.9, opacity: 0, style: 'transform-box: fill-box; transform-origin: center; pointer-events: none' }, svg);
        const a = ring.animate([{ transform: 'scale(.8)', opacity: .35 }, { transform: 'scale(1.6)', opacity: 0 }], { duration: 520, delay, easing: 'cubic-bezier(.2,.7,.3,1)' });
        a.onfinish = () => ring.remove();
      } else {
        g.knob.animate([{ transform: 'translateX(0px)' }, { transform: 'translateX(1px)' }, { transform: 'translateX(0px)' }], { duration: 240, delay, easing: 'ease-out' });
      }
    }

    function tick() {
      // during the mode step the toggle tracks change colour column by column too, then react instantly again
      const flipping = !!seq[k].sw;
      if (flipping && pendingFlip) { trained = 1 - trained; pendingFlip = false; syncRL(); }   // the mode (and its button) changes exactly when the toggles flip
      R.gates.forEach(row => row && row.forEach((g, i) => { g.pill.style.transitionDelay = flipping ? `${i * STEP}ms` : '0ms'; }));
      render(k);
      const e = seq[k];
      // when the toggles switch on, each flashes a deeper blue and then fades to its resting pale blue
      if (e.sw && trained && !reduceMotion) R.gates.forEach(row => row && row.forEach((g, i) => {
        const o = { duration: 1100, delay: i * STEP, easing: 'ease-out' };
        g.pill.animate([{ fill: BLUE, stroke: BLUE }, { fill: TOG_FILL, stroke: TOG_EDGE }], o);
        g.knob.animate([{ stroke: BLUE }, { stroke: TOG_EDGE }], o);
      }));
      if (e.i !== undefined && e.p > 0) {
        if (e.i + 1 < CORE) feed(e.p, e.i + 1, 0);        // arrives (~95 ms) just before the next layer lights
      }
      if (e.trunk) pour(R.trunk, 0, 120);
      if (e.half !== undefined) R.halves[e.half].parts.forEach((w, i) => pour(w, 0, 260));
      if (e.fly) { fly(e.fly, e.d - 110); feed(e.fly, 0, e.d - 110); }   // rail, then the first layer's wire
      k += 1;
      if (k >= seq.length) { k = 0; if (auto) pendingFlip = true; }
      timer = setTimeout(() => { if (playing) tick(); }, e.d);
    }
    function syncRL() { rlBtns.forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.rl === trained))); }
    function restart() {
      clearTimeout(timer); cancelAnimationFrame(raf);
      svg.querySelectorAll('.fx').forEach(f => { f.getAnimations().forEach(a => a.cancel()); f.remove(); });   // drop anything half-drawn
      R.dots.forEach(d => d && d.setAttribute('opacity', 0));
      if (playing) tick(); else render(seq.length - 1);
    }
    function setN(n) {
      N = n; build(); buildSeq(); k = 0;
      nBtns.forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.loopN === n)));
      restart();
    }
    nBtns.forEach(b => b.addEventListener('click', () => setN(+b.dataset.loopN)));
    rlBtns.forEach(b => b.addEventListener('click', () => { auto = false; pendingFlip = false; trained = +b.dataset.rl; syncRL(); k = 0; restart(); }));
    toggle.addEventListener('click', () => { playing = !playing; toggle.textContent = playing ? 'Pause' : 'Play'; restart(); });
    toggle.textContent = playing ? 'Pause' : 'Play';
    syncRL();
    setN(N);
  }

  /* ------------------------------------------------------------------
     Demo: Adam on zero-initialized weights, noise-only vs. noise + signal.
  ------------------------------------------------------------------ */
  function randomWalkDemo() {
    const canvas = document.getElementById('rw');
    if (!canvas) return;
    const slider = document.getElementById('rw-signal');
    const out = document.getElementById('rw-signal-out');
    const cosOut = document.getElementById('rw-cos');
    const btn = document.getElementById('rw-resample');
    const W = 512, T = 200, LR = 1e-5, WARM = 10, B1 = 0.9, B2 = 0.999, EPS = 1e-15;
    let seed = 1;

    function rng(s) { // mulberry32 + Box–Muller
      let a = s >>> 0;
      const u = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      return () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
    }
    function simulate(signal, s) {
      const g = rng(s), dir = new Float64Array(W);
      for (let i = 0; i < W; i++) dir[i] = g() > 0 ? 1 : -1;
      const w = new Float64Array(W), m = new Float64Array(W), v = new Float64Array(W);
      const prev = new Float64Array(W), cur = new Float64Array(W);
      const curve = [0]; let cosSum = 0, cosN = 0;
      for (let t = 1; t <= T; t++) {
        const lr = LR * Math.min(1, t / WARM);
        let dot = 0, n1 = 0, n2 = 0;
        for (let i = 0; i < W; i++) {
          const gi = signal * dir[i] + g();
          cur[i] = gi;
          m[i] = B1 * m[i] + (1 - B1) * gi;
          v[i] = B2 * v[i] + (1 - B2) * gi * gi;
          const mh = m[i] / (1 - Math.pow(B1, t)), vh = v[i] / (1 - Math.pow(B2, t));
          w[i] -= lr * mh / (Math.sqrt(vh) + EPS);
          if (t > 1) { dot += gi * prev[i]; n1 += gi * gi; n2 += prev[i] * prev[i]; }
        }
        if (t > 1) { cosSum += dot / Math.sqrt(n1 * n2); cosN++; }
        prev.set(cur);
        let s1 = 0; for (let i = 0; i < W; i++) s1 += Math.abs(w[i]);
        curve.push(s1 / W);
      }
      return { curve, cos: cosSum / cosN };
    }

    function draw() {
      const signal = +slider.value;
      out.textContent = signal.toFixed(2);
      const noise = simulate(0, seed), sig = simulate(signal, seed + 7);
      cosOut.textContent = sig.cos.toFixed(3);

      const dpr = window.devicePixelRatio || 1;
      const cssW = canvas.clientWidth, cssH = 260;
      canvas.width = cssW * dpr; canvas.height = cssH * dpr; canvas.style.height = cssH + 'px';
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
      const pad = { l: 48, r: 14, t: 12, b: 30 };
      const pw = cssW - pad.l - pad.r, ph = cssH - pad.t - pad.b;
      const ymax = Math.max(1e-6, ...sig.curve, ...noise.curve) * 1.08;
      const X = t => pad.l + pw * t / T, Y = y => pad.t + ph * (1 - y / ymax);

      ctx.font = '11px Inter, sans-serif';
      ctx.fillStyle = C('--ink-3'); ctx.strokeStyle = C('--rule'); ctx.lineWidth = 1;
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      for (let j = 0; j <= 4; j++) {
        const yv = ymax * j / 4, yy = Math.round(Y(yv)) + 0.5;
        ctx.beginPath(); ctx.moveTo(pad.l, yy); ctx.lineTo(pad.l + pw, yy); ctx.stroke();
        ctx.fillText((yv * 1e4).toFixed(1), pad.l - 8, yy);
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      for (let t = 0; t <= T; t += 50) ctx.fillText(String(t), X(t), pad.t + ph + 8);
      ctx.save(); ctx.translate(12, pad.t + ph / 2); ctx.rotate(-Math.PI / 2); ctx.textBaseline = 'middle';
      ctx.fillText('mean |w|  (×10⁻⁴)', 0, 0); ctx.restore();

      const line = (c, color, dash, width) => {
        ctx.beginPath(); ctx.setLineDash(dash); ctx.strokeStyle = color; ctx.lineWidth = width;
        c.forEach((y, t) => t ? ctx.lineTo(X(t), Y(y)) : ctx.moveTo(X(t), Y(y)));
        ctx.stroke(); ctx.setLineDash([]);
      };
      line(noise.curve, C('--ink-3'), [5, 4], 1.6);
      line(sig.curve, C('--accent'), [], 2.2);
    }
    slider.addEventListener('input', draw);
    btn.addEventListener('click', () => { seed += 101; draw(); });
    let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(draw, 120); });
    draw();
  }

  heroLoop();
  randomWalkDemo();
})();
