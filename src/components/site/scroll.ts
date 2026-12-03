"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

// Site-wide smooth wheel scrolling (touch stays native). Driven by GSAP's ticker so ScrollTrigger
// scrubs move in step with it. Off with reduced motion.
let lenis: Lenis | null = null;
export function SmoothScroll() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const l = (lenis = new Lenis({ lerp: 0.1 }));
    l.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => l.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      l.destroy();
      lenis = null;
    };
  }, []);
  return null;
}

/** Scroll the page to a y position: smooth (through Lenis when it runs), instant with reduced motion. */
export function scrollToY(top: number) {
  if (lenis) lenis.scrollTo(top);
  else window.scrollTo({ top, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

/**
 * Jump to a section: smooth, instant with reduced motion.
 * Returns false when the section isn't on this page (e.g. from /privacy), so links can navigate instead.
 */
export function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return false;
  // Services is held (sticky) under the hero gate, so its real resting place is the end of the hold
  scrollToY(id === "services" && gateHold() ? gateHold() : el.getBoundingClientRect().top + scrollY);
  return true;
}

/** Scroll distance the hero gate takes to open (0 with reduced motion, where there is no gate). */
export function gateHold() {
  return document.querySelector<HTMLElement>("[data-gate-hold]")?.offsetHeight ?? 0;
}

// Menus and video modals stop the page scrolling behind them. Counted, so overlapping locks nest.
let locks = 0;
export function lockScroll() {
  if (locks++ === 0) {
    document.documentElement.style.overflow = "hidden";
    lenis?.stop();
  }
}
export function unlockScroll() {
  if (locks === 0) return;
  if (--locks === 0) {
    document.documentElement.style.overflow = "";
    lenis?.start();
  }
}
