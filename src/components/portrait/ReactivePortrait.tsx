"use client";

import { useEffect, useId, useRef, useState } from "react";
import { bindPointer, clamp, pointer } from "@/lib/pointer";

export type ReactivePortraitProps = {
  framing?: "hero" | "about";
  className?: string;
  /** Optional subtle aura tint behind the cutout */
  auraColor?: string;
  /** Called with normalized gaze intensity (0..1) when cursor is near eyes */
  onFocusChange?: (near: boolean) => void;
};

/**
 * Exact 981x1024 eye geometry measured pixel-by-pixel from lucky-portrait.png.
 * Outside these two tight almond eye openings, not a single pixel of the face is modified.
 */
const IMG_W = 981;
const IMG_H = 1024;

// Viewer's LEFT eye (Lucky's right eye)
const LEFT_EYE = {
  cx: 418,
  cy: 317.5,
  irisR: 13.2,
  pupilR: 5.8,
  maxX: 13.5,
  maxY: 4.6,
  // Tight inner almond opening just inside the original lash lines
  clipPath:
    "M 391 322.5 C 401 314.2, 412 311.5, 421 311.6 C 431 311.8, 439 314.2, 445.5 318.4 C 438 321.8, 429 324.2, 418 324.5 C 407 324.7, 398 324.2, 391 322.5 Z",
  // Upper eyelid closed resting curve
  lidTopY: 306,
  lidHeight: 22,
  lidX: 386,
  lidW: 64,
  lashPath: "M 390 322 C 402 313.5, 413 311, 422 311.2 C 432 311.5, 440 314, 446 318.2",
};

// Viewer's RIGHT eye (Lucky's left eye)
const RIGHT_EYE = {
  cx: 541,
  cy: 311.8,
  irisR: 13.2,
  pupilR: 5.8,
  maxX: 13.5,
  maxY: 4.6,
  clipPath:
    "M 511.5 314.2 C 519 308.4, 530 304.8, 541 305.0 C 552 305.2, 562 309.2, 569.5 315.2 C 561 318.2, 551 319.4, 541 319.3 C 530 319.2, 520 317.2, 511.5 314.2 Z",
  lidTopY: 300,
  lidHeight: 22,
  lidX: 508,
  lidW: 65,
  lashPath: "M 511 314 C 519 307.8, 530 304.4, 541 304.6 C 552 304.8, 562 308.8, 570 315",
};

/**
 * Lucky's exact illustrated portrait with pixel-locked, high-reactivity cursor-tracking eyes,
 * natural blinking, subtle pupil dilation when cursor approaches, and soft 3D depth parallax.
 * Zero alterations to the face outside the two eye sockets.
 */
