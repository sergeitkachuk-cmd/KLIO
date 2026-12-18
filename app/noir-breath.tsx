"use client";

import { useEffect, useRef } from "react";

/* "Breathing" background: grid dots of the dark workspace light up at
   random — several at once, each on its own rhythm — so the page feels
   alive. Draws on a fixed canvas aligned to the 26px dot grid painted on
   the enclosing <main> (workspace, landing, login/signup); only a handful
   of dots are touched per frame. Hidden by CSS where it does not belong;
   static for prefers-reduced-motion.

   `overlay` (landing, auth): the canvas sits above the page and the grid is
   anchored to the viewport (the sky pattern there uses a fixed background),
   and a spark is drawn only while the point under it is bare sky — one of
   the `overlay` surfaces, never text, a card or a photo. */
const GRID = 26;
type Spark = { col: number; row: number; born: number; life: number; peak: number; green: boolean };

/* Bare sky: one of the sky surfaces, or a wide layout wrapper inside one
   (never text, a control, a card or a picture). */
function isSky(element: Element | null, surfaces: string, viewport: number) {
  if (!element) return false;
  if (element.matches(surfaces)) return true;
  if (element.closest("a,button,input,label,article,img,picture,video,canvas,svg,h1,h2,h3,h4,p,li,blockquote,figure")) return false;
  return Boolean(element.closest(surfaces)) && element.childElementCount > 0 && element.getBoundingClientRect().width > viewport * .6;
}

export function NoirBreath({ overlay }: { overlay?: string } = {}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const shell = canvas?.closest<HTMLElement>("main");
    const ctx = canvas?.getContext("2d");
    if (!canvas || !shell || !ctx) return;
    const motionDisabled = window.matchMedia(shell.classList.contains("cinematic-home")
      ? "(prefers-reduced-motion: reduce), (max-width: 700px)"
      : "(prefers-reduced-motion: reduce)");
    let frame = 0;
    let width = 0, height = 0, ratio = 1;
    const sparks: Spark[] = [];
    let nextSpawn = 0;
    const resize = () => {
      ratio = Math.min(2, window.devicePixelRatio || 1);
      width = window.innerWidth; height = window.innerHeight;
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (getComputedStyle(canvas).display === "none") return;
      const box = overlay ? { left: 0, top: 0, right: width, bottom: height } : shell.getBoundingClientRect();
      // Dot centres: padding-box origin (after the border) + half a tile;
      // in overlay mode the sky pattern is fixed, so the origin is the viewport.
      const ox = overlay ? GRID / 2 : box.left + shell.clientLeft + GRID / 2;
      const oy = overlay ? GRID / 2 : box.top + shell.clientTop + GRID / 2;
      const left = Math.max(box.left, 0), right = Math.min(box.right, width);
      const top = Math.max(box.top, 0), bottom = Math.min(box.bottom, height);
      ctx.clearRect(0, 0, width, height);
      if (right <= left || bottom <= top) return;

      // Keep roughly one lit dot per ~120 visible cells, spawning at
      // irregular moments so they never pulse in unison.
      const cells = ((right - left) / GRID) * ((bottom - top) / GRID);
      const target = Math.max(6, Math.min(34, Math.round(cells / 120)));
      if (now >= nextSpawn && sparks.length < target) {
        const burst = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < burst && sparks.length < target; i++) {
          const col = Math.floor((left - ox) / GRID + Math.random() * ((right - left) / GRID));
          const row = Math.floor((top - oy) / GRID + Math.random() * ((bottom - top) / GRID));
          sparks.push({ col, row, born: now + Math.random() * 500, life: 1600 + Math.random() * 2600, peak: .35 + Math.random() * .55, green: Math.random() < .14 });
        }
        nextSpawn = now + 90 + Math.random() * 420;
      }

      // Landing and auth pages are always dark; only the workspace has a paper theme.
      const paper = document.documentElement.dataset.theme === "light" && shell.classList.contains("workspace-shell");
      for (let i = sparks.length - 1; i >= 0; i--) {
        const spark = sparks[i];
        const t = (now - spark.born) / spark.life;
        if (t >= 1) { sparks.splice(i, 1); continue; }
        if (t <= 0) continue;
        const alpha = Math.sin(Math.PI * t) ** 2 * spark.peak;
        const x = ox + spark.col * GRID, y = oy + spark.row * GRID;
        if (x < left || x > right || y < top || y > bottom) continue;
        if (overlay && !isSky(document.elementFromPoint(x, y), overlay, width)) continue;
        const tone = spark.green ? (paper ? "46,150,84" : "159,240,180") : (paper ? "24,24,24" : "255,255,255");
        const halo = ctx.createRadialGradient(x, y, 0, x, y, 9);
        halo.addColorStop(0, `rgba(${tone},${alpha * .45})`);
        halo.addColorStop(1, `rgba(${tone},0)`);
        ctx.fillStyle = halo;
        ctx.fillRect(x - 9, y - 9, 18, 18);
        ctx.fillStyle = `rgba(${tone},${Math.min(1, alpha * 1.4)})`;
        ctx.beginPath(); ctx.arc(x, y, 1.15, 0, Math.PI * 2); ctx.fill();
      }
    };
    const syncMotion = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      if (motionDisabled.matches) return;
      resize();
      window.addEventListener("resize", resize);
      frame = requestAnimationFrame(draw);
    };
    motionDisabled.addEventListener("change", syncMotion);
    syncMotion();
    return () => {
      cancelAnimationFrame(frame);
      motionDisabled.removeEventListener("change", syncMotion);
      window.removeEventListener("resize", resize);
    };
  }, [overlay]);
  return <canvas ref={ref} className={`noir-breath${overlay ? " is-overlay" : ""}`} aria-hidden="true"/>;
}
