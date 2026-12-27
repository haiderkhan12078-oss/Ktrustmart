import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";

export default function Trending({ items, card, shop, label, title }) {
  const row = useRef(null);
  const [paused, setPaused] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [visible, setVisible] = useState(false);
  const [active, setActive] = useState(false);
  function move(dir) {
    const el = row.current;
    if (!el || !el.firstElementChild) return;
    const end = el.scrollWidth - el.clientWidth;
    const width =
      el.firstElementChild.offsetWidth +
      parseFloat(getComputedStyle(el).columnGap);
    const left =
      dir > 0 && el.scrollLeft >= end - 3
        ? 0
        : dir < 0 && el.scrollLeft <= 3
          ? end
          : el.scrollLeft + dir * width;
    el.scrollTo({
      left,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    );
    observer.observe(row.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!visible || paused || active) return;
    const id = setInterval(() => {
      if (!document.hidden) move(1);
    }, 4200);
    return () => clearInterval(id);
  }, [visible, paused, active]);
  return (
    <section className="section trending" aria-label={title}>
      <div className="section-label">{label}</div>
      <h2 className="section-title">
        <span />
        {title}
        <span />
      </h2>
      <div
        className="trend-row"
        ref={row}
        onPointerEnter={() => setActive(true)}
        onPointerLeave={() => setActive(false)}
        onFocus={() => setActive(true)}
        onBlur={() => setActive(false)}
        onTouchStart={() => setPaused(true)}
      >
        {items.map(card)}
      </div>
      <div className="trend-controls">
        <button aria-label="Previous products" onClick={() => move(-1)}>
          <ChevronLeft />
        </button>
        <button
          aria-label={paused ? "Play trending" : "Pause trending"}
          onClick={() => setPaused((v) => !v)}
        >
          {paused ? <Play size={17} /> : <Pause size={17} />}
        </button>
        <button aria-label="Next products" onClick={() => move(1)}>
          <ChevronRight />
        </button>
        <button className="view-all" onClick={shop}>
          EXPLORE ALL
        </button>
      </div>
    </section>
  );
}