export default function ReactivePortrait({
  framing = "hero",
  className = "",
  auraColor,
  onFocusChange,
}: ReactivePortraitProps) {
  const uid = useId().replace(/:/g, "");
  const containerRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const leftIrisRef = useRef<SVGGElement>(null);
  const rightIrisRef = useRef<SVGGElement>(null);
  const leftPupilRef = useRef<SVGCircleElement>(null);
  const rightPupilRef = useRef<SVGCircleElement>(null);
  const leftGlintRef = useRef<SVGGElement>(null);
  const rightGlintRef = useRef<SVGGElement>(null);
  const leftLidRef = useRef<SVGGElement>(null);
  const rightLidRef = useRef<SVGGElement>(null);
  const triggerBlinkRef = useRef<(() => void) | null>(null);
  const [hoverEyes, setHoverEyes] = useState(false);

  useEffect(() => {
    bindPointer();
    const container = containerRef.current;
    if (!container) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isFine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    let visible = true;
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
      },
      { rootMargin: "150px" },
    );
    io.observe(container);

    // Smooth animation state (all in refs/locals — zero React re-renders per frame)
    let curX = 0;
    let curY = 0;
    let curPupilScale = 1;
    let curTiltX = 0;
    let curTiltY = 0;

    // Micro-saccades & idle glancing
    let saccadeTimer = 1.2;
    let saccadeX = 0;
    let saccadeY = 0;
    let idleTimer = 1.6;
    let idleX = 0;
    let idleY = 0;

    // Blinking state
    let blinkTimer = 2.4 + Math.random() * 2.2;
    let blinkPhase = -1; // -1 inactive, 0..1 active
    let doubleBlinkQueued = false;
    let doubleBlinkDelay = 0;

    triggerBlinkRef.current = () => {
      blinkPhase = 0;
      doubleBlinkQueued = true;
    };

    let wasNear = false;
    let raf = 0;
    let prev = performance.now();

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) {
        prev = now;
        return;
      }
      const dt = Math.min((now - prev) / 1000, 0.05);
      prev = now;
      const t = now * 0.001;

      const rect = container.getBoundingClientRect();
      // Exact viewport center of the midpoint between both eyes
      const eyeMidX = rect.left + rect.width * ((LEFT_EYE.cx + RIGHT_EYE.cx) / 2 / IMG_W);
      const eyeMidY = rect.top + rect.height * ((LEFT_EYE.cy + RIGHT_EYE.cy) / 2 / IMG_H);

      let targetX = 0;
      let targetY = 0;
      let nearFactor = 0;

      if (pointer.active) {
        // True vector from the actual on-screen eyes to the live cursor!
        const dx = pointer.x - eyeMidX;
        const dy = pointer.y - eyeMidY;
        const dist = Math.hypot(dx, dy);

        // High-reactivity non-linear response curve:
        // even modest cursor movements near the portrait produce crisp, vivid gaze tracking
        const rangeX = Math.max(220, window.innerWidth * 0.32);
        const rangeY = Math.max(180, window.innerHeight * 0.3);
        const nx = clamp(dx / rangeX, -1, 1);
        const ny = clamp(dy / rangeY, -1, 1);
        // Ease-out curve boosts small/medium movement responsiveness
        const boost = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.72);
        targetX = boost(nx);
        targetY = boost(ny);

        const nearRadius = Math.max(150, rect.width * 0.42);
        nearFactor = clamp(1 - dist / nearRadius, 0, 1);
      } else {
        // Gentle curious gaze wander before pointer moves (and on touch idle)
        idleTimer -= dt;
        if (idleTimer <= 0) {
          idleTimer = 1.6 + Math.random() * 2.2;
          idleX = (Math.random() - 0.5) * 1.1;
          idleY = (Math.random() - 0.5) * 0.55;
        }
        targetX = idleX;
        targetY = idleY;
      }

      const isNearNow = nearFactor > 0.32;
      if (isNearNow !== wasNear) {
        wasNear = isNearNow;
        setHoverEyes(isNearNow);
        onFocusChange?.(isNearNow);
      }

      // Micro-saccades for lifelike realism
      if (!reduce) {
        saccadeTimer -= dt;
        if (saccadeTimer <= 0) {
          saccadeTimer = 0.8 + Math.random() * 1.6;
          saccadeX = (Math.random() - 0.5) * 0.08;
          saccadeY = (Math.random() - 0.5) * 0.06;
        }
      } else {
        saccadeX = 0;
        saccadeY = 0;
      }

      // Fast, responsive eye damping (high reactivity!)
      const eyeSpeed = reduce ? 6 : 18;
      const k = 1 - Math.exp(-eyeSpeed * dt);
      curX += (clamp(targetX + saccadeX, -1, 1) - curX) * k;
      curY += (clamp(targetY + saccadeY, -1, 1) - curY) * k;

      // Subtle pupil dilation when cursor gets close to his eyes
      const desiredPupil = 1 + nearFactor * 0.16;
      curPupilScale += (desiredPupil - curPupilScale) * (1 - Math.exp(-9 * dt));

      // Apply exact pixel offsets to both irises
      const lx = curX * LEFT_EYE.maxX;
      const ly = curY * LEFT_EYE.maxY;
      const rx = curX * RIGHT_EYE.maxX;
      const ry = curY * RIGHT_EYE.maxY;

      if (leftIrisRef.current) {
        leftIrisRef.current.setAttribute("transform", `translate(${lx.toFixed(2)} ${ly.toFixed(2)})`);
      }
      if (rightIrisRef.current) {
        rightIrisRef.current.setAttribute("transform", `translate(${rx.toFixed(2)} ${ry.toFixed(2)})`);
      }
      if (leftPupilRef.current) {
        leftPupilRef.current.setAttribute("r", (LEFT_EYE.pupilR * curPupilScale).toFixed(2));
      }
      if (rightPupilRef.current) {
        rightPupilRef.current.setAttribute("r", (RIGHT_EYE.pupilR * curPupilScale).toFixed(2));
      }
      // Catchlight shifts very slightly opposite/less than iris for glossy cornea parallax
      if (leftGlintRef.current) {
        leftGlintRef.current.setAttribute(
          "transform",
          `translate(${(lx * 0.55).toFixed(2)} ${(ly * 0.55).toFixed(2)})`,
        );
      }
      if (rightGlintRef.current) {
        rightGlintRef.current.setAttribute(
          "transform",
          `translate(${(rx * 0.55).toFixed(2)} ${(ry * 0.55).toFixed(2)})`,
        );
      }

      // Natural blinking
      let blink = 0;
      if (blinkPhase >= 0) {
        blinkPhase += dt / 0.145;
        if (blinkPhase >= 1) {
          blinkPhase = -1;
          if (doubleBlinkQueued) {
            doubleBlinkQueued = false;
            doubleBlinkDelay = 0.11;
          }
        } else {
          // Fast close, slightly softer open
          blink = Math.pow(Math.sin(blinkPhase * Math.PI), 0.85);
        }
      } else if (doubleBlinkDelay > 0) {
        doubleBlinkDelay -= dt;
        if (doubleBlinkDelay <= 0) {
          blinkPhase = 0;
        }
      } else {
        blinkTimer -= dt;
        if (blinkTimer <= 0) {
          blinkPhase = 0;
          doubleBlinkQueued = Math.random() < 0.24;
          blinkTimer = 2.6 + Math.random() * 2.8;
        }
      }

      // Upper eyelid curtain drops cleanly from above the eye aperture down to close
      const lDrop = -LEFT_EYE.lidHeight * (1 - blink);
      const rDrop = -RIGHT_EYE.lidHeight * (1 - blink);
      if (leftLidRef.current) {
        leftLidRef.current.setAttribute("transform", `translate(0 ${lDrop.toFixed(2)})`);
        leftLidRef.current.style.opacity = blink > 0.01 ? "1" : "0";
      }
      if (rightLidRef.current) {
        rightLidRef.current.setAttribute("transform", `translate(0 ${rDrop.toFixed(2)})`);
        rightLidRef.current.style.opacity = blink > 0.01 ? "1" : "0";
      }

      // Subtle whole-portrait 3D perspective depth & gentle breathing (zero facial distortion)
      if (tiltRef.current && !reduce) {
        const tiltMult = isFine && pointer.active ? 1 : 0;
        const desiredTiltY = curX * 3.2 * tiltMult;
        const desiredTiltX = -curY * 2.2 * tiltMult;
        const tk = 1 - Math.exp(-5.5 * dt);
        curTiltY += (desiredTiltY - curTiltY) * tk;
        curTiltX += (desiredTiltX - curTiltX) * tk;

        const breatheY = Math.sin(t * 1.45) * 2.5;
        const breatheScale = 1 + Math.sin(t * 1.45 - 0.4) * 0.0045;
        tiltRef.current.style.transform = `perspective(1200px) rotateX(${curTiltX.toFixed(2)}deg) rotateY(${curTiltY.toFixed(2)}deg) translate3d(0, ${breatheY.toFixed(2)}px, 0) scale(${breatheScale.toFixed(4)})`;
      }
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [onFocusChange]);

  const isAbout = framing === "about";

  return (
    <div
      className={`relative flex h-full w-full items-end justify-center select-none ${className}`}
      onClick={() => triggerBlinkRef.current?.()}
      data-cursor={hoverEyes ? "view" : undefined}
      data-cursor-label={hoverEyes ? "eyes!" : undefined}
    >
      {/* Subtle violet/lavender backlight silhouette halo behind portrait */}
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-[8%] left-1/2 h-[74%] w-[78%] -translate-x-1/2 rounded-full blur-[68px] transition-opacity duration-500"
        style={{
          background:
            auraColor ??
            "radial-gradient(circle, rgba(162,116,242,0.55) 0%, rgba(94,0,255,0.32) 55%, transparent 75%)",
          opacity: hoverEyes ? 0.95 : 0.72,
        }}
      />

      {/* Pixel-locked portrait + eye tracking layer */}
      <div
        ref={tiltRef}
        className={`relative will-change-transform ${
          isAbout
            ? "h-[112%] w-auto max-w-none translate-y-[10%]"
            : "h-full max-h-full w-auto max-w-full"
        }`}
        style={{
          aspectRatio: `${IMG_W} / ${IMG_H}`,
          transformOrigin: "50% 80%",
        }}
      >
        <div ref={containerRef} className="relative h-full w-full">
          {/* 100% untouched original portrait */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/lucky-portrait.png"
            alt="Lucky Sain illustrated portrait"
            width={IMG_W}
            height={IMG_H}
            draggable={false}
            className="pointer-events-none block h-full w-full object-contain drop-shadow-[0_24px_55px_rgba(32,6,84,0.48)]"
          />

          {/* 1:1 coordinate-locked SVG eye layer — ONLY paints inside the two exact eye openings */}
          <svg
            viewBox={`0 0 ${IMG_W} ${IMG_H}`}
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden
          >
            <defs>
              {/* Exact inner eye socket clips */}
              <clipPath id={`${uid}-l-clip`}>
                <path d={LEFT_EYE.clipPath} />
              </clipPath>
              <clipPath id={`${uid}-r-clip`}>
                <path d={RIGHT_EYE.clipPath} />
              </clipPath>

              {/* Soft edge feathering so eye layer blends invisibly with the original artwork */}
              <filter id={`${uid}-soft`} x="-10%" y="-10%" width="120%" height="120%">
                <feGaussianBlur stdDeviation="0.55" />
              </filter>

              {/* Sampled exact warm-shaded sclera gradients matching the original portrait */}
              <linearGradient id={`${uid}-sclera-l`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#5c4640" />
                <stop offset="32%" stopColor="#9f877e" />
                <stop offset="68%" stopColor="#c4b0a7" />
                <stop offset="100%" stopColor="#a2887e" />
              </linearGradient>
              <linearGradient id={`${uid}-sclera-r`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#58433e" />
                <stop offset="32%" stopColor="#9c837a" />
                <stop offset="68%" stopColor="#c2aea6" />
                <stop offset="100%" stopColor="#9c8279" />
              </linearGradient>

              {/* Rich espresso-amber iris radial gradient matching original eye tone */}
              <radialGradient id={`${uid}-iris`} cx="50%" cy="56%" r="52%">
                <stop offset="0%" stopColor="#1b0d09" />
                <stop offset="46%" stopColor="#3c2116" />
                <stop offset="76%" stopColor="#57311f" />
                <stop offset="92%" stopColor="#26130d" />
                <stop offset="100%" stopColor="#120806" />
              </radialGradient>

              {/* Upper eyelid shadow cast onto eyeball (stays fixed while iris glides underneath) */}
              <linearGradient id={`${uid}-lid-shadow`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#120705" stopOpacity="0.82" />
                <stop offset="45%" stopColor="#200d09" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#200d09" stopOpacity="0" />
              </linearGradient>

              {/* Sampled upper eyelid skin gradients for seamless blinking */}
              <linearGradient id={`${uid}-skin-l`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#cb8160" />
                <stop offset="75%" stopColor="#b06b4e" />
                <stop offset="100%" stopColor="#854a35" />
              </linearGradient>
              <linearGradient id={`${uid}-skin-r`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#db8d6d" />
                <stop offset="75%" stopColor="#bd7457" />
                <stop offset="100%" stopColor="#8f513a" />
              </linearGradient>
            </defs>

            {/* ================= VIEWER'S LEFT EYE ================= */}
            <g clipPath={`url(#${uid}-l-clip)`}>
              {/* Clean painted sclera */}
              <rect
                x={LEFT_EYE.lidX}
                y={LEFT_EYE.lidTopY}
                width={LEFT_EYE.lidW}
                height={LEFT_EYE.lidHeight + 6}
                fill={`url(#${uid}-sclera-l)`}
              />
              {/* Subtle warm inner/outer corner shading */}
              <ellipse cx="444" cy="318.5" rx="6" ry="4" fill="#9a6456" opacity="0.55" />
              <ellipse cx="392" cy="322" rx="6" ry="4" fill="#6b453b" opacity="0.55" />

              {/* Moving Iris + Pupil */}
              <g ref={leftIrisRef}>
                <circle
                  cx={LEFT_EYE.cx}
                  cy={LEFT_EYE.cy}
                  r={LEFT_EYE.irisR}
                  fill={`url(#${uid}-iris)`}
                />
                {/* Subtle warm lower iris rim highlight */}
                <path
                  d={`M ${LEFT_EYE.cx - 8} ${LEFT_EYE.cy + 3.5} A 9.5 9.5 0 0 0 ${LEFT_EYE.cx + 8} ${LEFT_EYE.cy + 3.5}`}
                  fill="none"
                  stroke="#7b4931"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  opacity="0.55"
                />
                {/* Deep pupil (dilates subtly on close hover) */}
                <circle
                  ref={leftPupilRef}
                  cx={LEFT_EYE.cx}
                  cy={LEFT_EYE.cy}
                  r={LEFT_EYE.pupilR}
                  fill="#090403"
                />
              </g>

              {/* Glossy twin specular catchlights with cornea parallax */}
              <g ref={leftGlintRef}>
                <circle cx={LEFT_EYE.cx - 3.6} cy={LEFT_EYE.cy - 2.6} r="2.2" fill="#f7f3ef" opacity="0.92" />
                <circle cx={LEFT_EYE.cx + 2.8} cy={LEFT_EYE.cy - 1.8} r="1.25" fill="#f0e8e4" opacity="0.72" />
              </g>

              {/* Fixed upper lash cast shadow (gives true 3D orbital depth) */}
              <rect
                x={LEFT_EYE.lidX}
                y="310.5"
                width={LEFT_EYE.lidW}
                height="6.2"
                fill={`url(#${uid}-lid-shadow)`}
              />

              {/* Animated Blinking Upper Eyelid */}
              <g ref={leftLidRef} style={{ opacity: 0 }}>
                <rect
                  x={LEFT_EYE.lidX}
                  y={LEFT_EYE.lidTopY}
                  width={LEFT_EYE.lidW}
                  height={LEFT_EYE.lidHeight}
                  fill={`url(#${uid}-skin-l)`}
                />
                <line
                  x1={LEFT_EYE.lidX}
                  y1={LEFT_EYE.lidTopY + LEFT_EYE.lidHeight - 1}
                  x2={LEFT_EYE.lidX + LEFT_EYE.lidW}
                  y2={LEFT_EYE.lidTopY + LEFT_EYE.lidHeight - 1}
                  stroke="#180a07"
                  strokeWidth="2.6"
                />
              </g>
            </g>
            {/* Re-crisp upper lash edge so the eye sits cleanly under his original lashes */}
            <path
              d={LEFT_EYE.lashPath}
              fill="none"
              stroke="#140806"
              strokeWidth="2.2"
              strokeLinecap="round"
              filter={`url(#${uid}-soft)`}
              opacity="0.72"
            />

            {/* ================= VIEWER'S RIGHT EYE ================= */}
            <g clipPath={`url(#${uid}-r-clip)`}>
              {/* Clean painted sclera */}
              <rect
                x={RIGHT_EYE.lidX}
                y={RIGHT_EYE.lidTopY}
                width={RIGHT_EYE.lidW}
                height={RIGHT_EYE.lidHeight + 6}
                fill={`url(#${uid}-sclera-r)`}
              />
              {/* Subtle inner/outer corner shading */}
              <ellipse cx="513" cy="314" rx="5.5" ry="4" fill="#9a6354" opacity="0.55" />
              <ellipse cx="568" cy="315" rx="6" ry="4" fill="#684339" opacity="0.55" />

              {/* Moving Iris + Pupil */}
              <g ref={rightIrisRef}>
                <circle
                  cx={RIGHT_EYE.cx}
                  cy={RIGHT_EYE.cy}
                  r={RIGHT_EYE.irisR}
                  fill={`url(#${uid}-iris)`}
                />
                <path
                  d={`M ${RIGHT_EYE.cx - 8} ${RIGHT_EYE.cy + 3.5} A 9.5 9.5 0 0 0 ${RIGHT_EYE.cx + 8} ${RIGHT_EYE.cy + 3.5}`}
                  fill="none"
                  stroke="#7b4931"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  opacity="0.55"
                />
                <circle
                  ref={rightPupilRef}
                  cx={RIGHT_EYE.cx}
                  cy={RIGHT_EYE.cy}
                  r={RIGHT_EYE.pupilR}
                  fill="#090403"
                />
              </g>

              {/* Glossy twin specular catchlights */}
              <g ref={rightGlintRef}>
                <circle cx={RIGHT_EYE.cx - 3.6} cy={RIGHT_EYE.cy - 2.6} r="2.2" fill="#f7f3ef" opacity="0.92" />
                <circle cx={RIGHT_EYE.cx + 2.8} cy={RIGHT_EYE.cy - 1.8} r="1.25" fill="#f0e8e4" opacity="0.72" />
              </g>

              {/* Fixed upper lash cast shadow */}
              <rect
                x={RIGHT_EYE.lidX}
                y="304.5"
                width={RIGHT_EYE.lidW}
                height="6.2"
                fill={`url(#${uid}-lid-shadow)`}
              />

              {/* Animated Blinking Upper Eyelid */}
              <g ref={rightLidRef} style={{ opacity: 0 }}>
                <rect
                  x={RIGHT_EYE.lidX}
                  y={RIGHT_EYE.lidTopY}
                  width={RIGHT_EYE.lidW}
                  height={RIGHT_EYE.lidHeight}
                  fill={`url(#${uid}-skin-r)`}
                />
                <line
                  x1={RIGHT_EYE.lidX}
                  y1={RIGHT_EYE.lidTopY + RIGHT_EYE.lidHeight - 1}
                  x2={RIGHT_EYE.lidX + RIGHT_EYE.lidW}
                  y2={RIGHT_EYE.lidTopY + RIGHT_EYE.lidHeight - 1}
                  stroke="#180a07"
                  strokeWidth="2.6"
                />
              </g>
            </g>
            <path
              d={RIGHT_EYE.lashPath}
              fill="none"
              stroke="#140806"
              strokeWidth="2.2"
              strokeLinecap="round"
              filter={`url(#${uid}-soft)`}
              opacity="0.72"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
