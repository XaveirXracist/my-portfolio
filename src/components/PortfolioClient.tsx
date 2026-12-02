"use client";

import { useState } from "react";
import Cursor from "@/components/cursor/Cursor";
import SmoothScroll from "@/components/SmoothScroll";
import Nav from "@/components/Nav";
import Loader from "@/components/sections/Loader";
import Hero from "@/components/sections/Hero";
import About from "@/components/sections/About";
import Work from "@/components/sections/Work";
import Journey from "@/components/sections/Journey";
import Contact from "@/components/sections/Contact";
import Finale from "@/components/sections/Finale";

export default function PortfolioClient() {
  const [revealed, setRevealed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  return (
    <>
      {/* Continuous ambient purple/lavender world + subtle film grain */}
      <div className="ambient" aria-hidden />
      <div className="grain" aria-hidden />

      {/* Global custom cursor & smooth scrolling */}
      <Cursor />
      <SmoothScroll locked={!loaded} />

      {/* Slide 1 — Interactive Loader / Intro */}
      <Loader onReveal={() => setRevealed(true)} onDone={() => setLoaded(true)} />

      {/* Sticky Figma-faithful top bar */}
      <Nav visible={revealed} />

      <main className="relative z-10 w-full">
        {/* Slide 2 — Hero + Interactive 3D Character */}
        <Hero revealed={revealed} />

        {/* Slide 3 — About Me + Playful Character Moods & Doodles */}
        <About />

        {/* Slide 4 — My Work Interactive Project Carousel */}
        <Work />

        {/* Slide 5 — My Creative Journey / Scroll-Drawn Timeline */}
        <Journey />

        {/* Slide 6 — Contact */}
        <Contact />

        {/* Slide 7 — THE GRAND FINALE: DECEMBER × 2027 */}
        <Finale />
      </main>
    </>
  );
}
