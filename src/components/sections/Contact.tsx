"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Check, Copy, Mail } from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap";
import { profile, socials } from "@/lib/content";
import { Doodle, useDoodleReactivity } from "@/components/ui/Doodles";
import Magnetic from "@/components/cursor/Magnetic";

/**
 * Slide 6 — Contact section faithful to Figma "MacBook Air - 7":
 *   - Huge expressive "Contacts" serif heading in #5e00ff
 *   - "LET'S CONNECT / Have an idea? Let's talk!" + interactive email link & copy
 *   - "social" list (github, twitter, instagram, discord)
 *   - "designed and developed by lucky sain"
 *   - Seamless atmospheric gradient fade at the bottom into the December × 2027 Finale
 */
export default function Contact() {
  const root = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);
  const [copiedSocial, setCopiedSocial] = useState<string | null>(null);

  useDoodleReactivity(root, 180);

  useGSAP(
    () => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce) return;

      gsap.from(".contact-reveal", {
        y: 40,
        opacity: 0,
        duration: 1.0,
        stagger: 0.09,
        ease: "expo.out",
        scrollTrigger: {
          trigger: root.current,
          start: "top 72%",
          once: true,
        },
      });
    },
    { scope: root },
  );

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.contactEmail);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = `mailto:${profile.contactEmail}`;
    }
  };

  const copySocialHandle = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedSocial(label);
      setTimeout(() => setCopiedSocial((cur) => (cur === label ? null : cur)), 2000);
    } catch {
      setCopiedSocial(label);
      setTimeout(() => setCopiedSocial((cur) => (cur === label ? null : cur)), 2000);
    }
  };

  return (
    <section
      id="contact"
      ref={root}
      className="section-pad relative z-10 flex min-h-[96dvh] w-full flex-col justify-between overflow-hidden pb-24 pt-28 md:pb-32 md:pt-36"
    >
      {/* Seamless atmospheric deepen toward the Finale */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-b from-transparent via-[#2b145c]/55 to-[#12072b]"
      />

      {/* Ambient floating doodles */}
      <Doodle
        kind="sparkle"
        color="rgba(255,255,255,0.45)"
        stroke={2.5}
        className="absolute left-[8%] top-[14%] h-10 w-10 md:h-12 md:w-12"
      />
      <Doodle
        kind="smiley"
        color="rgba(217,200,255,0.55)"
        stroke={2.7}
        className="absolute right-[9%] top-[18%] h-11 w-11 md:h-14 md:w-14"
      />
      <Doodle
        kind="heart"
        color="rgba(217,200,255,0.45)"
        stroke={2.6}
        className="absolute bottom-[22%] right-[12%] hidden h-10 w-10 md:block"
      />
      <Doodle
        kind="arrowLoop"
        color="rgba(255,255,255,0.35)"
        stroke={2.6}
        className="absolute left-[42%] top-[24%] hidden h-12 w-16 lg:block"
      />

      <div className="relative z-10 mx-auto my-auto w-full max-w-[1320px]">
        {/* Top huge expressive Contacts heading — exact Figma spirit */}
        <div className="contact-reveal relative">
          <h2
            className="font-serif text-[clamp(64px,11vw,160px)] leading-[0.88] tracking-tight text-violet/85"
            style={{
              textShadow:
                "0 0 60px rgba(162,116,242,0.5), 0 1px 0 rgba(255,255,255,0.28)",
            }}
          >
            Contacts
          </h2>
          <span className="font-hand mt-2 inline-block text-[24px] text-lavender/90 md:ml-2">
            don&apos;t be a stranger — say hello!
          </span>
        </div>

        {/* Main 3-column Figma grid: Let's Connect + Email / Social / Credit */}
        <div className="mt-12 grid grid-cols-1 gap-12 border-t border-white/15 pt-12 md:grid-cols-12 md:gap-8">
          {/* Left: LET'S CONNECT & interactive email */}
          <div className="contact-reveal flex flex-col items-start md:col-span-6">
            <span className="font-pixel text-[24px] tracking-widest text-lavender">
              LET&apos;S CONNECT
            </span>
            <p className="font-serif mt-3 text-[clamp(30px,3.6vw,48px)] leading-[1.08] text-white">
              Have an idea?{" "}
              <span className="italic text-lavender">Let&apos;s talk!</span>
            </p>
            <p className="font-sans mt-4 max-w-[44ch] text-[15px] leading-relaxed text-white/80 md:text-[16px]">
              For questions, collaborations or just to say hello, reach me by email.
            </p>

            {/* Primary interactive email card */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Magnetic strength={0.25}>
                <a
                  href={`mailto:${profile.contactEmail}`}
                  className="glass group inline-flex items-center gap-3 rounded-full px-6 py-3.5 transition-all hover:border-lavender/70 hover:bg-violet/45"
                  data-cursor="view"
                  data-cursor-label="mail"
                >
                  <Mail className="h-4 w-4 text-lavender" strokeWidth={1.75} />
                  <span className="font-serif text-[22px] italic leading-none text-white md:text-[26px]">
                    {profile.contactEmail}
                  </span>
                  <ArrowUpRight
                    className="h-4 w-4 text-lavender transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    strokeWidth={2}
                  />
                </a>
              </Magnetic>

              <Magnetic strength={0.3}>
                <button
                  type="button"
                  onClick={copyEmail}
                  aria-label="Copy contact email"
                  className="glass inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-3.5 font-sans text-[13px] text-white/90 transition-colors hover:border-white/45 hover:text-white active:scale-95"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {copied ? (
                      <motion.span
                        key="copied"
                        initial={{ y: 8, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: -8, opacity: 0 }}
                        className="inline-flex items-center gap-1.5 text-lavender"
                      >
                        <Check className="h-4 w-4" strokeWidth={2} />
                        Copied
                      </motion.span>
                    ) : (
                      <motion.span
                        key="copy"
                        initial={{ y: 8, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: -8, opacity: 0 }}
                        className="inline-flex items-center gap-1.5"
                      >
                        <Copy className="h-4 w-4" strokeWidth={1.75} />
                        Copy email
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>
              </Magnetic>
            </div>

            <p className="font-sans mt-4 text-[13px] text-white/55">
              also reachable at{" "}
              <a
                href={`mailto:${profile.email}`}
                className="underline decoration-white/30 underline-offset-4 transition-colors hover:text-lavender hover:decoration-lavender"
              >
                {profile.email}
              </a>
            </p>
          </div>

          {/* Center: Figma "social" list */}
          <div className="contact-reveal flex flex-col items-start md:col-span-3">
            <h3
              className="font-serif text-[36px] leading-none text-violet md:text-[44px]"
              style={{ textShadow: "0 0 26px rgba(217,200,255,0.45)" }}
            >
              social
            </h3>
            <ul className="mt-5 flex flex-col gap-3.5">
              {socials.map((s) => (
                <li key={s.label}>
                  <Magnetic strength={0.3} radius={18}>
                    {s.href ? (
                      <a
                        href={s.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group inline-flex items-baseline gap-2.5 font-serif text-[26px] leading-tight text-white/90 transition-colors hover:text-lavender md:text-[30px]"
                        data-cursor="link"
                      >
                        <span className="transition-transform duration-300 group-hover:translate-x-1">
                          {s.label}
                        </span>
                        <span className="font-sans text-[12px] text-white/50 transition-colors group-hover:text-lavender/90">
                          {s.handle}
                        </span>
                        <ArrowUpRight
                          className="h-4 w-4 self-center opacity-50 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-100"
                          strokeWidth={1.75}
                        />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => s.copyValue && copySocialHandle(s.label, s.copyValue)}
                        className="group inline-flex items-baseline gap-2.5 font-serif text-[26px] leading-tight text-white/90 transition-colors hover:text-lavender md:text-[30px]"
                        data-cursor="link"
                        data-cursor-label={copiedSocial === s.label ? "copied" : "copy"}
                        aria-label={`Copy ${s.label} handle ${s.handle}`}
                      >
                        <span className="transition-transform duration-300 group-hover:translate-x-1">
                          {s.label}
                        </span>
                        <span className="font-sans text-[12px] text-lavender/85">
                          {copiedSocial === s.label ? "copied ✦" : s.handle}
                        </span>
                        {copiedSocial === s.label ? (
                          <Check className="h-4 w-4 self-center text-lavender" strokeWidth={2} />
                        ) : (
                          <Copy
                            className="h-3.5 w-3.5 self-center opacity-50 transition-opacity group-hover:opacity-100"
                            strokeWidth={1.75}
                          />
                        )}
                      </button>
                    )}
                  </Magnetic>
                </li>
              ))}
            </ul>
          </div>

          {/* Right: Figma credit + bridge cue to the Finale */}
          <div className="contact-reveal flex flex-col items-start justify-between gap-8 md:col-span-3 md:items-end md:text-right">
            <div>
              <p className="font-serif text-[24px] leading-snug text-white/85 md:text-[26px]">
                designed and developed
                <span className="block italic text-lavender">
                  by {profile.firstName.toLowerCase()} {profile.lastName.toLowerCase()}
                </span>
              </p>
            </div>

            <div className="glass rounded-2xl px-4 py-3 text-left md:text-right">
              <p className="font-pixel text-[19px] tracking-wider text-lavender">
                WAIT — KEEP SCROLLING
              </p>
              <p className="font-hand mt-0.5 text-[20px] leading-tight text-white/85">
                one more chapter below ↓
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
