"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "@/lib/gsap";
import { bindPointer, pointer } from "@/lib/pointer";
import { profile } from "@/lib/content";

const PHRASE = "designer  >  vibe coder  >  creator  >  ";
const DOTS = 5;

/**
 * Slide 1 — the loader from the Figma ("designer > vibe coder > creator" +
 * the lilac LOADING….. pill), turned into a little playground:
 *  - three looping title rows with depth, tilting & skewing with the cursor
 *  - five gooey dots that bounce, then stretch and trail toward the cursor
 *  - the pill fills with real progress (fonts, page, 3D model warm-up)
 *  - exit: dots fuse, a violet portal swallows the screen, the hero is revealed
 */
export default function Loader({ onReveal, onDone }: { onReveal: () => void; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const tracks = useRef<(HTMLDivElement | null)[]>([]);
  const pill = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLSpanElement>(null);
  const anchors = useRef<(HTMLSpanElement | null)[]>([]);
  const dots = useRef<(HTMLDivElement | null)[]>([]);
  const portal = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    bindPointer();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = gsap.context(() => {
      // ---------- marquee rows ----------
      tracks.current.forEach((t, i) => {
        if (!t) return;
        const dir = i % 2 === 0 ? -1 : 1;
        gsap.fromTo(
          t,
          { xPercent: dir < 0 ? 0 : -50 },
          { xPercent: dir < 0 ? -50 : 0, duration: i === 1 ? 22 : 32, ease: "none", repeat: -1 },
        );
      });
      gsap.from(rows.current, {
        yPercent: (i: number) => (i - 1) * 120,
        opacity: 0,
        filter: "blur(14px)",
        duration: 1.4,
        ease: "expo.out",
        stagger: 0.08,
      });
      gsap.from(pill.current, { scale: 0.6, opacity: 0, duration: 1.2, ease: "elastic.out(1, 0.6)", delay: 0.25 });

      // ---------- dots + cursor physics ----------
      const state = Array.from({ length: DOTS }, () => ({ x: 0, y: 0, vx: 0, vy: 0 }));
      let init = false;
      let smX = 0;
      let skew = 0;
      let lastPX = pointer.x;
      let fused = 0; // 0..1 exit fuse factor
      const tick = (time: number) => {
        const W = window.innerWidth;
        // rows: depth parallax + velocity skew
        const vel = pointer.x - lastPX;
        lastPX = pointer.x;
        skew += (gsap.utils.clamp(-10, 10, vel * 0.35) - skew) * 0.08;
        smX += ((pointer.active ? pointer.nx : 0) - smX) * 0.06;
        if (!reduce) {
          rows.current.forEach((r, i) => {
            if (!r) return;
            const depth = [0.6, 1, 1.4][i];
            r.style.transform = `translate3d(${-smX * 40 * depth}px, ${pointer.active ? pointer.ny * -14 * depth : 0}px, 0) skewX(${skew * depth}deg)`;
          });
          if (stage.current)
            stage.current.style.transform = `perspective(1200px) rotateX(${(pointer.active ? pointer.ny : 0) * 7}deg) rotateY(${smX * -9}deg)`;
        }
        // dots
        const pr = pill.current?.getBoundingClientRect();
        anchors.current.forEach((a, i) => {
          const el = dots.current[i];
          if (!a || !el) return;
          const b = a.getBoundingClientRect();
          let hx = b.left + b.width / 2;
          let hy = b.top + b.height / 2;
          if (fused > 0 && pr) {
            hx += (pr.left + pr.width / 2 - hx) * fused;
            hy += (pr.top + pr.height / 2 - hy) * fused;
          }
          const s = state[i];
          if (!init) {
            s.x = hx;
            s.y = hy;
          }
          const bounce = reduce ? 0 : -Math.abs(Math.sin(time * 4.2 - i * 0.55)) * 11 * (1 - fused);
          let tx = hx;
          let ty = hy + bounce;
          if (pointer.active && !reduce && fused === 0) {
            const dx = pointer.x - hx;
            const dy = pointer.y - hy;
            const d = Math.hypot(dx, dy);
            const R = Math.min(320, W * 0.4);
            if (d < R) {
              const f = Math.pow(1 - d / R, 1.1) * (0.85 - i * 0.07);
              tx += dx * f;
              ty += dy * f;
            }
          }
          // spring with per-dot lag => trailing chain
          const k = 0.11 - i * 0.012;
          s.vx = (s.vx + (tx - s.x) * k) * 0.72;
          s.vy = (s.vy + (ty - s.y) * k) * 0.72;
          s.x += s.vx;
          s.y += s.vy;
          const sp = Math.hypot(s.vx, s.vy);
          const stretch = Math.min(sp / 14, 0.9);
          const ang = Math.atan2(s.vy, s.vx);
          el.style.transform = `translate3d(${s.x}px, ${s.y}px, 0) translate(-50%, -50%) rotate(${ang}rad) scale(${1 + stretch}, ${1 - stretch * 0.45})`;
        });
        init = true;
      };
      const tickFn = () => tick(gsap.ticker.time);
      gsap.ticker.add(tickFn);

      // ---------- progress ----------
      const minTime = reduce ? 0.9 : 2.8;
      const start = performance.now();
      let real = 0.1;
      const bump = (v: number) => (real = Math.min(1, real + v));
      document.fonts?.ready.then(() => bump(0.3));
      if (document.readyState === "complete") bump(0.3);
      else window.addEventListener("load", () => bump(0.3), { once: true });
      const img = new Image();
      img.onload = () => bump(0.3);
      img.onerror = () => bump(0.3);
      img.src = "/images/lucky-portrait.png";
      const prog = { v: 0 };
      let finished = false;

      const progTick = () => {
        const t = Math.min(1, (performance.now() - start) / (minTime * 1000));
        const target = Math.min(real, t);
        prog.v += (target - prog.v) * 0.08;
        if (target >= 1 && prog.v > 0.995) prog.v = 1;
        if (fill.current) fill.current.style.transform = `scaleX(${prog.v})`;
        if (counter.current) counter.current.textContent = String(Math.round(prog.v * 100)).padStart(3, "0");
        if (prog.v === 1 && !finished) {
          finished = true;
          gsap.ticker.remove(progTick);
          exit();
        }
      };
      gsap.ticker.add(progTick);

      const exit = () => {
        if (word.current) word.current.textContent = "READY";
        const tl = gsap.timeline({ delay: 0.35 });
        if (reduce) {
          tl.call(onReveal).to(root.current, { opacity: 0, duration: 0.6 }).call(() => {
            gsap.ticker.remove(tickFn);
            setGone(true);
            onDone();
          });
          return;
        }
        const pr = pill.current!.getBoundingClientRect();
        const cx = pr.left + pr.width / 2;
        const cy = pr.top + pr.height / 2;
        const cover = Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, window.innerHeight - cy)) * 2.2;
        gsap.set(portal.current, { left: cx, top: cy, width: cover, height: cover });
        const f = { v: 0 };
        tl.to(f, { v: 1, duration: 0.55, ease: "power3.in", onUpdate: () => (fused = f.v) })
          .to(rows.current[0], { yPercent: -260, opacity: 0, filter: "blur(10px)", duration: 0.9, ease: "expo.in" }, 0)
          .to(rows.current[2], { yPercent: 260, opacity: 0, filter: "blur(10px)", duration: 0.9, ease: "expo.in" }, 0)
          .to(rows.current[1], { scale: 1.6, opacity: 0, filter: "blur(18px)", duration: 0.9, ease: "expo.in" }, 0.1)
          .to(pill.current, { scaleX: 0.25, opacity: 0, duration: 0.5, ease: "back.in(2)" }, 0.25)
          .fromTo(
            portal.current,
            { scale: 0 },
            { scale: 1, duration: 1.05, ease: "expo.inOut" },
            0.5,
          )
          .call(onReveal, [], 1.25)
          .to(root.current, { opacity: 0, duration: 0.9, ease: "power2.out" }, 1.45)
          .call(
            () => {
              gsap.ticker.remove(tickFn);
              setGone(true);
              onDone();
            },
            [],
            2.35,
          );
      };

      return () => {
        gsap.ticker.remove(tickFn);
        gsap.ticker.remove(progTick);
      };
    }, root);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (gone) return null;

  const rowText = PHRASE.repeat(4);

  return (
    <div
      ref={root}
      className="fixed inset-0 z-[150] overflow-hidden"
      role="status"
      aria-live="polite"
      aria-label="Loading Lucky Sain's portfolio"
    >
      <div className="ambient !absolute" />
      <svg className="absolute h-0 w-0" aria-hidden>
        <filter id="goo">
          <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="b" />
          <feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" />
        </filter>
      </svg>

      <div className="section-pad absolute inset-x-0 top-0 flex items-center justify-between py-7">
        <span className="font-sans text-[15px] text-white">{profile.handle}</span>
        <span className="font-pixel text-[26px] leading-none text-white/80">
          <span ref={counter}>000</span>
          <span className="text-lavender">%</span>
        </span>
      </div>

      <div ref={stage} className="absolute inset-0 flex flex-col items-center justify-center gap-[2.2vw] will-change-transform">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            ref={(el) => {
              rows.current[i] = el;
            }}
            className="w-full overflow-visible whitespace-nowrap will-change-transform"
          >
            <div
              ref={(el) => {
                tracks.current[i] = el;
              }}
              className={`inline-flex will-change-transform font-display leading-[1.6] ${
                i === 1
                  ? "text-[clamp(26px,4.4vw,72px)] text-white"
                  : "text-outline text-[clamp(20px,3vw,48px)] opacity-60"
              }`}
            >
              <span className="pr-[0.5em]">{rowText}</span>
              <span className="pr-[0.5em]" aria-hidden>
                {rowText}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Lilac pill — exactly where the Figma put it */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div
          ref={pill}
          className="relative flex h-[clamp(58px,6.6vw,96px)] items-center gap-[0.6em] overflow-hidden rounded-full bg-lilac px-[1.4em] font-display text-[clamp(18px,2.6vw,40px)] text-white shadow-[0_20px_80px_-10px_rgba(94,0,255,0.7)]"
        >
          <div
            ref={fill}
            className="absolute inset-0 origin-left scale-x-0 bg-gradient-to-r from-violet/70 via-[#8b4dff]/60 to-lavender/40"
          />
          <span ref={word} className="relative leading-none">
            LOADING
          </span>
          <span className="relative flex items-center gap-[0.32em] pt-[0.15em]">
            {Array.from({ length: DOTS }).map((_, i) => (
              <span
                key={i}
                ref={(el) => {
                  anchors.current[i] = el;
                }}
                className="block h-[0.32em] w-[0.32em]"
              />
            ))}
          </span>
        </div>
      </div>

      {/* gooey dot layer (viewport space) */}
      <div className="pointer-events-none absolute inset-0" style={{ filter: "url(#goo)" }}>
        {Array.from({ length: DOTS }).map((_, i) => (
          <div
            key={i}
            ref={(el) => {
              dots.current[i] = el;
            }}
            className="absolute left-0 top-0 h-[clamp(9px,0.95vw,15px)] w-[clamp(9px,0.95vw,15px)] rounded-full bg-white will-change-transform"
          />
        ))}
      </div>

      <div
        ref={portal}
        className="absolute -translate-x-1/2 -translate-y-1/2 scale-0 rounded-full"
        style={{
          background:
            "radial-gradient(circle, #f4efff 0%, #c9b1ff 18%, #8a4dff 40%, #5e00ff 62%, #2a0a78 100%)",
        }}
      />

      <p className="font-hand absolute bottom-8 left-1/2 -translate-x-1/2 text-center text-[clamp(18px,1.6vw,24px)] text-white/70">
        psst… move your cursor (or finger) around
      </p>
    </div>
  );
}
