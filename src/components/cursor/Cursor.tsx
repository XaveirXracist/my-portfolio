"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { bindPointer, pointer } from "@/lib/pointer";

/**
 * Global custom cursor:
 *  - crisp dot + lagging ring + soft purple light that follows slowly
 *  - a short fading comet trail (only visible on quick moves)
 *  - states driven by data attributes anywhere in the DOM:
 *      data-cursor="link" | "drag" | "view" | "text" | "hide"
 *      data-cursor-label="any short label"
 *  - publishes --cx / --cy on <html> so sections can light themselves
 * Disabled entirely on touch / coarse pointers.
 */
export default function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const trail = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    bindPointer();
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const root = document.documentElement;
    if (!fine) return;
    root.classList.add("has-custom-cursor");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const d = dot.current!;
    const r = ring.current!;
    const g = glow.current!;
    const lbl = label.current!;
    const cv = trail.current!;
    const ctx = cv.getContext("2d")!;

    gsap.set([d, r, g], { xPercent: -50, yPercent: -50, x: pointer.x, y: pointer.y });
    const dx = gsap.quickTo(d, "x", { duration: 0.08, ease: "power3" });
    const dy = gsap.quickTo(d, "y", { duration: 0.08, ease: "power3" });
    const rx = gsap.quickTo(r, "x", { duration: 0.42, ease: "power3" });
    const ry = gsap.quickTo(r, "y", { duration: 0.42, ease: "power3" });
    const gx = gsap.quickTo(g, "x", { duration: 1.1, ease: "power2" });
    const gy = gsap.quickTo(g, "y", { duration: 1.1, ease: "power2" });

    let visible = false;
    const show = (v: boolean) => {
      if (v === visible) return;
      visible = v;
      gsap.to([d, r, g], { opacity: v ? 1 : 0, duration: 0.3 });
    };

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      cv.width = window.innerWidth * dpr;
      cv.height = window.innerHeight * dpr;
      cv.style.width = window.innerWidth + "px";
      cv.style.height = window.innerHeight + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const pts: { x: number; y: number; life: number }[] = [];
    let lx = pointer.x;
    let ly = pointer.y;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      show(true);
      dx(e.clientX);
      dy(e.clientY);
      rx(e.clientX);
      ry(e.clientY);
      gx(e.clientX);
      gy(e.clientY);
      root.style.setProperty("--cx", e.clientX + "px");
      root.style.setProperty("--cy", e.clientY + "px");
      const sp = Math.hypot(e.clientX - lx, e.clientY - ly);
      if (!reduce && sp > 6) pts.push({ x: e.clientX, y: e.clientY, life: 1 });
      if (pts.length > 26) pts.shift();
      lx = e.clientX;
      ly = e.clientY;
    };

    let state = "";
    const setState = (s: string, text: string) => {
      if (s === state && lbl.textContent === text) return;
      state = s;
      lbl.textContent = text;
      const big = s === "drag" || s === "view" || (s === "link" && text);
      gsap.to(r, {
        width: big ? 92 : s === "link" ? 58 : s === "text" ? 6 : 38,
        height: big ? 92 : s === "link" ? 58 : s === "text" ? 34 : 38,
        borderRadius: s === "text" ? 4 : 999,
        backgroundColor:
          big ? "rgba(94,0,255,0.88)" : s === "link" ? "rgba(217,200,255,0.18)" : "rgba(217,200,255,0)",
        borderColor: big ? "rgba(255,255,255,0.0)" : "rgba(255,255,255,0.75)",
        opacity: s === "hide" ? 0 : 1,
        duration: 0.45,
        ease: "expo.out",
      });
      gsap.to(d, { scale: s === "link" || big ? 0 : s === "hide" ? 0 : 1, duration: 0.3 });
      gsap.to(lbl, { opacity: big && text ? 1 : 0, scale: big && text ? 1 : 0.6, duration: 0.3 });
      gsap.to(g, { scale: s === "link" || big ? 1.35 : 1, duration: 0.8 });
    };

    const onOver = (e: Event) => {
      const t = (e.target as HTMLElement)?.closest?.(
        "[data-cursor], a, button, input, textarea, [role='button']",
      ) as HTMLElement | null;
      if (!t) return setState("", "");
      const kind = t.dataset.cursor;
      const text = t.dataset.cursorLabel ?? (kind === "drag" ? "drag" : kind === "view" ? "view" : "");
      if (kind) return setState(kind, text);
      if (t.matches("input, textarea")) return setState("text", "");
      setState("link", text);
    };

    const onDown = () => gsap.to(r, { scale: 0.82, duration: 0.18 });
    const onUp = () => gsap.to(r, { scale: 1, duration: 0.5, ease: "elastic.out(1, 0.4)" });
    const onLeaveWin = () => show(false);

    const tick = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        p.life -= 0.045;
        if (p.life <= 0) continue;
        const rad = 1 + p.life * 5 * (i / pts.length);
        ctx.beginPath();
        ctx.fillStyle = `rgba(200, 175, 255, ${p.life * 0.45})`;
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      while (pts.length && pts[0].life <= 0) pts.shift();
    };
    gsap.ticker.add(tick);

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerover", onOver, { passive: true });
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    document.documentElement.addEventListener("pointerleave", onLeaveWin);

    return () => {
      root.classList.remove("has-custom-cursor");
      gsap.ticker.remove(tick);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.documentElement.removeEventListener("pointerleave", onLeaveWin);
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[200] hidden [@media(hover:hover)_and_(pointer:fine)]:block">
      <div
        ref={glow}
        className="absolute left-0 top-0 h-[420px] w-[420px] rounded-full opacity-0 mix-blend-screen"
        style={{
          background:
            "radial-gradient(circle, rgba(162,116,242,0.32) 0%, rgba(94,0,255,0.16) 35%, transparent 70%)",
        }}
      />
      <canvas ref={trail} className="absolute inset-0" />
      <div
        ref={ring}
        className="absolute left-0 top-0 flex h-[38px] w-[38px] items-center justify-center rounded-full border border-white/75 opacity-0"
      >
        <span
          ref={label}
          className="font-pixel text-[22px] leading-none tracking-wide text-white opacity-0"
        />
      </div>
      <div ref={dot} className="absolute left-0 top-0 h-[7px] w-[7px] rounded-full bg-white opacity-0 shadow-[0_0_12px_rgba(217,200,255,0.9)]" />
    </div>
  );
}
