"use client";

import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";

type Props = {
  children: ReactNode;
  /** 0..1 how far the element travels toward the cursor */
  strength?: number;
  /** extra px around the element that still attracts */
  radius?: number;
  className?: string;
  /** move the inner content a bit more for a layered parallax feel */
  inner?: boolean;
};

/** Magnetic hover — disabled automatically on touch devices. */
export default function Magnetic({ children, strength = 0.35, radius = 40, className = "", inner = true }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrap.current;
    const c = content.current;
    if (!el || !c) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const xTo = gsap.quickTo(el, "x", { duration: 0.6, ease: "power3" });
    const yTo = gsap.quickTo(el, "y", { duration: 0.6, ease: "power3" });
    const cxTo = gsap.quickTo(c, "x", { duration: 0.6, ease: "power3" });
    const cyTo = gsap.quickTo(c, "y", { duration: 0.6, ease: "power3" });
    let inside = false;

    const onMove = (e: PointerEvent) => {
      const b = el.getBoundingClientRect();
      const mx = b.left + b.width / 2;
      const my = b.top + b.height / 2;
      const dx = e.clientX - mx;
      const dy = e.clientY - my;
      const within =
        Math.abs(dx) < b.width / 2 + radius && Math.abs(dy) < b.height / 2 + radius;
      if (within) {
        inside = true;
        xTo(dx * strength);
        yTo(dy * strength);
        if (inner) {
          cxTo(dx * strength * 0.35);
          cyTo(dy * strength * 0.35);
        }
      } else if (inside) {
        inside = false;
        gsap.to(el, { x: 0, y: 0, duration: 0.9, ease: "elastic.out(1, 0.35)" });
        gsap.to(c, { x: 0, y: 0, duration: 0.9, ease: "elastic.out(1, 0.35)" });
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [strength, radius, inner]);

  return (
    <div ref={wrap} className={`inline-block will-change-transform ${className}`}>
      <div ref={content} className="will-change-transform">
        {children}
      </div>
    </div>
  );
}
