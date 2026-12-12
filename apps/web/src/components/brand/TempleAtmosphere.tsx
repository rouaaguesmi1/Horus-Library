import React, { useEffect, useRef } from 'react';

/**
 * The air inside the temple. Deliberately quiet: a distant sun low on the horizon, faint sacred
 * geometry turning imperceptibly, sparse stars, golden dust drifting upward, and a few hieroglyph
 * silhouettes at the edge of visibility. One canvas at ~24 fps, paused when the tab is hidden,
 * drawn once (still) for reduced-motion users.
 */

export const HIEROGLYPH_FONT = "'Noto Sans Egyptian Hieroglyphs', 'Segoe UI Historic', serif";

const GLYPHS = ['𓋹', '𓂀', '𓇳', '𓆣', '𓊽', '𓆄', '𓅝', '𓏛', '𓇯'];

interface Star { x: number; y: number; r: number; phase: number; speed: number }
interface Mote { x: number; y: number; r: number; vy: number; vx: number; life: number; max: number }
interface Glyph { x: number; y: number; ch: string; size: number; vy: number; life: number; max: number }

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Flower of life + concentric rings, rendered once to an offscreen canvas. */
function buildGeometry(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const cx = size / 2;
  const r = size / 9;
  g.strokeStyle = 'rgba(230, 201, 121, 1)';
  g.lineWidth = 1;
  const centers: Array<[number, number]> = [[0, 0]];
  for (let ring = 1; ring <= 2; ring++) {
    for (let k = 0; k < 6 * ring; k++) {
      const side = Math.floor(k / ring);
      const step = k % ring;
      const a1 = (side * Math.PI) / 3;
      const a2 = ((side + 1) * Math.PI) / 3;
      const x = ring * r * Math.cos(a1) + step * r * (Math.cos(a2) - Math.cos(a1));
      const y = ring * r * Math.sin(a1) + step * r * (Math.sin(a2) - Math.sin(a1));
      centers.push([x, y]);
    }
  }
  for (const [x, y] of centers) {
    g.beginPath();
    g.arc(cx + x, cx + y, r, 0, Math.PI * 2);
    g.stroke();
  }
  for (const k of [3, 3.6, 4.2]) {
    g.beginPath();
    g.arc(cx, cx, r * k, 0, Math.PI * 2);
    g.stroke();
  }
  // twelve hour-lines of the night sky
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r * 3, cx + Math.sin(a) * r * 3);
    g.lineTo(cx + Math.cos(a) * r * 4.2, cx + Math.sin(a) * r * 4.2);
    g.stroke();
  }
  return c;
}

export const TempleAtmosphere: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0, height = 0;
    let stars: Star[] = [], motes: Mote[] = [], glyphs: Glyph[] = [];
    let geometry: HTMLCanvasElement | null = null;

    const newMote = (anywhere: boolean): Mote => ({
      x: rand(0, width), y: anywhere ? rand(0, height) : height + 8,
      r: rand(0.5, 1.6), vy: rand(0.12, 0.4), vx: rand(-0.08, 0.08), life: 0, max: rand(600, 1300)
    });
    const newGlyph = (anywhere: boolean): Glyph => ({
      x: Math.random() < 0.5 ? rand(0.02, 0.2) * width : rand(0.8, 0.98) * width, // edges only: never behind the work
      y: anywhere ? rand(0.2, 1) * height : height + 40,
      ch: GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
      size: rand(22, 40), vy: rand(0.05, 0.14), life: 0, max: rand(2400, 4000)
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const area = (width * height) / 1_000_000;
      stars = Array.from({ length: Math.round(110 * area) }, () => ({
        x: rand(0, width), y: rand(0, height), r: rand(0.25, 1.1), phase: rand(0, Math.PI * 2), speed: rand(0.3, 1.2)
      }));
      motes = Array.from({ length: Math.round(26 * area) }, () => newMote(true));
      glyphs = Array.from({ length: 6 }, () => newGlyph(true));
      geometry = buildGeometry(Math.round(Math.max(width, height) * 1.1));
    };

    const render = (t: number) => {
      // Radial temple light: warm below, violet depth above
      const bg = ctx.createRadialGradient(width * 0.5, height * 1.05, 0, width * 0.5, height * 0.6, Math.max(width, height) * 0.9);
      bg.addColorStop(0, '#1d1209');
      bg.addColorStop(0.35, '#110a1b');
      bg.addColorStop(1, '#08060D');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Sacred geometry, turning once every ~40 minutes
      if (geometry) {
        ctx.save();
        ctx.globalAlpha = 0.035;
        ctx.translate(width * 0.5, height * 0.55);
        ctx.rotate(t * 0.0000026);
        ctx.drawImage(geometry, -geometry.width / 2, -geometry.height / 2);
        ctx.restore();
      }

      // A distant sun on the horizon
      const sx = width * 0.5, sy = height * 1.02;
      const R = Math.min(width, height) * 0.22 * (1 + Math.sin(t * 0.00035) * 0.02);
      const sun = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 3);
      sun.addColorStop(0, 'rgba(244, 223, 164, 0.16)');
      sun.addColorStop(0.3, 'rgba(198, 155, 66, 0.07)');
      sun.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, width, height);

      for (const s of stars) {
        const a = 0.15 + 0.45 * (0.5 + 0.5 * Math.sin(t * 0.001 * s.speed + s.phase));
        ctx.fillStyle = `rgba(233, 225, 207, ${a * 0.55})`;
        ctx.fillRect(s.x, s.y, s.r * 1.4, s.r * 1.4);
      }

      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.y -= m.vy;
        m.x += m.vx;
        m.life++;
        if (m.life > m.max || m.y < -10) { motes[i] = newMote(false); continue; }
        const fade = Math.max(0, Math.min(1, m.life / 90, (m.max - m.life) / 140));
        ctx.fillStyle = `rgba(230, 201, 121, ${0.5 * fade})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < glyphs.length; i++) {
        const g = glyphs[i];
        g.y -= g.vy;
        g.life++;
        if (g.life > g.max || g.y < -60) { glyphs[i] = newGlyph(false); continue; }
        const fade = Math.max(0, Math.min(1, g.life / 300, (g.max - g.life) / 400));
        ctx.font = `${g.size}px ${HIEROGLYPH_FONT}`;
        ctx.fillStyle = `rgba(198, 155, 66, ${0.07 * fade})`;
        ctx.fillText(g.ch, g.x, g.y);
      }
    };

    let raf = 0, last = 0;
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      if (t - last < 42) return; // ~24 fps
      last = t;
      render(t);
    };
    const start = () => { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(frame); };

    resize();
    const onResize = () => { resize(); render(performance.now()); };
    const onVisibility = () => { if (!reduceMotion) start(); };
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);
    document.fonts?.ready.then(() => render(performance.now()));

    if (reduceMotion) render(0); else start();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none" style={{ zIndex: 0 }} aria-hidden="true" />;
};
