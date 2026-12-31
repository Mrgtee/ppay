"use client";

import { useEffect, type ReactNode, useRef } from "react";

export function LandingMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!element || !("IntersectionObserver" in window)) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return;
    const items = Array.from(
      element.querySelectorAll<HTMLElement>("[data-reveal]"),
    );
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.13, rootMargin: "0px 0px -24px 0px" },
    );
    for (const item of items) {
      if (item.getBoundingClientRect().top >= window.innerHeight) {
        item.classList.add("will-reveal");
        observer.observe(item);
      } else {
        item.classList.add("is-visible");
      }
    }
    return () => observer.disconnect();
  }, []);
  return (
    <div className="landing" ref={root}>
      {children}
    </div>
  );
}
