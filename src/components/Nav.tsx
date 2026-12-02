"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { profile } from "@/lib/content";
import { scrollToTarget } from "@/components/SmoothScroll";
import Magnetic from "@/components/cursor/Magnetic";

const LINKS = [
  { label: "About", href: "#about" },
  { label: "Work", href: "#work" },
  { label: "Journey", href: "#journey" },
  { label: "Contact", href: "#contact" },
];

/**
 * Figma top bar: "xaveirr" + glass email pill on the left, About / Work /
 * Contact on the right. Kept, then made sticky, magnetic and copy-to-clipboard.
 */
export default function Nav({ visible }: { visible: boolean }) {
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const last = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 32);
      setHidden(y > 240 && y > last.current + 4);
      if (y < last.current - 4) setHidden(false);
      last.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.location.href = `mailto:${profile.email}`;
    }
  };

  const go = (href: string) => {
    setOpen(false);
    scrollToTarget(href);
  };

  return (
    <motion.header
      initial={{ y: -40, opacity: 0 }}
      animate={{ y: visible && !hidden ? 0 : -110, opacity: visible ? 1 : 0 }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      className={`section-pad fixed inset-x-0 top-0 z-[90] flex items-center justify-between transition-colors duration-300 ${
        scrolled
          ? "border-b border-white/15 bg-[#20123d]/65 py-3.5 backdrop-blur-xl md:py-4"
          : "py-5 md:py-7"
      }`}
    >
      <div className="flex items-center gap-4 md:gap-10">
        <button
          onClick={() => go("#top")}
          className="group relative overflow-hidden py-0.5 font-sans text-[15px] tracking-wide text-white"
          data-cursor-label="top"
          aria-label="Back to top"
        >
          <span className="block transition-transform duration-500 group-hover:-translate-y-full group-hover:opacity-0">
            {profile.handle}
          </span>
          <span className="font-pixel absolute inset-x-0 top-full block text-[20px] leading-none text-lavender transition-transform duration-500 group-hover:-translate-y-[105%]">
            {profile.handle}
          </span>
        </button>
        <Magnetic strength={0.25} className="hidden sm:inline-block">
          <button
            onClick={copy}
            className="glass relative overflow-hidden rounded-full px-4 py-2.5 font-sans text-[13px] text-white md:text-[14px]"
            aria-label={`Copy email ${profile.email}`}
            data-cursor-label={copied ? "yay" : "copy"}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={copied ? "c" : "e"}
                initial={{ y: 14, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -14, opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="block"
              >
                {copied ? "copied to clipboard ✦" : profile.email}
              </motion.span>
            </AnimatePresence>
          </button>
        </Magnetic>
      </div>

      <nav aria-label="Primary" className="hidden items-center gap-10 md:flex lg:gap-16">
        {LINKS.map((l) => (
          <Magnetic key={l.href} strength={0.4} radius={22}>
            <a
              href={l.href}
              onClick={(e) => {
                e.preventDefault();
                go(l.href);
              }}
              className="group relative block overflow-hidden font-sans text-[14px] text-white"
            >
              <span className="block transition-transform duration-500 ease-[var(--ease-out)] group-hover:-translate-y-full">
                {l.label}
              </span>
              <span className="font-serif absolute inset-0 block translate-y-full text-[17px] italic leading-[1] text-lavender transition-transform duration-500 ease-[var(--ease-out)] group-hover:translate-y-0">
                {l.label}
              </span>
            </a>
          </Magnetic>
        ))}
      </nav>

      <button
        className="glass relative z-[95] flex h-11 w-11 items-center justify-center rounded-full md:hidden"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? "Close menu" : "Open menu"}
      >
        <span className={`absolute h-[1.5px] w-5 bg-white transition-transform duration-300 ${open ? "rotate-45" : "-translate-y-[4px]"}`} />
        <span className={`absolute h-[1.5px] w-5 bg-white transition-transform duration-300 ${open ? "-rotate-45" : "translate-y-[4px]"}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ clipPath: "circle(0% at 92% 6%)" }}
            animate={{ clipPath: "circle(150% at 92% 6%)" }}
            exit={{ clipPath: "circle(0% at 92% 6%)" }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[92] flex flex-col justify-center gap-4 bg-[radial-gradient(circle_at_20%_20%,#7c3aff,#2a0f6b_70%)] px-8"
          >
            {LINKS.map((l, i) => (
              <motion.a
                key={l.href}
                href={l.href}
                onClick={(e) => {
                  e.preventDefault();
                  go(l.href);
                }}
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.15 + i * 0.07 }}
                className="font-serif text-[15vw] leading-[1] text-white"
              >
                {l.label}
                <span className="font-pixel ml-3 align-top text-[5vw] text-lavender">0{i + 1}</span>
              </motion.a>
            ))}
            <button onClick={copy} className="font-sans mt-8 text-left text-sm text-white/80">
              {copied ? "copied ✦" : profile.email}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
