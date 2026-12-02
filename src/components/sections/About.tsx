"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { gsap, useGSAP } from "@/lib/gsap";
import { pointer } from "@/lib/pointer";
import { profile } from "@/lib/content";
import { Doodle, useDoodleReactivity } from "@/components/ui/Doodles";
import Magnetic from "@/components/cursor/Magnetic";
import ReactivePortrait from "@/components/portrait/ReactivePortrait";

const VIBES = [
  {
    id: "building",
    label: "building",
    caption: "turning wild ideas into live sites",
    aura: "radial-gradient(circle at 50% 38%, rgba(162,116,242,0.52), rgba(94,0,255,0.28) 55%, rgba(20,8,48,0.38) 100%)",
    tilt: -1.5,
  },
  {
    id: "editing",
    label: "editing",
    caption: "obsessed with cuts, rhythm & motion",
    aura: "radial-gradient(circle at 50% 38%, rgba(217,150,255,0.5), rgba(124,38,255,0.28) 55%, rgba(20,8,48,0.38) 100%)",
    tilt: 1.5,
  },
  {
    id: "designing",
    label: "designing",
    caption: "living inside Figma frames",
    aura: "radial-gradient(circle at 50% 38%, rgba(140,120,255,0.55), rgba(94,0,255,0.28) 55%, rgba(20,8,48,0.38) 100%)",
    tilt: -1,
  },
  {
    id: "exploring",
    label: "exploring",
    caption: "always curious what comes next ✦",
    aura: "radial-gradient(circle at 50% 38%, rgba(188,136,255,0.52), rgba(94,0,255,0.3) 55%, rgba(20,8,48,0.38) 100%)",
    tilt: 1.5,
  },
] as const;

/**
 * Slide 3 — About Me, faithful to Figma "MacBook Air - 3" with Lucky's exact
 * eye-reactive portrait integrated on the left, surrounded by playful doodles,
 * handwritten notes, and interactive vibe captions (face stays 100% untouched).
 */
