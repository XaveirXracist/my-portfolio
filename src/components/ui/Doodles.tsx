"use client";

import { useEffect, type CSSProperties, type RefObject } from "react";
import { gsap } from "@/lib/gsap";

/**
 * Hand-drawn doodle set. Strokes are intentionally a little wobbly so they read
 * like marker scribbles on the design, not icon-library glyphs.
 */
const PATHS: Record<string, string[]> = {
  star: [
    "M50 8 C53 30 57 38 60 40 C70 42 84 42 92 45 C82 52 72 58 68 63 C70 74 74 86 76 94 C66 86 58 80 50 76 C42 80 33 87 24 94 C27 84 30 72 32 63 C26 57 17 51 8 45 C18 42 30 42 40 40 C44 34 47 22 50 8 Z",
  ],
  sparkle: [
    "M50 6 C52 34 58 46 94 50 C60 54 52 64 50 94 C48 64 40 54 6 50 C40 46 48 34 50 6 Z",
  ],
  sparkleSmall: ["M50 20 C51 40 58 48 80 50 C58 52 51 60 50 80 C49 60 42 52 20 50 C42 48 49 40 50 20 Z"],
  arrow: [
    "M8 70 C24 40 52 26 86 30",
    "M70 16 C76 22 82 27 88 30 C82 36 77 42 73 50",
  ],
  arrowLoop: [
    "M6 62 C20 30 46 22 54 40 C60 56 40 64 36 50 C32 34 56 22 90 28",
    "M76 14 C82 20 87 25 92 28 C86 34 81 40 78 46",
  ],
  smiley: [
    "M50 8 C76 8 92 26 92 50 C92 76 74 92 50 92 C24 92 8 74 8 50 C8 26 26 9 52 8",
    "M36 36 L36 44",
    "M64 36 L64 44",
    "M30 60 C40 74 60 76 72 60",
  ],
  heart: [
    "M50 86 C30 70 10 56 12 34 C14 18 34 12 50 30 C66 12 86 18 88 34 C90 56 70 70 50 86 Z",
  ],
  squiggle: ["M4 50 C14 30 24 30 30 50 C36 70 46 70 52 50 C58 30 68 30 74 50 C80 70 90 70 96 50"],
  spiral: [
    "M52 50 C52 46 46 44 44 48 C40 56 52 62 58 54 C66 44 56 30 44 34 C28 40 30 64 48 70 C70 76 84 56 78 38 C72 20 50 12 32 22",
  ],
  bolt: ["M58 6 L26 54 L50 54 L40 94 L76 40 L52 40 L58 6 Z"],
  crown: ["M12 74 L18 30 L36 52 L50 22 L64 52 L82 30 L88 74 Z", "M14 86 L86 86"],
  circle: [
    "M18 52 C14 28 40 12 64 18 C88 24 96 52 84 72 C72 90 38 94 22 78 C12 68 14 50 30 40",
  ],
  underline: ["M4 60 C30 50 60 48 96 54", "M14 72 C40 64 66 64 88 68"],
  flower: [
    "M50 50 C40 30 46 14 50 14 C54 14 60 30 50 50 C70 40 86 46 86 50 C86 54 70 60 50 50 C60 70 54 86 50 86 C46 86 40 70 50 50 C30 60 14 54 14 50 C14 46 30 40 50 50 Z",
  ],
  eye: ["M8 50 C26 24 74 24 92 50 C74 76 26 76 8 50 Z", "M50 40 C56 40 60 44 60 50 C60 56 56 60 50 60 C44 60 40 56 40 50 C40 44 44 40 50 40 Z"],
  plus: ["M50 18 L50 82", "M18 50 L82 50"],
};

export type DoodleKind = keyof typeof PATHS;

type Props = {
  kind: DoodleKind;
  className?: string;
  style?: CSSProperties;
  color?: string;
  fill?: string;
  stroke?: number;
  /** opt this doodle into cursor proximity reactions */
  reactive?: boolean;
  title?: string;
};

export function Doodle({ kind, className = "", style, color = "currentColor", fill = "none", stroke = 3, reactive = true, title }: Props) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={`doodle pointer-events-none select-none ${className}`}
      style={style}
      data-doodle={reactive ? "" : undefined}
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      fill="none"
    >
      {title && <title>{title}</title>}
      {PATHS[kind].map((d, i) => (
        <path
          key={i}
          d={d}
          pathLength={1}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill={i === 0 ? fill : "none"}
        />
      ))}
    </svg>
  );
}

/**
 * Doodles within `scope` wiggle, spin a touch and get nudged away when the
 * cursor approaches. Uses one pointermove listener + quickTo setters.
 */
export function useDoodleReactivity(scope: RefObject<HTMLElement | null>, radius = 170) {
  useEffect(() => {
    const root = scope.current;
    if (!root) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = Array.from(root.querySelectorAll<SVGElement>("[data-doodle]"));
    const setters = els.map((el) => ({
      el,
      x: gsap.quickTo(el, "x", { duration: 0.7, ease: "power3" }),
      y: gsap.quickTo(el, "y", { duration: 0.7, ease: "power3" }),
      r: gsap.quickTo(el, "rotation", { duration: 0.9, ease: "power3" }),
      s: gsap.quickTo(el, "scale", { duration: 0.6, ease: "back.out(3)" }),
      hot: false,
    }));
    const onMove = (e: PointerEvent) => {
      for (const s of setters) {
        const b = s.el.getBoundingClientRect();
        if (b.bottom < -200 || b.top > window.innerHeight + 200) continue;
        const cx = b.left + b.width / 2 - (Number(gsap.getProperty(s.el, "x")) || 0);
        const cy = b.top + b.height / 2 - (Number(gsap.getProperty(s.el, "y")) || 0);
        const dx = cx - e.clientX;
        const dy = cy - e.clientY;
        const d = Math.hypot(dx, dy);
        if (d < radius) {
          const f = 1 - d / radius;
          s.x((dx / (d || 1)) * f * 26);
          s.y((dy / (d || 1)) * f * 26);
          s.r(f * (dx > 0 ? 24 : -24));
          s.s(1 + f * 0.35);
          s.hot = true;
        } else if (s.hot) {
          s.hot = false;
          s.x(0);
          s.y(0);
          s.r(0);
          s.s(1);
        }
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [scope, radius]);
}
