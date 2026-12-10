"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { FlowButton } from "./FlowButton";
import { gateHold, scrollToId } from "./scroll";
import { LOADED_EVENT } from "./Loader";
import { FloatingParticles } from "./FloatingParticles";
import { SolarOrb } from "./SolarOrb";

export function Hero() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const html = document.documentElement;
      // play the reveal only if the hero is still hidden; otherwise show the end state
      const intro = !reduce && html.classList.contains("intro");

      const tl = gsap.timeline({ defaults: { ease: "expo.out" }, paused: true });
      tl.fromTo(".hero-bg", { scale: 1.12, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 2.4 }, 0);
      tl.fromTo(".hero-orb", { scale: 0.6, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 2.6 }, 0.05);
      // headline: each line rises out of its own mask, one after another
      tl.from(".hero-line", { yPercent: 110, rotate: 2, duration: 1.2, stagger: 0.11 }, 0.1);
      tl.from(".hero-fade", { y: 24, opacity: 0, duration: 1, stagger: 0.08 }, 0.7);

      const start = () => {
        html.classList.remove("intro");
        tl.restart();
      };
      if (!intro) {
        html.classList.remove("intro");
        tl.progress(1);
      } else if (html.classList.contains("loading")) {
        // wait for the intro loader to lift
        window.addEventListener(LOADED_EVENT, start, { once: true });
      } else {
        start();
      }
      if (reduce) return () => window.removeEventListener(LOADED_EVENT, start);

      // scroll: the orb becomes a portal. The hero copy is swallowed by the ring, then a soft-edged window opens inside the ring onto Services, then the ring grows
      // past the screen edges and you're through.
      // the ring's radius, as SolarOrb draws it (0.72 of half the short side, 0.9 on phones), a little inside the glow
      const ring = () => (innerWidth < 768 ? 0.9 : 0.72) * (Math.min(innerWidth, innerHeight) / 2) * 0.82;
      const services = document.getElementById("services");

      const gate = gsap.timeline({
        defaults: { duration: 1 },
        scrollTrigger: { trigger: root.current, start: "top top", end: () => `+=${gateHold()}`, scrub: 0.6, invalidateOnRefresh: true }, // a little lag on top of Lenis, so it glides
      });
      // black hole: each piece falls toward the ring's centre, accelerating as it goes (x and y on different
      // curves, so it bends in on a spiral), stretched thin, turning, blurring and dimming as it crosses in.
      // Nearest pieces go first: the headline, then the description, then the button.
      const stage = root.current!.querySelector<HTMLElement>(".hero-stage")!;
      // offsets ignore transforms, so the pull stays right mid-scroll
      const pull = (el: HTMLElement) => {
        let x = 0, y = 0;
        for (let n: HTMLElement | null = el; n && n !== stage; n = n.offsetParent as HTMLElement | null) {
          x += n.offsetLeft;
          y += n.offsetTop;
        }
        return { x: stage.clientWidth / 2 - (x + el.offsetWidth / 2), y: stage.clientHeight / 2 - (y + el.offsetHeight / 2) };
      };
      gsap.utils.toArray<HTMLElement>(".sink", root.current).forEach((el, i) => {
        const at = 0.02 + i * 0.05;
        const d = 0.3;
        gate
          .to(el, { x: () => pull(el).x, ease: "power2.in", duration: d }, at)
          .to(el, { y: () => pull(el).y, ease: "power4.in", duration: d }, at)
          .to(el, { rotate: 30, scaleX: 0.08, ease: "power3.in", duration: d }, at)
          .to(el, { scaleY: 1.5, ease: "sine.in", duration: d * 0.7 }, at)
          .to(el, { scaleY: 0.2, ease: "power2.in", duration: d * 0.3 }, at + d * 0.7)
          .to(el, { filter: "blur(8px)", ease: "power3.in", duration: d }, at)
          .to(el, { autoAlpha: 0, ease: "power2.in", duration: d }, at);
      });
      gate
        // the ring tightens as it swallows them, and the dust is drawn in, turning
        .to(".hero-orb-scroll", { scale: 0.9, ease: "sine.inOut", duration: 0.4 }, 0.08)
        .to(".hero-bg-scroll", { scale: 0.6, rotate: 20, ease: "power1.in", duration: 0.62 }, 0)
        // phase 2 (0.62 → 1): through the ring
        .to(".hero-bg-scroll", { scale: 3, rotate: 35, autoAlpha: 0, ease: "power2.in", duration: 0.38 }, 0.62)
        .to(".hero-orb-scroll", { scale: 5, ease: "power2.in", duration: 0.38 }, 0.62)
        .to(".hero-orb-scroll", { autoAlpha: 0, ease: "none", duration: 0.15 }, 0.85);
      if (services)
        // --r is the window's radius; Services' CSS turns it into a mask that fades out over its outer half
        gate
          .fromTo(
            services,
            { "--r": "0px", "--cy": () => `${innerHeight / 2}px`, scale: 0.85, transformOrigin: () => `50% ${innerHeight / 2}px` },
            { "--r": () => `${ring()}px`, ease: "power2.out", duration: 0.2 },
            0.42, // once everything has fallen in
          )
          // the fade starts at half the radius, so it has to grow well past the corners to clear them
          .to(services, { "--r": () => `${ring() * 9}px`, scale: 1, ease: "power2.in", duration: 0.38 }, 0.62);
      // once through, open the window past any size Services can be: it is masked in its own coordinates, so on
      // tall layouts (phones) the lower cards would otherwise sit in the fade
      if (services) gate.set(services, { "--r": "100000px" }, 1);
      gate.set(".hero-stage", { autoAlpha: 0 }, 1);
      return () => window.removeEventListener(LOADED_EVENT, start);
    },
    { scope: root },
  );

  return (
    <section
      id="top"
      ref={root}
      aria-label="Introduction"
      className="relative motion-safe:absolute motion-safe:inset-x-0 motion-safe:top-0 motion-safe:h-[220svh]"
    >
      {/* held on screen while the portal opens (220svh = this screen + the 120svh hold after Services) */}
      <div className="hero-stage relative top-0 flex min-h-[100svh] flex-col overflow-hidden px-[var(--gutter)] pb-8 pt-28 md:pb-10 md:pt-32 motion-safe:sticky motion-safe:h-svh">
        {/* outer layers carry the scroll parallax, inner ones the intro, so the two never fight over opacity */}
        <div className="hero-bg-scroll absolute inset-0 -z-10 will-change-transform [mask-image:linear-gradient(to_bottom,#000_75%,transparent)]" aria-hidden>
          <div className="hero-bg size-full">
            <FloatingParticles particleCount={340} particleSize={1} particleColor="#eeedf7" />
          </div>
        </div>
        {/* above the dust, behind the words */}
        <div className="hero-orb-scroll pointer-events-none absolute inset-0 -z-10 will-change-[transform,opacity]" aria-hidden>
          <div className="hero-orb size-full">
            <SolarOrb />
          </div>
        </div>

        {/* centred: headline, then subtext + actions as one group */}
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <h1 className="hero-head display relative z-20 text-[10.4vw] leading-[1.02] text-paper md:text-[clamp(2.8rem,6vw,7rem)]" data-hero-reveal>
            {[
              ["Websites that", "grab Attention"],
              ["Edits that", "tell Stories"],
            ].map(([a, b]) => (
              <span key={a} className="sink block overflow-hidden pb-[0.06em]">
                {/* phones break after "that" */}
                <span className="hero-line block">
                  {a} <br className="md:hidden" />
                  {b}
                </span>
              </span>
            ))}
          </h1>

          <div className="hero-copy relative z-20 mt-8 flex flex-col items-center md:mt-10" data-hero-reveal>
            <div className="hero-dim sink">
              <p className="hero-fade max-w-[46ch] text-lg leading-relaxed text-paper/85 md:text-xl">
                Fabble designs and builds fast websites, and edits video for brands that want to be noticed. One studio, both crafts.
              </p>
            </div>
            <div className="hero-fade mt-8 flex flex-wrap items-center justify-center gap-3">
              <div className="hero-dim hero-start sink">
                <FlowButton href="#contact" onClick={() => scrollToId("contact")} size="lg">
                  Start a project
                </FlowButton>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
