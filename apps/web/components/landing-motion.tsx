"use client";

import { useEffect, type ReactNode, useRef } from "react";

export function LandingMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = root.current;
    if (!element || !("IntersectionObserver" in window)) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;

    const items = Array.from(
      element.querySelectorAll<HTMLElement>("[data-reveal]"),
    );
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) reveal(entry.target as HTMLElement);
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -10px 0px" },
    );

    function reveal(item: HTMLElement) {
      item.classList.add("is-visible");
      observer.unobserve(item);
    }

    // Animate blocks when they enter the viewport. The hero also animates on
    // first paint, without JavaScript being required to make its text readable.
    for (const item of items) {
      if (item.dataset.reveal === "hero") continue;
      if (item.getBoundingClientRect().top > window.innerHeight * 0.88) {
        item.classList.add("will-reveal");
        observer.observe(item);
      } else {
        reveal(item);
      }
    }

    function showFocused(event: FocusEvent) {
      const target = event.target;
      if (target instanceof HTMLElement) {
        const parent = target.closest<HTMLElement>("[data-reveal]");
        if (parent) reveal(parent);
      }
    }
    function reduce() {
      if (motion.matches) items.forEach(reveal);
    }
    element.addEventListener("focusin", showFocused);
    motion.addEventListener("change", reduce);
    return () => {
      observer.disconnect();
      element.removeEventListener("focusin", showFocused);
      motion.removeEventListener("change", reduce);
    };
  }, []);

  return (
    <div className="landing" ref={root}>
      {children}
    </div>
  );
}
