"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Clapperboard, Orbit, PenTool, Sparkles, Terminal } from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap";
import { journey } from "@/lib/content";
import { Doodle, useDoodleReactivity } from "@/components/ui/Doodles";
import Magnetic from "@/components/cursor/Magnetic";

const MYSTERY_SIGNALS = [
  "3D web worlds",
  "creative coding",
  "motion systems",
  "ai-native products",
  "2027 loading…",
];

function MilestoneIcon({ kind }: { kind: (typeof journey)[number]["kind"] }) {
  switch (kind) {
    case "ai":
      return <Terminal className="h-5 w-5 text-lavender" strokeWidth={1.75} />;
    case "video":
      return <Clapperboard className="h-5 w-5 text-lavender" strokeWidth={1.75} />;
    case "design":
      return <PenTool className="h-5 w-5 text-lavender" strokeWidth={1.75} />;
    case "mystery":
      return <Orbit className="h-5 w-5 text-white" strokeWidth={1.75} />;
  }
}

/**
 * Slide 5 — My Creative Journey / Interactive Timeline:
 *   - Organic winding SVG timeline path that draws itself on scroll via ScrollTrigger
 *   - Floating month badges, distinct creative icons, hover animations, glowing particles
 *   - Special "December – Present" interactive Mystery Box / Creative Universe card
 */
