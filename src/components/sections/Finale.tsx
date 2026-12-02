"use client";

import { useEffect, useRef } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { bindPointer, pointer } from "@/lib/pointer";
import { scrollToTarget } from "@/components/SmoothScroll";
import Magnetic from "@/components/cursor/Magnetic";

const DEC_LETTERS = "DECEMBER".split("");
const YEAR_DIGITS = "2027".split("");

type Star = {
  x: number;
  y: number;
  r: number;
  depth: number;
  phase: number;
  speed: number;
  tint: string;
};

type BurstParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  streak: boolean;
};

/**
 * Slide 7 — THE GRAND FINALE – DECEMBER × 2027
 *
 * Pinned GSAP ScrollTrigger cinematic finale seamlessly deepening from Contact:
 *   1. Immersive purple/lavender atmosphere + twinkling starfield
 *   2. DECEMBER reveals letter-by-letter with scale, blur & motion
 *   3. Tasteful BOOM moment: radial light burst, expanding concentric rings,
 *      light streaks & Canvas 2D particle explosion
 *   4. 2027 emerges in massive sculpted 3D-depth glowing typography
 *   5. Personal declaration:
 *        "December is here."
 *        "2027 WILL BE CRAZY."
 *        "I assure you."
 *        "I'm manifesting it. I'm building it. And I'm making it happen."
 *   6. Hold plateau + animated calligraphic signature + "THE JOURNEY CONTINUES ↗"
 *   7. Subtle cursor parallax across typography, rings & starfield + full reduced-motion support
 */
