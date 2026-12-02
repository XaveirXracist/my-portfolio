"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { gsap, ScrollTrigger } from "@/lib/gsap";

/** Shared handle so the nav / loader can drive the scroll. */
export const scroller: { lenis: Lenis | null } = { lenis: null };

export function scrollToTarget(target: string | number | HTMLElement) {
  if (scroller.lenis) {
    scroller.lenis.scrollTo(target as never, { duration: 1.6, offset: 0 });
  } else if (typeof target === "string") {
    document.querySelector(target)?.scrollIntoView({ behavior: "smooth" });
  } else if (typeof target === "number") {
    window.scrollTo({ top: target, behavior: "smooth" });
  } else {
    target.scrollIntoView({ behavior: "smooth" });
  }
}

/** Lenis smooth scroll synced to GSAP's ticker so ScrollTrigger stays frame-perfect. */
export default function SmoothScroll({ locked }: { locked: boolean }) {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.4,
    });
    scroller.lenis = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
      scroller.lenis = null;
    };
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    if (locked) {
      scroller.lenis?.stop();
      html.style.overflow = "hidden";
    } else {
      scroller.lenis?.start();
      html.style.overflow = "";
      requestAnimationFrame(() => ScrollTrigger.refresh());
    }
  }, [locked]);

  return null;
}
