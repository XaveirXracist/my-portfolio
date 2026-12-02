"use client";

import { useSyncExternalStore } from "react";

/**
 * A tiny global pointer store. Updated once per pointer event and read inside
 * rAF loops (GSAP tickers, R3F useFrame) — never through React state — so
 * cursor-reactive elements don't trigger re-renders.
 */
export const pointer = {
  /** px, viewport space */
  x: typeof window !== "undefined" ? window.innerWidth / 2 : 0,
  y: typeof window !== "undefined" ? window.innerHeight / 2 : 0,
  /** normalised -1..1 (y up = -1 top) */
  nx: 0,
  ny: 0,
  /** has the user moved at all yet */
  active: false,
  /** latest pointer type */
  type: "mouse" as string,
};

let bound = false;
export function bindPointer() {
  if (bound || typeof window === "undefined") return;
  bound = true;
  const update = (x: number, y: number, type: string) => {
    pointer.x = x;
    pointer.y = y;
    pointer.nx = (x / window.innerWidth) * 2 - 1;
    pointer.ny = (y / window.innerHeight) * 2 - 1;
    pointer.active = true;
    pointer.type = type;
  };
  window.addEventListener(
    "pointermove",
    (e) => update(e.clientX, e.clientY, e.pointerType),
    { passive: true },
  );
  window.addEventListener(
    "pointerdown",
    (e) => update(e.clientX, e.clientY, e.pointerType),
    { passive: true },
  );
}

function subscribeMQ(query: string) {
  return (cb: () => void) => {
    const mq = window.matchMedia(query);
    mq.addEventListener("change", cb);
    return () => mq.removeEventListener("change", cb);
  };
}

function useMediaQuery(query: string, serverValue = false) {
  return useSyncExternalStore(
    subscribeMQ(query),
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}

/** True on devices without a precise hovering pointer (phones, tablets). */
export function useIsTouch() {
  return useMediaQuery("(hover: none), (pointer: coarse)");
}

export function usePrefersReducedMotion() {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}

export function useIsMobile() {
  return useMediaQuery("(max-width: 767px)");
}

const noopSubscribe = () => () => {};

/** Becomes true once on the client after hydration. */
export function useMounted() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