export default function Finale() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boomTriggerRef = useRef<(() => void) | null>(null);
  const boomIntensityRef = useRef(0);

  // Canvas 2D starfield + light streaks + BOOM particle burst
  useEffect(() => {
    bindPointer();
    const cv = canvasRef.current;
    const sec = sectionRef.current;
    if (!cv || !sec) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = window.innerWidth;
    let h = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      w = sec.clientWidth || window.innerWidth;
      h = sec.clientHeight || window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = w * dpr;
      cv.height = h * dpr;
      cv.style.width = `${w}px`;
      cv.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const palette = ["#ffffff", "#f4efff", "#d9c8ff", "#a274f2", "#8b4dff"];
    const starCount = w < 768 ? 55 : 105;
    const stars: Star[] = Array.from({ length: starCount }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.7 + Math.random() * 1.9,
      depth: 0.3 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
      speed: 0.6 + Math.random() * 1.4,
      tint: palette[Math.floor(Math.random() * palette.length)],
    }));

    const bursts: BurstParticle[] = [];

    const spawnBoom = () => {
      if (reduce) return;
      const cx = w / 2;
      const cy = h / 2;
      const count = w < 768 ? 64 : 115;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = 2.6 + Math.random() * (w < 768 ? 8 : 13);
        const streak = i % 3 === 0;
        bursts.push({
          x: cx + Math.cos(ang) * 14,
          y: cy + Math.sin(ang) * 14,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          size: streak ? 1.5 + Math.random() * 1.6 : 1.4 + Math.random() * 3.2,
          life: 1,
          maxLife: 0.9 + Math.random() * 0.9,
          color: palette[Math.floor(Math.random() * palette.length)],
          streak,
        });
      }
      if (bursts.length > 260) bursts.splice(0, bursts.length - 260);
    };
    boomTriggerRef.current = spawnBoom;

    let visible = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
      },
      { rootMargin: "200px" },
    );
    io.observe(sec);

    let raf = 0;
    let px = 0;
    let py = 0;
    let t0 = performance.now();

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (!visible) return;
      const dt = Math.min((now - t0) / 1000, 0.05);
      t0 = now;

      const targetX = pointer.active && !reduce ? pointer.nx * 28 : Math.sin(now * 0.0004) * 10;
      const targetY = pointer.active && !reduce ? pointer.ny * 18 : Math.cos(now * 0.0003) * 8;
      px += (targetX - px) * 0.05;
      py += (targetY - py) * 0.05;

      ctx.clearRect(0, 0, w, h);

      // Floating stars & ambient luminous dust
      for (const s of stars) {
        const twinkle = reduce ? 0.65 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * 0.001 * s.speed + s.phase));
        const sx = (s.x - px * s.depth + w) % w;
        const sy = (s.y - py * s.depth + h) % h;
        ctx.globalAlpha = twinkle * (0.55 + boomIntensityRef.current * 0.45);
        ctx.fillStyle = s.tint;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();

        // Subtle 4-point star glint on brighter stars
        if (s.r > 1.95) {
          ctx.strokeStyle = s.tint;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(sx - s.r * 2.8, sy);
          ctx.lineTo(sx + s.r * 2.8, sy);
          ctx.moveTo(sx, sy - s.r * 2.8);
          ctx.lineTo(sx, sy + s.r * 2.8);
          ctx.stroke();
        }
      }

      // BOOM burst particles + radial light streaks
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.x += b.vx;
        b.y += b.vy;
        b.vx *= 0.962;
        b.vy *= 0.962;
        b.life -= dt / b.maxLife;
        if (b.life <= 0) {
          bursts.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, b.life);
        if (b.streak) {
          ctx.strokeStyle = b.color;
          ctx.lineWidth = b.size;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.lineTo(b.x - b.vx * 3.8, b.y - b.vy * 3.8);
          ctx.stroke();
        } else {
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.size * (0.5 + b.life * 0.6), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, []);

  // Subtle 3D cursor tilt on the entire Finale stage
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const rx = gsap.quickTo(el, "rotateY", { duration: 1.0, ease: "power3" });
    const ry = gsap.quickTo(el, "rotateX", { duration: 1.0, ease: "power3" });
    const tx = gsap.quickTo(el, "x", { duration: 1.0, ease: "power3" });
    const ty = gsap.quickTo(el, "y", { duration: 1.0, ease: "power3" });

    const onMove = () => {
      rx(pointer.nx * 5.5);
      ry(pointer.ny * -4.5);
      tx(pointer.nx * -14);
      ty(pointer.ny * -10);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  // Main GSAP ScrollTrigger Grand Finale sequence
  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      // Reduced motion: show the full cinematic finale cleanly without scroll hijacking
      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(".dec-wrap", { opacity: 0.12, y: -150, scale: 0.7 });
        gsap.set(".dec-char", { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" });
        gsap.set(".year-wrap", { opacity: 1, scale: 1, y: -24, filter: "blur(0px)" });
        gsap.set(".year-digit", { opacity: 1, y: 0, scale: 1 });
        gsap.set(".manifesto-line", { opacity: 1, y: 0 });
        gsap.set(".finale-footer", { opacity: 1, y: 0 });
        gsap.set(".sig-path", { strokeDashoffset: 0 });
      });

      // Full animated experience (responsive scroll length for desktop vs mobile)
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const isMobile = window.innerWidth < 768;
        let lastBoomProgress = 0;

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top top",
            end: isMobile ? "+=220%" : "+=300%",
            pin: true,
            scrub: 0.85,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const p = self.progress;
              // Fire the Canvas particle BOOM cleanly when crossing the burst beat
              if (p >= 0.34 && lastBoomProgress < 0.34) {
                boomTriggerRef.current?.();
              }
              boomIntensityRef.current = p > 0.32 ? Math.min(1, (p - 0.32) * 3) : p;
              lastBoomProgress = p;
            },
          },
        });

        // Initial states
        gsap.set(".dec-char", { opacity: 0, y: 80, scale: 1.45, filter: "blur(18px)" });
        gsap.set(".boom-ring", { opacity: 0, scale: 0.12 });
        gsap.set(".boom-flash", { opacity: 0, scale: 0.25 });
        gsap.set(".boom-streak", { opacity: 0, scaleX: 0.1 });
        gsap.set(".year-wrap", { opacity: 0, scale: 0.55, filter: "blur(16px)" });
        gsap.set(".year-digit", { y: 40, rotateX: -28 });
        gsap.set(".manifesto-line", { opacity: 0, y: 26, filter: "blur(6px)" });
        gsap.set(".finale-footer", { opacity: 0, y: 20 });
        gsap.set(".sig-path", { strokeDashoffset: 1 });

        // PHASE 1: Immersive atmosphere rises + DECEMBER appears dramatically
        tl.to(".finale-aurora", { opacity: 1, scale: 1.15, duration: 0.2, ease: "power1.out" }, 0)
          .to(
            ".dec-char",
            {
              opacity: 1,
              y: 0,
              scale: 1,
              filter: "blur(0px)",
              duration: 0.22,
              stagger: 0.018,
              ease: "expo.out",
            },
            0.03,
          )
          .to(
            ".dec-sub",
            { opacity: 1, y: 0, duration: 0.12, ease: "power2.out" },
            0.16,
          )

          // PHASE 2: Tension compression -> CINEMATIC BOOM MOMENT
          .to(
            ".dec-wrap",
            { scale: 1.16, letterSpacing: "0.18em", duration: 0.1, ease: "power2.in" },
            0.27,
          )
          .to(
            ".boom-flash",
            { opacity: 0.95, scale: 1.75, duration: 0.08, ease: "power3.out" },
            0.34,
          )
          .to(
            ".boom-flash",
            { opacity: 0.18, scale: 2.6, duration: 0.18, ease: "power2.out" },
            0.42,
          )
          .to(
            ".boom-ring",
            {
              opacity: 0.9,
              scale: 1,
              duration: 0.06,
              stagger: 0.025,
              ease: "power2.out",
            },
            0.34,
          )
          .to(
            ".boom-ring",
            {
              opacity: 0,
              scale: 3.4,
              duration: 0.22,
              stagger: 0.03,
              ease: "power2.out",
            },
            0.39,
          )
          .to(
            ".boom-streak",
            {
              opacity: 0.85,
              scaleX: 1.25,
              duration: 0.08,
              stagger: 0.01,
              ease: "expo.out",
            },
            0.34,
          )
          .to(
            ".boom-streak",
            { opacity: 0, scaleX: 2.1, duration: 0.14, ease: "power2.out" },
            0.41,
          )
          .to(
            ".dec-wrap",
            {
              opacity: 0,
              scale: 1.65,
              filter: "blur(20px)",
              duration: 0.13,
              ease: "power3.in",
            },
            0.35,
          )

          // PHASE 3: 2027 emerges with depth, glow and 3D presence
          .to(
            ".year-wrap",
            {
              opacity: 1,
              scale: 1,
              filter: "blur(0px)",
              duration: 0.22,
              ease: "expo.out",
            },
            0.41,
          )
          .to(
            ".year-digit",
            {
              y: 0,
              rotateX: 0,
              duration: 0.22,
              stagger: 0.03,
              ease: "expo.out",
            },
            0.41,
          )

          // Shift 2027 slightly upward to give space to the personal declaration
          .to(
            ".year-wrap",
            {
              y: isMobile ? -115 : -135,
              scale: isMobile ? 0.72 : 0.74,
              duration: 0.16,
              ease: "power2.inOut",
            },
            0.61,
          )

          // PHASE 4: The Personal Declaration
          .to(
            ".manifesto-line",
            {
              opacity: 1,
              y: 0,
              filter: "blur(0px)",
              duration: 0.11,
              stagger: 0.055,
              ease: "power3.out",
            },
            0.66,
          )

          // PHASE 5: Signature draws in + "THE JOURNEY CONTINUES ↗" + cinematic hold
          .to(
            ".finale-footer",
            { opacity: 1, y: 0, duration: 0.1, ease: "power2.out" },
            0.84,
          )
          .to(
            ".sig-path",
            { strokeDashoffset: 0, duration: 0.12, ease: "power2.inOut" },
            0.85,
          )
          // Gentle hold at the end so visitors sit with the message
          .to(".finale-aurora", { opacity: 1, duration: 0.1 }, 0.96);

        return () => {
          ScrollTrigger.refresh();
        };
      });

      return () => mm.revert();
    },
    { scope: sectionRef },
  );

  return (
    <section
      id="finale"
      ref={sectionRef}
      aria-label="December 2027 Finale"
      className="relative z-20 flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden bg-[#12072b]"
    >
      {/* Layered purple/lavender atmospheric universe */}
      <div
        aria-hidden
        className="finale-aurora pointer-events-none absolute inset-0 opacity-75"
        style={{
          background:
            "radial-gradient(65vmax 50vmax at 50% 45%, rgba(94,0,255,0.52) 0%, rgba(162,116,242,0.22) 34%, rgba(18,7,43,0.96) 72%), radial-gradient(45vmax 35vmax at 18% 82%, rgba(162,116,242,0.34), transparent 65%), radial-gradient(40vmax 35vmax at 84% 20%, rgba(124,58,255,0.32), transparent 65%)",
        }}
      />

      {/* Interactive starfield & BOOM particle canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden
        className="pointer-events-none absolute inset-0 z-10"
      />

      {/* BOOM Visual FX: radial flash, concentric expanding rings, light streaks */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
      >
        <div
          className="boom-flash absolute h-[38vmin] w-[38vmin] rounded-full blur-[48px]"
          style={{
            background:
              "radial-gradient(circle, #ffffff 0%, #e5d8ff 26%, #a274f2 52%, rgba(94,0,255,0) 74%)",
          }}
        />
        <div className="boom-ring absolute h-[36vmin] w-[36vmin] rounded-full border-2 border-white/80 shadow-[0_0_50px_rgba(217,200,255,0.9)]" />
        <div className="boom-ring absolute h-[34vmin] w-[34vmin] rounded-full border border-lavender/70 shadow-[0_0_70px_rgba(162,116,242,0.85)]" />
        <div className="boom-ring absolute h-[30vmin] w-[30vmin] rounded-full border border-violet/80 shadow-[0_0_90px_rgba(94,0,255,0.95)]" />

        {/* Subtle radial light streaks */}
        {[0, 30, 60, 90, 120, 150].map((deg) => (
          <div
            key={deg}
            className="boom-streak absolute h-[1.5px] w-[55vmin] bg-gradient-to-r from-transparent via-lavender to-transparent"
            style={{ transform: `rotate(${deg}deg)` }}
          />
        ))}
      </div>

      {/* Main cursor-reactive 3D typography stage */}
      <div
        ref={stageRef}
        style={{ perspective: 1200, transformStyle: "preserve-3d" }}
        className="section-pad relative z-30 flex h-[100dvh] w-full max-w-[1360px] flex-col items-center justify-center text-center will-change-transform"
      >
        {/* STAGE A: DECEMBER */}
        <div className="dec-wrap pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4">
          <p className="dec-sub font-pixel mb-4 translate-y-3 text-[22px] tracking-[0.28em] text-lavender/85 opacity-0 md:text-[28px]">
            A NEW CHAPTER OPENS
          </p>
          <div
            aria-label="DECEMBER"
            className="flex flex-wrap items-center justify-center gap-x-[0.04em] font-serif text-[clamp(48px,12.5vw,188px)] leading-[0.9] tracking-[0.06em] text-white"
          >
            {DEC_LETTERS.map((ch, idx) => (
              <span
                key={idx}
                className="dec-char inline-block will-change-transform"
                style={{
                  textShadow:
                    "0 0 36px rgba(162,116,242,0.8), 0 0 90px rgba(94,0,255,0.65)",
                }}
              >
                {ch}
              </span>
            ))}
          </div>
        </div>

        {/* STAGE B: 2027 — massive sculpted 3D-like luminous typography */}
        <div
          className="year-wrap pointer-events-none absolute inset-0 flex items-center justify-center px-4 will-change-transform"
          style={{ perspective: 1000 }}
        >
          <div
            aria-label="2027"
            className="relative flex items-center justify-center gap-[0.02em] font-display text-[clamp(76px,18vw,256px)] leading-none tracking-[-0.02em]"
          >
            {YEAR_DIGITS.map((d, i) => (
              <span
                key={i}
                className="year-digit relative inline-block will-change-transform"
                style={{ transformStyle: "preserve-3d" }}
              >
                {/* Sculpted back-depth shadow layers */}
                <span
                  aria-hidden
                  className="absolute inset-0 translate-y-[7px] text-violet/55 blur-[4px]"
                >
                  {d}
                </span>
                <span
                  aria-hidden
                  className="absolute inset-0 translate-y-[3px] text-lilac/80"
                >
                  {d}
                </span>
                {/* Crisp illuminated face */}
                <span
                  className="relative bg-gradient-to-b from-white via-mist to-lavender bg-clip-text text-transparent"
                  style={{
                    filter:
                      "drop-shadow(0 0 30px rgba(162,116,242,0.85)) drop-shadow(0 14px 48px rgba(94,0,255,0.7))",
                  }}
                >
                  {d}
                </span>
              </span>
            ))}
          </div>
        </div>

        {/* STAGE C: Personal Declaration */}
        <div className="relative z-30 mt-[14vh] flex max-w-[760px] flex-col items-center gap-3 px-4 sm:mt-[18vh] md:gap-4">
          <p className="manifesto-line font-serif text-[clamp(24px,3vw,38px)] italic leading-tight text-lavender">
            December is here.
          </p>
          <p
            className="manifesto-line font-display text-[clamp(24px,3.8vw,50px)] leading-[1.15] tracking-tight text-white"
            style={{ textShadow: "0 0 32px rgba(162,116,242,0.7)" }}
          >
            2027 WILL BE CRAZY.
          </p>
          <p className="manifesto-line font-serif text-[clamp(22px,2.5vw,32px)] leading-snug text-white/95">
            I assure you.
          </p>
          <p className="manifesto-line font-sans mt-1 max-w-[50ch] text-[15px] leading-relaxed text-lavender/90 md:text-[18px]">
            I&apos;m manifesting it. I&apos;m building it. And I&apos;m making it happen.
          </p>
        </div>

        {/* STAGE D: Animated Signature + "THE JOURNEY CONTINUES ↗" */}
        <div className="finale-footer section-pad absolute inset-x-0 bottom-7 z-40 flex flex-col items-center justify-between gap-4 sm:bottom-9 sm:flex-row">
          {/* Subtle animated calligraphic signature */}
          <div className="flex items-center gap-3">
            <svg
              viewBox="0 0 180 46"
              className="h-9 w-36 overflow-visible"
              fill="none"
              aria-label="Lucky Sain signature"
            >
              <path
                className="sig-path"
                pathLength={1}
                strokeDasharray={1}
                d="M12 34 C16 14 22 6 24 8 C26 10 18 32 24 34 C30 36 36 22 42 22 C46 22 44 33 50 33 C56 33 60 22 66 23 C70 24 68 33 74 33 C82 33 88 12 94 12 C98 12 90 34 98 34 C106 34 114 20 120 26 C124 30 132 34 146 28 C156 24 166 22 172 24"
                stroke="#d9c8ff"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="font-hand text-[22px] text-white/80">Lucky Sain</span>
          </div>

          <Magnetic strength={0.3}>
            <button
              type="button"
              onClick={() => scrollToTarget("#top")}
              className="glass group inline-flex items-center gap-2 whitespace-nowrap rounded-full border-lavender/40 px-5 py-2.5 font-sans text-[12px] tracking-[0.18em] text-white transition-all hover:border-white hover:bg-violet/60 active:scale-95"
              data-cursor="view"
              data-cursor-label="top"
            >
              THE JOURNEY CONTINUES
              <span
                aria-hidden
                className="inline-block text-lavender transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              >
                ↗
              </span>
            </button>
          </Magnetic>
        </div>
      </div>
    </section>
  );
}
