/* global React */
const { useEffect, useRef } = React;

/**
 * NeuralBackground — animated neural network on canvas.
 * Nodes drift slowly, connect to nearest neighbors with flickering synapses.
 * Pulses (action potentials) travel along connections.
 * When `intensity` is high (e.g. during generation), pulses spawn faster and brighter.
 */
function NeuralBackground({ intensity = 1, density = 0.6, mouseTrack = true }) {
  const canvasRef = useRef(null);
  const stateRef = useRef({
    nodes: [],
    pulses: [],
    mouse: { x: -9999, y: -9999, active: false },
    intensity: intensity,
    raf: 0,
    lastSpawn: 0,
  });

  // Keep latest intensity available inside the rAF loop without restarting it.
  useEffect(() => { stateRef.current.intensity = intensity; }, [intensity]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let W = 0, H = 0;
    const resize = () => {
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    const seed = () => {
      const target = Math.round((W * H) / 26000 * density);
      const nodes = [];
      for (let i = 0; i < target; i++) {
        nodes.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.08,
          vy: (Math.random() - 0.5) * 0.08,
          r: 0.8 + Math.random() * 1.6,
          phase: Math.random() * Math.PI * 2,
          // hue between violet (270) and cyan (190) — interpolate
          hue: Math.random() < 0.55 ? 265 + Math.random() * 25 : 185 + Math.random() * 20,
        });
      }
      stateRef.current.nodes = nodes;
    };

    const onMouse = (e) => {
      const rect = canvas.getBoundingClientRect();
      stateRef.current.mouse.x = e.clientX - rect.left;
      stateRef.current.mouse.y = e.clientY - rect.top;
      stateRef.current.mouse.active = true;
    };
    const onLeave = () => { stateRef.current.mouse.active = false; };

    if (mouseTrack) {
      window.addEventListener("mousemove", onMouse, { passive: true });
      window.addEventListener("mouseleave", onLeave);
    }
    window.addEventListener("resize", resize);
    resize();

    const MAX_DIST = 140;
    const MAX_DIST_SQ = MAX_DIST * MAX_DIST;

    const tick = (t) => {
      const s = stateRef.current;
      const nodes = s.nodes;
      const intens = s.intensity;

      ctx.clearRect(0, 0, W, H);

      // 1. Update node positions (slow drift)
      for (const n of nodes) {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < -20) n.x = W + 20; else if (n.x > W + 20) n.x = -20;
        if (n.y < -20) n.y = H + 20; else if (n.y > H + 20) n.y = -20;

        // Mouse attraction (very subtle)
        if (s.mouse.active) {
          const dx = s.mouse.x - n.x;
          const dy = s.mouse.y - n.y;
          const dsq = dx*dx + dy*dy;
          if (dsq < 180*180 && dsq > 1) {
            const f = 0.0006 * (1 - Math.sqrt(dsq) / 180);
            n.vx += dx * f;
            n.vy += dy * f;
          }
        }
        // friction
        n.vx *= 0.995; n.vy *= 0.995;
        // clamp
        const sp = Math.hypot(n.vx, n.vy);
        if (sp > 0.4) { n.vx *= 0.4/sp; n.vy *= 0.4/sp; }
      }

      // 2. Build edges (nearest neighbors). Draw connections.
      // Each node drawn twice not needed — just iterate i<j.
      const edges = [];
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x, dy = a.y - b.y;
          const dsq = dx*dx + dy*dy;
          if (dsq < MAX_DIST_SQ) {
            const d = Math.sqrt(dsq);
            const alpha = (1 - d / MAX_DIST) * 0.28 * (0.6 + intens * 0.4);
            // gradient line
            const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
            grad.addColorStop(0, `hsla(${a.hue}, 90%, 70%, ${alpha})`);
            grad.addColorStop(1, `hsla(${b.hue}, 90%, 70%, ${alpha})`);
            ctx.strokeStyle = grad;
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
            edges.push([i, j, d]);
          }
        }
      }

      // 3. Spawn pulses on edges occasionally (more often when intensity is high)
      const spawnRate = 80 / Math.max(intens, 0.4); // ms between pulses
      if (t - s.lastSpawn > spawnRate && edges.length > 0) {
        s.lastSpawn = t;
        const pulsesToSpawn = intens > 1.4 ? 3 : intens > 1 ? 2 : 1;
        for (let k = 0; k < pulsesToSpawn; k++) {
          const e = edges[(Math.random() * edges.length) | 0];
          if (!e) continue;
          s.pulses.push({
            from: e[0],
            to: e[1],
            t: 0,
            speed: 0.012 + Math.random() * 0.018,
            hue: nodes[e[0]].hue,
          });
        }
      }

      // 4. Draw pulses
      const remaining = [];
      for (const p of s.pulses) {
        p.t += p.speed * (0.7 + intens * 0.5);
        if (p.t >= 1) continue;
        const a = nodes[p.from], b = nodes[p.to];
        if (!a || !b) continue;
        const x = a.x + (b.x - a.x) * p.t;
        const y = a.y + (b.y - a.y) * p.t;
        // glow
        const r = 4 + intens * 1.5;
        const grd = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
        grd.addColorStop(0, `hsla(${p.hue}, 100%, 80%, ${0.9})`);
        grd.addColorStop(0.4, `hsla(${p.hue}, 100%, 70%, ${0.35})`);
        grd.addColorStop(1, `hsla(${p.hue}, 100%, 70%, 0)`);
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(x, y, r * 4, 0, Math.PI * 2);
        ctx.fill();
        // bright core
        ctx.fillStyle = `hsla(${p.hue}, 100%, 92%, 1)`;
        ctx.beginPath();
        ctx.arc(x, y, 1.6, 0, Math.PI * 2);
        ctx.fill();
        remaining.push(p);
      }
      s.pulses = remaining;

      // 5. Draw nodes (on top)
      for (const n of nodes) {
        n.phase += 0.012;
        const breathe = 0.55 + 0.45 * (Math.sin(n.phase) * 0.5 + 0.5);
        const glow = 0.4 + intens * 0.3;
        // halo
        const haloR = n.r * 6;
        const grd = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, haloR);
        grd.addColorStop(0, `hsla(${n.hue}, 90%, 75%, ${0.25 * breathe * glow})`);
        grd.addColorStop(1, `hsla(${n.hue}, 90%, 75%, 0)`);
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(n.x, n.y, haloR, 0, Math.PI * 2);
        ctx.fill();
        // core
        ctx.fillStyle = `hsla(${n.hue}, 95%, 82%, ${0.7 * breathe})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
      }

      s.raf = requestAnimationFrame(tick);
    };

    s_init: {
      stateRef.current.raf = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(stateRef.current.raf);
      window.removeEventListener("resize", resize);
      if (mouseTrack) {
        window.removeEventListener("mousemove", onMouse);
        window.removeEventListener("mouseleave", onLeave);
      }
    };
  }, [density, mouseTrack]);

  return (
    <div className="neural-bg" aria-hidden="true">
      {/* radial vignette behind canvas */}
      <div style={{
        position: "absolute", inset: 0,
        background: "radial-gradient(ellipse at 20% 0%, rgba(139,92,246,0.18), transparent 50%), radial-gradient(ellipse at 80% 100%, rgba(34,211,238,0.13), transparent 55%), radial-gradient(ellipse at 50% 50%, rgba(236,72,153,0.05), transparent 70%)",
      }} />
      <canvas ref={canvasRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      {/* film grain */}
      <div style={{
        position: "absolute", inset: 0,
        backgroundImage: "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='0.5'/></svg>\")",
        opacity: 0.06,
        mixBlendMode: "overlay",
      }} />
    </div>
  );
}

window.NeuralBackground = NeuralBackground;