export default function About() {
  const root = useRef<HTMLElement>(null);
  const floatRef = useRef<HTMLDivElement>(null);
  const [vibeId, setVibeId] = useState<(typeof VIBES)[number]["id"]>("building");

  useDoodleReactivity(root, 175);

  const activeVibe = VIBES.find((v) => v.id === vibeId) ?? VIBES[0];

  useGSAP(
    () => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce) return;

      gsap.from(".about-reveal", {
        y: 36,
        opacity: 0,
        duration: 0.95,
        stagger: 0.09,
        ease: "expo.out",
        scrollTrigger: {
          trigger: root.current,
          start: "top 72%",
          once: true,
        },
      });

      // Gentle ambient drift for decorative doodles
      gsap.to(".about-float", {
        y: -12,
        rotation: 5,
        duration: 3.4,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
        stagger: { each: 0.45, from: "random" },
      });
    },
    { scope: root },
  );

  // Subtle cursor parallax on the portrait frame
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = floatRef.current;
    if (!el) return;
    const rx = gsap.quickTo(el, "rotateY", { duration: 0.8, ease: "power3" });
    const ry = gsap.quickTo(el, "rotateX", { duration: 0.8, ease: "power3" });
    const onMove = () => {
      rx(pointer.nx * 4.5);
      ry(pointer.ny * -3.5);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  return (
    <section
      id="about"
      ref={root}
      className="section-pad relative z-10 flex min-h-[100dvh] w-full items-center py-24 md:py-32"
    >
      {/* Floating ambient doodles around the section */}
      <Doodle
        kind="star"
        color="rgba(255,255,255,0.45)"
        stroke={2.6}
        className="about-float absolute left-[5%] top-[14%] h-11 w-11 md:h-14 md:w-14"
      />
      <Doodle
        kind="smiley"
        color="rgba(217,200,255,0.65)"
        stroke={2.8}
        className="about-float absolute right-[7%] top-[16%] h-11 w-11 md:h-14 md:w-14"
      />
      <Doodle
        kind="spiral"
        color="rgba(255,255,255,0.26)"
        stroke={2.5}
        className="about-float absolute bottom-[12%] left-[44%] hidden h-14 w-14 lg:block"
      />
      <Doodle
        kind="heart"
        color="rgba(217,200,255,0.5)"
        stroke={2.6}
        className="about-float absolute bottom-[14%] right-[8%] h-10 w-10"
      />
      <Doodle
        kind="sparkle"
        color="rgba(255,255,255,0.55)"
        stroke={2.5}
        className="about-float absolute left-[46%] top-[22%] hidden h-8 w-8 lg:block"
      />

      <div className="mx-auto grid w-full max-w-[1320px] grid-cols-1 items-center gap-14 lg:grid-cols-12 lg:gap-12">
        {/* LEFT SIDE: Exact eye-reactive portrait + doodles + vibe thoughts */}
        <div className="about-reveal relative flex flex-col items-center lg:col-span-5">
          {/* Handwritten margin annotation */}
          <div className="mb-3 flex items-center gap-2 self-start pl-3">
            <span className="font-hand text-[24px] leading-none text-lavender">
              yes, that&apos;s me — move around!
            </span>
            <Doodle
              kind="arrowLoop"
              color="rgba(217,200,255,0.8)"
              stroke={3}
              className="h-9 w-11 rotate-12"
            />
          </div>

          <div
            ref={floatRef}
            style={{ transformStyle: "preserve-3d", perspective: 1000 }}
            className="relative w-full max-w-[440px]"
          >
            {/* Doodles framing the card */}
            <Doodle
              kind="crown"
              color="#d9c8ff"
              stroke={3}
              className="about-float absolute -right-5 -top-7 z-30 h-12 w-12 rotate-12"
            />
            <Doodle
              kind="bolt"
              color="#ffffff"
              stroke={2.8}
              className="about-float absolute -left-6 bottom-24 z-30 h-11 w-11 -rotate-12 opacity-75"
            />

            {/* Glass portrait stage */}
            <motion.div
              animate={{ rotate: activeVibe.tilt }}
              transition={{ type: "spring", stiffness: 180, damping: 18 }}
              className="glass relative aspect-[4/4.4] w-full overflow-hidden rounded-[36px]"
            >
              {/* Soft inner violet glow */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 transition-all duration-700"
                style={{ background: activeVibe.aura }}
              />

              {/* Speech bubble with current creative thought */}
              <div className="pointer-events-none absolute left-4 top-4 z-20">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeVibe.id}
                    initial={{ scale: 0.85, y: 8, opacity: 0 }}
                    animate={{ scale: 1, y: 0, opacity: 1 }}
                    exit={{ scale: 0.9, y: -6, opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="rounded-2xl rounded-bl-sm bg-white/92 px-3.5 py-1.5 text-ink shadow-lg"
                  >
                    <span className="font-hand text-[20px] font-bold leading-none">
                      {activeVibe.caption}
                    </span>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Exact portrait with highly reactive eyes */}
              <ReactivePortrait framing="about" className="relative z-10 h-full w-full" />

              {/* Subtle bottom handle tag */}
              <div className="pointer-events-none absolute bottom-3 right-4 z-20 rounded-full bg-ink/50 px-3 py-1 backdrop-blur-md">
                <span className="font-pixel text-[18px] leading-none text-lavender">
                  @{profile.handle}
                </span>
              </div>
            </motion.div>

            {/* Playful creative vibe pill bar */}
            <div
              role="group"
              aria-label="Creative focus"
              className="mt-5 flex flex-wrap items-center justify-center gap-2"
            >
              {VIBES.map((v) => {
                const active = vibeId === v.id;
                return (
                  <Magnetic key={v.id} strength={0.28} radius={16}>
                    <button
                      type="button"
                      onClick={() => setVibeId(v.id)}
                      aria-pressed={active}
                      className={`rounded-full px-3.5 py-1.5 font-sans text-[13px] transition-all active:scale-95 ${
                        active
                          ? "bg-violet text-white shadow-[0_8px_24px_-4px_rgba(94,0,255,0.8)]"
                          : "glass text-white/85 hover:text-white"
                      }`}
                    >
                      {v.label}
                    </button>
                  </Magnetic>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT SIDE: Figma "ABOUT ME" typography, story, facts & tools */}
        <div className="relative flex flex-col items-start lg:col-span-7 lg:pl-6">
          <div className="about-reveal relative inline-block">
            <span className="font-hand mb-1 block text-[22px] text-lavender/90">
              the story so far ✦
            </span>
            <h2 className="font-display text-[clamp(36px,4.5vw,64px)] leading-[1.08] tracking-tight text-white">
              ABOUT ME
            </h2>
            <Doodle
              kind="underline"
              color="#a274f2"
              stroke={4}
              reactive={false}
              className="mt-1 h-5 w-44"
            />
          </div>

          <p className="about-reveal font-serif mt-7 max-w-[34ch] text-[clamp(24px,2.5vw,36px)] leading-[1.28] text-white">
            {profile.intro}
          </p>

          {/* Figma second copy block — turned into expressive typographic notes */}
          <div className="about-reveal mt-8 grid w-full max-w-[600px] grid-cols-1 gap-4 sm:grid-cols-2">
            {profile.facts.map((fact, idx) => (
              <div
                key={fact}
                className="glass group relative overflow-hidden rounded-2xl p-4 transition-transform duration-300 hover:-translate-y-1"
              >
                <span className="font-pixel text-[20px] leading-none text-lavender">
                  0{idx + 1}
                </span>
                <p className="font-sans mt-1.5 text-[15px] leading-relaxed text-white/95">
                  {fact}
                </p>
              </div>
            ))}
          </div>

          {/* Daily tools from Figma */}
          <div className="about-reveal mt-8 flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <span className="font-hand text-[24px] leading-none text-lavender">
                tools i live in
              </span>
              <Doodle
                kind="arrow"
                color="rgba(217,200,255,0.75)"
                stroke={3}
                className="h-6 w-8 rotate-12"
              />
            </div>
            <div className="flex flex-wrap gap-2.5">
              {profile.tools.map((tool) => (
                <Magnetic key={tool} strength={0.25} radius={18}>
                  <span className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 font-sans text-[13px] tracking-wide text-white transition-colors hover:border-lavender/70">
                    <span className="h-1.5 w-1.5 rounded-full bg-lilac" />
                    {tool}
                  </span>
                </Magnetic>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
