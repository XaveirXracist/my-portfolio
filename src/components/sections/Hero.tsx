"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap";
import { bindPointer, pointer, useIsTouch } from "@/lib/pointer";
import { profile } from "@/lib/content";
import { Doodle, useDoodleReactivity } from "@/components/ui/Doodles";
import Magnetic from "@/components/cursor/Magnetic";
import ReactivePortrait from "@/components/portrait/ReactivePortrait";
import { scrollToTarget } from "@/components/SmoothScroll";

/**
 * Slide 2 — Hero section faithful to Figma "MacBook Air - 1":
 *   left:  "hello ! myself" (Instrument Serif) + "LUCKY / SAIN" (Micro 5, #5e00ff)
 *   mid:   Lucky's exact portrait with highly reactive cursor-tracking eyes & blinking
 *   right: "im a / Multidisciplinary Creator" (Instrument Serif)
 */
export default function Hero({ revealed }: { revealed: boolean }) {
  const root = useRef<HTMLElement>(null);
  const leftCol = useRef<HTMLDivElement>(null);
  const rightCol = useRef<HTMLDivElement>(null);
  const auraRef = useRef<HTMLDivElement>(null);
  const [eyesLocked, setEyesLocked] = useState(false);
  const isTouch = useIsTouch();

  useDoodleReactivity(root, 180);

  // Entrance choreography triggered when Loader begins revealing the hero
  useGSAP(
    () => {
      if (!revealed) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce) {
        gsap.set(".hero-in", { opacity: 1, y: 0, filter: "blur(0px)" });
        return;
      }
      const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
      tl.fromTo(
        ".hero-in",
        { y: 42, opacity: 0, filter: "blur(10px)" },
        { y: 0, opacity: 1, filter: "blur(0px)", duration: 1.15, stagger: 0.08 },
        0.08,
      ).fromTo(
        ".hero-doodle",
        { scale: 0.5, opacity: 0, rotate: -18 },
        { scale: 1, opacity: 1, rotate: 0, duration: 1.0, stagger: 0.1, ease: "back.out(2)" },
        0.45,
      );
    },
    { scope: root, dependencies: [revealed] },
  );

  // Subtle cursor parallax on hero typography (zero React re-renders)
  useEffect(() => {
    bindPointer();
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const l = leftCol.current;
    const r = rightCol.current;
    const a = auraRef.current;
    if (!l || !r || !a) return;

    const lx = gsap.quickTo(l, "x", { duration: 0.9, ease: "power3" });
    const ly = gsap.quickTo(l, "y", { duration: 0.9, ease: "power3" });
    const rx = gsap.quickTo(r, "x", { duration: 0.9, ease: "power3" });
    const ry = gsap.quickTo(r, "y", { duration: 0.9, ease: "power3" });
    const ax = gsap.quickTo(a, "x", { duration: 1.4, ease: "power2" });
    const ay = gsap.quickTo(a, "y", { duration: 1.4, ease: "power2" });

    const onMove = () => {
      lx(pointer.nx * -16);
      ly(pointer.ny * -10);
      rx(pointer.nx * 18);
      ry(pointer.ny * 12);
      ax(pointer.nx * 28);
      ay(pointer.ny * 20);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  return (
    <section
      id="top"
      ref={root}
      className="section-pad relative z-10 flex min-h-[100dvh] w-full flex-col justify-between overflow-hidden pt-20 md:pt-24"
    >
      {/* Background decorative hand-drawn doodles in empty corners */}
      <Doodle
        kind="sparkle"
        color="rgba(255,255,255,0.45)"
        stroke={2.5}
        className="hero-doodle absolute left-[5%] top-[18%] hidden h-10 w-10 opacity-0 md:block md:h-12 md:w-12"
      />
      <Doodle
        kind="star"
        color="rgba(217,200,255,0.5)"
        stroke={2.5}
        className="hero-doodle absolute right-[6%] top-[18%] h-9 w-9 opacity-0 md:h-14 md:w-14"
      />
      <Doodle
        kind="squiggle"
        color="rgba(255,255,255,0.28)"
        stroke={3}
        className="hero-doodle absolute bottom-[18%] left-[5%] hidden h-12 w-20 opacity-0 lg:block"
      />
      <Doodle
        kind="sparkleSmall"
        color="rgba(217,200,255,0.55)"
        stroke={2.5}
        className="hero-doodle absolute bottom-[24%] right-[10%] hidden h-9 w-9 opacity-0 md:block"
      />

      {/* Ambient portrait aura that brightens slightly when cursor nears eyes */}
      <div
        ref={auraRef}
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[54%] h-[54vmin] w-[54vmin] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[110px] transition-colors duration-700"
        style={{
          background: eyesLocked
            ? "rgba(162, 116, 242, 0.72)"
            : "rgba(94, 0, 255, 0.55)",
        }}
      />

      {/* Main 3-column Figma composition: Left intro / Center exact portrait / Right role */}
      <div className="relative mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-between gap-2 md:grid md:grid-cols-[minmax(0,0.85fr)_minmax(440px,1.5fr)_minmax(0,0.9fr)] md:items-center md:gap-4">
        {/* LEFT COLUMN — Figma: "hello ! myself" + "LUCKY SAIN" */}
        <div
          ref={leftCol}
          className="relative z-20 flex flex-col items-start self-start pt-2 md:self-center md:pt-0 lg:pl-4"
        >
          <p className="hero-in font-serif flex items-baseline gap-4 text-[clamp(24px,2.8vw,40px)] leading-none text-white opacity-0">
            <span>hello !</span>
            <span className="italic text-lavender/95">myself</span>
          </p>

          <h1 className="hero-in font-pixel relative mt-1.5 leading-[0.72] tracking-[0.02em] opacity-0">
            <span
              className="block text-[clamp(60px,8.4vw,126px)] text-violet"
              style={{
                textShadow:
                  "0 0 28px rgba(162,116,242,0.55), 0 2px 0 rgba(255,255,255,0.22)",
              }}
            >
              {profile.firstName.toUpperCase()}
            </span>
            <span
              className="block pl-[0.35em] text-[clamp(60px,8.4vw,126px)] text-violet"
              style={{
                textShadow:
                  "0 0 28px rgba(162,116,242,0.55), 0 2px 0 rgba(255,255,255,0.22)",
              }}
            >
              {profile.lastName.toUpperCase()}
            </span>
          </h1>

          {/* Handwritten pointer note toward the eye-reactive portrait */}
          <div className="hero-in mt-4 hidden items-center gap-2 opacity-0 md:flex">
            <span className="font-hand text-[22px] text-lavender/90">
              {isTouch ? "tap to blink" : "watch my eyes follow you"}
            </span>
            <Doodle
              kind="arrow"
              color="rgba(217,200,255,0.8)"
              stroke={3}
              className="h-9 w-9 -rotate-12"
            />
          </div>
        </div>

        {/* CENTER COLUMN — Exact Portrait with High-Reactivity Tracking Eyes */}
        <div className="hero-in relative z-10 flex h-[40dvh] min-h-[270px] w-full flex-col items-center justify-end self-end opacity-0 md:h-[85dvh] md:min-h-[560px]">
          <ReactivePortrait
            framing="hero"
            onFocusChange={setEyesLocked}
            className="h-full w-full"
          />
        </div>

        {/* RIGHT COLUMN — Figma: "im a / Multidisciplinary Creator" */}
        <div
          ref={rightCol}
          className="relative z-20 flex flex-col items-start pb-6 md:items-start md:self-center md:pb-0 lg:pl-4"
        >
          <p className="hero-in font-serif text-[clamp(26px,3.4vw,50px)] leading-[1.05] text-white/90 opacity-0">
            im <span className="italic text-lavender">a</span>
          </p>
          <p className="hero-in font-serif mt-0.5 text-[clamp(32px,4.1vw,60px)] leading-[1.04] text-white opacity-0">
            Multidisciplinary
            <span className="block italic text-mist">Creator</span>
          </p>

          <div className="hero-in mt-4 flex flex-wrap items-center gap-3 opacity-0 md:mt-6">
            <Magnetic strength={0.3}>
              <a
                href="#work"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToTarget("#work");
                }}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-violet px-5 py-2.5 font-sans text-[13px] tracking-wide text-white shadow-[0_12px_36px_-8px_rgba(94,0,255,0.85)] transition-colors hover:bg-[#7121ff]"
                data-cursor-label="go"
              >
                Explore work
                <span aria-hidden className="text-lavender">
                  ↗
                </span>
              </a>
            </Magnetic>
            <Magnetic strength={0.25}>
              <button
                type="button"
                onClick={() => scrollToTarget("#about")}
                className="glass inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 font-sans text-[13px] text-white/90 transition-colors hover:border-white/40 hover:text-white"
              >
                About me
                <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </Magnetic>
          </div>
        </div>
      </div>

      {/* Subtle bottom scroll indicator */}
      <div className="hero-in pointer-events-none absolute bottom-5 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-3 opacity-0 md:flex">
        <span className="font-pixel text-[20px] tracking-widest text-white/65">SCROLL</span>
        <span className="relative h-6 w-[1px] overflow-hidden bg-white/25">
          <span className="absolute left-0 top-0 h-3 w-full animate-bounce bg-lavender" />
        </span>
      </div>
    </section>
  );
}
