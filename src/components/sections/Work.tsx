"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion } from "motion/react";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap";
import { projects } from "@/lib/content";
import { Doodle, useDoodleReactivity } from "@/components/ui/Doodles";
import Magnetic from "@/components/cursor/Magnetic";

/**
 * Slide 4 — My Work, faithful to Figma "MacBook Air - 4 / 5 / 6":
 *   - "My work" serif title with #5e00ff violet accent
 *   - Violet hairline divider rules above and below
 *   - Interactive horizontal project carousel supporting mouse drag, touch swipe,
 *     left/right arrows, keyboard navigation, hover zoom, and smooth pagination.
 */
export default function Work() {
  const root = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [dragging, setDragging] = useState(false);

  const dragState = useRef<{
    down: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    locked: "h" | "v" | null;
    deltaX: number;
    startTime: number;
  }>({
    down: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    locked: null,
    deltaX: 0,
    startTime: 0,
  });

  useDoodleReactivity(root, 170);

  const total = projects.length;
  const go = useCallback(
    (next: number) => {
      setActive(((next % total) + total) % total);
    },
    [total],
  );

  // Keyboard arrow navigation when section is in focus or hovered
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = root.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const inView = r.top < window.innerHeight * 0.65 && r.bottom > window.innerHeight * 0.35;
      if (!inView) return;
      if (e.key === "ArrowRight") go(active + 1);
      if (e.key === "ArrowLeft") go(active - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, go]);

  useGSAP(
    () => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce) return;
      gsap.from(".work-reveal", {
        y: 36,
        opacity: 0,
        duration: 0.95,
        stagger: 0.1,
        ease: "expo.out",
        scrollTrigger: {
          trigger: root.current,
          start: "top 75%",
          once: true,
        },
      });
    },
    { scope: root },
  );

  // Pointer drag + touch swipe handlers
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("a, button")) return;
    dragState.current = {
      down: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      locked: null,
      deltaX: 0,
      startTime: performance.now(),
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = dragState.current;
    if (!s.down || e.pointerId !== s.pointerId) return;
    const dx = e.clientX - s.startX;
    const dy = e.clientY - s.startY;
    if (!s.locked) {
      if (Math.hypot(dx, dy) < 8) return;
      s.locked = Math.abs(dx) >= Math.abs(dy) ? "h" : "v";
      if (s.locked === "h") {
        setDragging(true);
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    }
    if (s.locked === "h") {
      s.deltaX = dx;
      setDragOffset(dx);
    }
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = dragState.current;
    if (!s.down || e.pointerId !== s.pointerId) return;
    s.down = false;
    if (s.locked === "h") {
      const elapsed = Math.max(1, performance.now() - s.startTime);
      const velocity = s.deltaX / elapsed; // px/ms
      const threshold = (viewport.current?.clientWidth ?? 800) * 0.14;
      if (s.deltaX < -threshold || velocity < -0.35) {
        go(active + 1);
      } else if (s.deltaX > threshold || velocity > 0.35) {
        go(active - 1);
      }
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
    setDragging(false);
    setDragOffset(0);
  };

  const currentProject = projects[active];

  return (
    <section
      id="work"
      ref={root}
      className="section-pad relative z-10 flex min-h-[100dvh] w-full flex-col justify-center overflow-hidden py-24 md:py-32"
    >
      {/* Dynamic subtle ambient aura tinted to the active project */}
      <div
        aria-hidden
        className="pointer-events-none absolute right-[10%] top-[52%] h-[48vmin] w-[48vmin] -translate-y-1/2 rounded-full opacity-40 blur-[130px] transition-colors duration-700"
        style={{ background: currentProject.accent }}
      />

      {/* Purposeful floating doodles in outer margins */}
      <Doodle
        kind="sparkle"
        color="rgba(255,255,255,0.45)"
        stroke={2.5}
        className="absolute right-[7%] top-[14%] h-10 w-10 md:h-12 md:w-12"
      />
      <Doodle
        kind="star"
        color="rgba(217,200,255,0.45)"
        stroke={2.5}
        className="absolute bottom-[12%] left-[5%] hidden h-10 w-10 md:block"
      />

      <div className="mx-auto w-full max-w-[1320px]">
        {/* Header row: Figma "My work" + navigation controls */}
        <div className="work-reveal flex flex-wrap items-end justify-between gap-6">
          <div className="relative">
            <h2 className="font-serif text-[clamp(48px,6vw,84px)] leading-[0.95] text-white">
              My{" "}
              <span
                className="italic text-violet"
                style={{ textShadow: "0 0 30px rgba(162,116,242,0.55)" }}
              >
                work
              </span>
            </h2>
            <span className="font-hand mt-1 block text-[22px] text-lavender/90">
              drag, swipe or use the arrows →
            </span>
          </div>

          <div className="flex items-center gap-4">
            <span className="font-pixel text-[30px] leading-none tracking-wider text-white/85">
              {currentProject.index}
              <span className="text-white/40"> / 0{total}</span>
            </span>

            <div className="flex items-center gap-2.5">
              <Magnetic strength={0.35} radius={20}>
                <button
                  type="button"
                  onClick={() => go(active - 1)}
                  aria-label="Previous project"
                  className="glass flex h-12 w-12 items-center justify-center rounded-full text-white transition-all hover:border-white/50 hover:bg-violet/60 active:scale-95"
                >
                  <ArrowLeft className="h-5 w-5" strokeWidth={1.75} />
                </button>
              </Magnetic>
              <Magnetic strength={0.35} radius={20}>
                <button
                  type="button"
                  onClick={() => go(active + 1)}
                  aria-label="Next project"
                  className="glass flex h-12 w-12 items-center justify-center rounded-full text-white transition-all hover:border-white/50 hover:bg-violet/60 active:scale-95"
                >
                  <ArrowRight className="h-5 w-5" strokeWidth={1.75} />
                </button>
              </Magnetic>
            </div>
          </div>
        </div>

        {/* Top hairline rule (Figma signature element) */}
        <div
          aria-hidden
          className="work-reveal mt-8 h-[1px] w-full bg-gradient-to-r from-violet/60 via-white/30 to-violet/20"
        />

        {/* Interactive Horizontal Carousel Viewport */}
        <div
          ref={viewport}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          data-cursor="drag"
          data-cursor-label="drag"
          className="work-reveal relative mt-8 select-none overflow-hidden py-4 touch-pan-y"
        >
          <motion.div
            className="flex"
            animate={{
              x: `calc(${-active * 100}% + ${dragOffset}px)`,
            }}
            transition={
              dragging
                ? { duration: 0 }
                : { type: "spring", stiffness: 210, damping: 28, mass: 0.9 }
            }
          >
            {projects.map((p, idx) => {
              const isActive = idx === active;
              return (
                <article
                  key={p.index}
                  aria-hidden={!isActive}
                  className="w-full shrink-0 px-1"
                >
                  <motion.div
                    animate={{
                      scale: isActive ? 1 : 0.93,
                      opacity: isActive ? 1 : 0.45,
                    }}
                    transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                    className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10"
                  >
                    {/* Left info column — faithful to Figma 01 / title / category / tools & features */}
                    <div className="flex flex-col items-start lg:col-span-5">
                      <div className="flex items-baseline gap-6">
                        <span className="font-serif text-[clamp(48px,5.5vw,76px)] leading-none text-white/95">
                          {p.index}
                        </span>
                        <div>
                          <h3 className="font-serif text-[clamp(30px,3.2vw,44px)] leading-[1.08] text-white">
                            {p.title}
                          </h3>
                          <p className="font-sans mt-1 text-[15px] tracking-wide text-lavender">
                            {p.category}
                          </p>
                        </div>
                      </div>

                      <p className="font-sans mt-6 max-w-[44ch] text-[15px] leading-relaxed text-white/85 md:text-[16px]">
                        {p.description}
                      </p>

                      {/* Tools & features (exact Figma heading in violet) */}
                      <div className="mt-7">
                        <p
                          className="font-serif text-[26px] leading-none text-violet md:text-[30px]"
                          style={{ textShadow: "0 0 22px rgba(217,200,255,0.45)" }}
                        >
                          tools &amp; features
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {p.tools.map((tool) => (
                            <span
                              key={tool}
                              className="glass rounded-full px-3.5 py-1.5 font-sans text-[13px] text-white/95"
                            >
                              {tool}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Optional live link if present in Figma screenshot */}
                      <div className="mt-8 flex items-center gap-4">
                        {p.href ? (
                          <Magnetic strength={0.3}>
                            <a
                              href={p.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-white px-5 py-2.5 font-sans text-[13px] font-medium text-ink transition-transform hover:scale-[1.02] active:scale-95"
                              data-cursor="view"
                              data-cursor-label="open"
                            >
                              Visit live site
                              <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
                            </a>
                          </Magnetic>
                        ) : (
                          <span className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 font-hand text-[20px] leading-none text-lavender">
                            motion edit showcase ✦
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Right preview column — framed showcase with hover zoom */}
                    <div className="lg:col-span-7">
                      <div
                        className="glass group relative overflow-hidden rounded-[28px] p-3 transition-all duration-500 hover:border-white/40 md:p-4"
                        data-cursor="view"
                        data-cursor-label={p.href ? "preview" : "reel"}
                      >
                        {/* Top subtle browser/reel bar */}
                        <div className="mb-3 flex items-center justify-between gap-3 px-2">
                          <div className="flex shrink-0 items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-full bg-white/30" />
                            <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                          </div>
                          <span className="font-pixel max-w-[75%] truncate text-[18px] leading-none text-white/65">
                            {p.href ? p.href.replace("https://", "") : "threshold_image_1.mp4"}
                          </span>
                        </div>

                        {p.orientation === "landscape" ? (
                          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[18px] bg-ink">
                            <Image
                              src={p.image}
                              alt={p.imageAlt}
                              fill
                              sizes="(max-width: 1024px) 92vw, 54vw"
                              className="object-cover object-top transition-transform duration-700 ease-[var(--ease-out)] group-hover:scale-[1.05]"
                              priority={idx === 0}
                            />
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/30 via-transparent to-transparent opacity-60 transition-opacity duration-500 group-hover:opacity-20" />
                          </div>
                        ) : (
                          <div className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-[18px] bg-[#0b0716]">
                            {/* Ambient blurred backdrop of the edit */}
                            <Image
                              src={p.image}
                              alt=""
                              aria-hidden
                              fill
                              sizes="(max-width: 1024px) 92vw, 54vw"
                              className="scale-125 object-cover opacity-30 blur-2xl"
                            />
                            <div className="relative z-10 h-[92%] aspect-[680/1000] overflow-hidden rounded-xl border border-white/20 shadow-2xl">
                              <Image
                                src={p.image}
                                alt={p.imageAlt}
                                fill
                                sizes="320px"
                                className="object-cover transition-transform duration-700 ease-[var(--ease-out)] group-hover:scale-[1.06]"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                </article>
              );
            })}
          </motion.div>
        </div>

        {/* Bottom hairline rule (Figma signature element) */}
        <div
          aria-hidden
          className="work-reveal mt-8 h-[1px] w-full bg-gradient-to-r from-violet/20 via-white/30 to-violet/60"
        />

        {/* Pagination indicators + quick project selector */}
        <div className="work-reveal mt-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5" role="tablist" aria-label="Select project">
            {projects.map((p, idx) => {
              const isActive = idx === active;
              return (
                <button
                  key={p.index}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Show project ${p.index}: ${p.title}`}
                  onClick={() => go(idx)}
                  className="group flex items-center gap-2 py-2"
                >
                  <span
                    className={`block h-2 rounded-full transition-all duration-500 ${
                      isActive
                        ? "w-12 bg-white shadow-[0_0_16px_rgba(217,200,255,0.9)]"
                        : "w-3 bg-white/35 group-hover:bg-white/65"
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="hidden items-center gap-6 sm:flex">
            {projects.map((p, idx) => (
              <button
                key={p.index}
                type="button"
                onClick={() => go(idx)}
                className={`font-sans text-[13px] transition-colors ${
                  idx === active ? "text-white" : "text-white/45 hover:text-white/80"
                }`}
              >
                <span className="font-pixel mr-1.5 text-[18px] text-lavender">{p.index}</span>
                {p.title}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