export default function Journey() {
  const root = useRef<HTMLElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const sparkRef = useRef<HTMLDivElement>(null);
  const [unlocked, setUnlocked] = useState(false);

  useDoodleReactivity(root, 175);

  useGSAP(
    () => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const path = pathRef.current;

      if (path) {
        const len = path.getTotalLength();
        if (reduce) {
          gsap.set(path, { strokeDasharray: len, strokeDashoffset: 0 });
        } else {
          gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
          gsap.to(path, {
            strokeDashoffset: 0,
            ease: "none",
            scrollTrigger: {
              trigger: ".journey-track",
              start: "top 70%",
              end: "bottom 75%",
              scrub: 0.7,
              onUpdate: (self) => {
                if (sparkRef.current) {
                  sparkRef.current.style.top = `${self.progress * 100}%`;
                }
              },
            },
          });
        }
      }

      if (!reduce) {
        gsap.from(".journey-card", {
          y: 44,
          opacity: 0,
          scale: 0.96,
          duration: 0.9,
          stagger: 0.14,
          ease: "expo.out",
          scrollTrigger: {
            trigger: ".journey-track",
            start: "top 75%",
            once: true,
          },
        });

        gsap.to(".journey-orb", {
          y: -14,
          x: 6,
          duration: 4.2,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
          stagger: 0.6,
        });
      }
    },
    { scope: root },
  );

  return (
    <section
      id="journey"
      ref={root}
      className="section-pad relative z-10 w-full overflow-hidden py-24 md:py-36"
    >
      {/* Subtle ambient particles & floating doodles */}
      <Doodle
        kind="sparkle"
        color="rgba(255,255,255,0.42)"
        stroke={2.5}
        className="journey-orb absolute left-[7%] top-[12%] h-10 w-10"
      />
      <Doodle
        kind="squiggle"
        color="rgba(217,200,255,0.38)"
        stroke={2.8}
        className="journey-orb absolute right-[8%] top-[24%] hidden h-12 w-20 md:block"
      />
      <Doodle
        kind="star"
        color="rgba(255,255,255,0.36)"
        stroke={2.5}
        className="journey-orb absolute bottom-[18%] left-[9%] hidden h-11 w-11 md:block"
      />

      <div className="mx-auto w-full max-w-[1220px]">
        {/* Section title */}
        <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h2 className="font-serif text-[clamp(44px,5.6vw,78px)] leading-[0.98] text-white">
              Creative{" "}
              <span
                className="italic text-lavender"
                style={{ textShadow: "0 0 28px rgba(94,0,255,0.65)" }}
              >
                journey
              </span>
            </h2>
            <p className="font-sans mt-3 max-w-[46ch] text-[15px] leading-relaxed text-white/80">
              Four months of non-stop curiosity — picking up a new craft every chapter and never
              stopping at one lane.
            </p>
          </div>
          <span className="font-hand text-[24px] text-lavender/90">
            always learning, always shipping ✦
          </span>
        </div>

        {/* Winding Scroll-Drawn Timeline */}
        <div className="journey-track relative mt-16 md:mt-24">
          {/* Desktop organic SVG line down the center */}
          <svg
            aria-hidden
            viewBox="0 0 200 1000"
            preserveAspectRatio="none"
            className="pointer-events-none absolute left-1/2 top-0 hidden h-full w-40 -translate-x-1/2 md:block"
          >
            <defs>
              <linearGradient id="journeyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#d9c8ff" stopOpacity="0.8" />
                <stop offset="55%" stopColor="#a274f2" stopOpacity="1" />
                <stop offset="100%" stopColor="#5e00ff" stopOpacity="1" />
              </linearGradient>
            </defs>
            {/* Ghost guide path */}
            <path
              d="M100 0 C175 140, 25 260, 100 370 C175 480, 25 600, 100 720 C165 820, 90 920, 100 1000"
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="2"
              strokeDasharray="6 8"
            />
            {/* Animated scroll-drawn glowing path */}
            <path
              ref={pathRef}
              d="M100 0 C175 140, 25 260, 100 370 C175 480, 25 600, 100 720 C165 820, 90 920, 100 1000"
              fill="none"
              stroke="url(#journeyGrad)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </svg>

          {/* Glowing pulse traveling down the centerline on scroll */}
          <div
            ref={sparkRef}
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-0 z-10 hidden h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_24px_6px_rgba(162,116,242,0.95)] md:block"
          />

          {/* Mobile left rail */}
          <div
            aria-hidden
            className="pointer-events-none absolute bottom-6 left-4 top-2 w-[2px] bg-gradient-to-b from-lavender/60 via-lilac to-violet md:hidden"
          />

          <div className="flex flex-col gap-12 md:gap-20">
            {journey.map((item, idx) => {
              const isLeft = idx % 2 === 0;
              const isMystery = item.kind === "mystery";

              if (isMystery) {
                /* Special December – Present milestone: Interactive Mystery Universe */
                return (
                  <div
                    key={item.id}
                    className="journey-card relative pt-6 pl-10 md:pl-0"
                  >
                    {/* Mobile dot */}
                    <span className="absolute left-[9px] top-12 h-3.5 w-3.5 rounded-full bg-white shadow-[0_0_16px_#a274f2] md:hidden" />

                    <motion.div
                      whileHover={{ y: -4 }}
                      transition={{ type: "spring", stiffness: 260, damping: 20 }}
                      className="relative mx-auto max-w-[820px] overflow-hidden rounded-[32px] border border-lavender/45 p-7 shadow-[0_30px_90px_-20px_rgba(94,0,255,0.65)] md:p-10"
                      style={{
                        background:
                          "linear-gradient(135deg, rgba(94,0,255,0.48) 0%, rgba(42,14,96,0.72) 55%, rgba(18,7,44,0.85) 100%)",
                        backdropFilter: "blur(20px)",
                      }}
                    >
                      {/* Animated orbital rings behind the card */}
                      <div
                        aria-hidden
                        className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full border border-lavender/25"
                      />
                      <div
                        aria-hidden
                        className="pointer-events-none absolute -right-8 -top-8 h-48 w-48 animate-[spin_22s_linear_infinite] rounded-full border border-dashed border-lilac/45"
                      />

                      <div className="relative z-10 grid grid-cols-1 items-center gap-8 md:grid-cols-12">
                        <div className="md:col-span-7">
                          <div className="inline-flex items-center gap-2 rounded-full border border-lavender/40 bg-white/10 px-3.5 py-1">
                            <span className="h-2 w-2 animate-pulse rounded-full bg-lavender shadow-[0_0_10px_#d9c8ff]" />
                            <span className="font-pixel text-[20px] leading-none tracking-wider text-lavender">
                              {item.months}
                            </span>
                          </div>

                          <h3 className="font-serif mt-4 text-[clamp(30px,3.8vw,48px)] leading-[1.06] text-white">
                            {item.title}
                          </h3>
                          <p className="font-sans mt-3 text-[15px] leading-relaxed text-lavender/90">
                            An ongoing chapter — experimenting at the intersection of 3D, motion,
                            AI, and interactive web worlds.
                          </p>

                          <div className="mt-6 flex flex-wrap items-center gap-3">
                            <Magnetic strength={0.3}>
                              <button
                                type="button"
                                onClick={() => setUnlocked((u) => !u)}
                                aria-expanded={unlocked}
                                className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-white px-5 py-2.5 font-sans text-[13px] font-medium text-ink shadow-[0_10px_30px_-6px_rgba(217,200,255,0.7)] transition-transform active:scale-95"
                                data-cursor="view"
                                data-cursor-label={unlocked ? "hide" : "open"}
                              >
                                <Sparkles className="h-4 w-4 text-violet" strokeWidth={2} />
                                {unlocked ? "Seal the mystery box" : "Peek inside December"}
                              </button>
                            </Magnetic>
                            <span className="font-hand text-[21px] text-lavender/85">
                              {unlocked ? "spoiler: it's just starting" : "click to unlock ↗"}
                            </span>
                          </div>

                          <AnimatePresence>
                            {unlocked && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                                className="overflow-hidden"
                              >
                                <div className="mt-5 flex flex-wrap gap-2 pt-1">
                                  {MYSTERY_SIGNALS.map((sig, sIdx) => (
                                    <motion.span
                                      key={sig}
                                      initial={{ y: 10, opacity: 0 }}
                                      animate={{ y: 0, opacity: 1 }}
                                      transition={{ delay: sIdx * 0.06 }}
                                      className="rounded-full border border-lavender/35 bg-violet/35 px-3.5 py-1 font-sans text-[13px] text-white"
                                    >
                                      ✦ {sig}
                                    </motion.span>
                                  ))}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        {/* Interactive glowing Mystery Cube / Orbiting Universe visual */}
                        <div className="flex flex-col items-center justify-center md:col-span-5">
                          <button
                            type="button"
                            onClick={() => setUnlocked((u) => !u)}
                            aria-label="Toggle December mystery cube"
                            className="group relative flex h-44 w-44 items-center justify-center focus:outline-none md:h-52 md:w-52"
                            data-cursor="view"
                            data-cursor-label="peek"
                          >
                            {/* Outer glowing halo */}
                            <motion.div
                              animate={{
                                scale: unlocked ? [1, 1.2, 1.1] : [1, 1.07, 1],
                                opacity: unlocked ? 0.9 : 0.55,
                              }}
                              transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
                              className="absolute inset-2 rounded-full bg-violet/50 blur-2xl"
                            />
                            {/* Orbiting ring 1 */}
                            <div
                              className={`absolute inset-1 rounded-full border border-lavender/40 transition-transform duration-700 ${
                                unlocked ? "scale-110 animate-[spin_7s_linear_infinite]" : "animate-[spin_16s_linear_infinite]"
                              }`}
                            >
                              <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-white shadow-[0_0_12px_#fff]" />
                            </div>
                            {/* Orbiting ring 2 */}
                            <div
                              className={`absolute inset-6 rounded-full border border-dashed border-lilac/60 transition-transform duration-700 ${
                                unlocked ? "scale-105 animate-[spin_5s_linear_infinite_reverse]" : "animate-[spin_12s_linear_infinite_reverse]"
                              }`}
                            >
                              <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-lavender" />
                            </div>
                            {/* Floating prism core */}
                            <motion.div
                              animate={{
                                rotate: unlocked ? 180 : 12,
                                scale: unlocked ? 1.12 : 1,
                              }}
                              transition={{ type: "spring", stiffness: 160, damping: 16 }}
                              className="glass relative flex h-24 w-24 items-center justify-center rounded-2xl border-lavender/60 bg-gradient-to-br from-lilac/60 via-violet/70 to-ink/80 shadow-[0_0_40px_rgba(162,116,242,0.75)] group-hover:scale-105"
                            >
                              <span className="font-pixel text-[48px] leading-none text-white">
                                {unlocked ? "27" : "?"}
                              </span>
                            </motion.div>
                          </button>
                          <span className="font-pixel mt-2 text-[20px] tracking-widest text-lavender/80">
                            {unlocked ? "CHAPTER 04 · ACTIVE" : "CHAPTER 04 · UNLOCKED"}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  </div>
                );
              }

              /* Standard alternating creative milestone card */
              return (
                <div
                  key={item.id}
                  className={`journey-card relative grid grid-cols-1 items-center gap-6 pl-10 md:grid-cols-12 md:pl-0`}
                >
                  {/* Mobile timeline node */}
                  <span className="absolute left-[9px] top-7 h-3.5 w-3.5 rounded-full border-2 border-white bg-violet shadow-[0_0_14px_#a274f2] md:hidden" />

                  {/* Desktop center node */}
                  <div className="pointer-events-none absolute left-1/2 top-1/2 z-20 hidden -translate-x-1/2 -translate-y-1/2 md:flex">
                    <div className="glass flex h-12 w-12 items-center justify-center rounded-full border-lavender/60 bg-ink/50 shadow-[0_0_24px_rgba(94,0,255,0.65)]">
                      <MilestoneIcon kind={item.kind} />
                    </div>
                  </div>

                  {/* Card side */}
                  <div
                    className={`md:col-span-5 ${
                      isLeft ? "md:col-start-1 md:text-right" : "md:col-start-8 md:text-left"
                    }`}
                  >
                    <motion.div
                      whileHover={{ y: -6, scale: 1.015 }}
                      transition={{ type: "spring", stiffness: 260, damping: 20 }}
                      className="glass group relative overflow-hidden rounded-[26px] p-6 transition-colors hover:border-lavender/60 md:p-7"
                    >
                      <div
                        className={`flex items-center gap-3 ${
                          isLeft ? "md:justify-end" : "justify-start"
                        }`}
                      >
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-violet/45 md:hidden">
                          <MilestoneIcon kind={item.kind} />
                        </span>
                        <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 font-pixel text-[20px] leading-none text-lavender">
                          {item.months}
                        </span>
                      </div>

                      <h3 className="font-serif mt-4 text-[clamp(28px,3vw,38px)] leading-[1.08] text-white">
                        {item.title}
                      </h3>
                      <p className="font-hand mt-2 text-[22px] leading-snug text-lavender/90">
                        {item.note}
                      </p>

                      {/* Subtle corner number */}
                      <span
                        className={`font-pixel pointer-events-none absolute top-3 text-[36px] leading-none text-white/[0.08] transition-colors group-hover:text-lavender/20 ${
                          isLeft ? "left-5" : "right-5"
                        }`}
                      >
                        0{idx + 1}
                      </span>
                    </motion.div>
                  </div>

                  {/* Floating month label on opposite side (desktop) */}
                  <div
                    className={`hidden md:col-span-5 md:flex md:flex-col ${
                      isLeft
                        ? "md:col-start-8 md:items-start md:pl-6"
                        : "md:col-start-1 md:row-start-1 md:items-end md:pr-6"
                    }`}
                  >
                    <span className="font-hand text-[26px] text-white/70">{item.months}</span>
                    <Doodle
                      kind={idx === 0 ? "bolt" : idx === 1 ? "sparkleSmall" : "flower"}
                      color="rgba(217,200,255,0.5)"
                      stroke={2.6}
                      className="mt-1 h-9 w-9"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
