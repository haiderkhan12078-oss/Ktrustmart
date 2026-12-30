import React, { useState, useEffect, useRef, useLayoutEffect } from "react";
import { Heart, ImageOff, Eye, Pause, Play, X } from "lucide-react";
const catalog = import.meta.glob("./catalog/*", {
  eager: true,
  query: "?url",
  import: "default",
});
export const money = (value) =>
  "Rs. " +
  Number(value || 0).toLocaleString("en-PK", { maximumFractionDigits: 2 });
export const imageFor = (p) =>
  p.image ||
  catalog["./catalog/" + p.photo + (Number(p.photo) >= 80 ? ".jpg" : ".webp")];
export const compactImage = (src) =>
  import.meta.env.PROD && src?.startsWith(import.meta.env.BASE_URL + "assets/") && /\.(jpg|webp)$/.test(src)
    ? src + ".compact.webp"
    : src;
export function Photo({ src, alt, ...props }) {
  const [failed, fail] = useState(null);
  return src && failed !== src ? (
    <img
      src={src}
      alt={alt}
      decoding="async"
      onError={() => fail(src)}
      {...props}
    />
  ) : (
    <span
      className="no-photo"
      role="img"
      aria-label={alt + " — image unavailable"}
    >
      <ImageOff />
    </span>
  );
}

export function usePanel(open, close) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (!open) return;
    const panel = ref.current,
      previous = document.activeElement,
      overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const controls = () =>
      Array.from(
        panel.querySelectorAll(
          "a[href], button:enabled, input:enabled, select, textarea",
        ),
      ).filter((el) => el.getClientRects().length);
    controls()[0]?.focus({ preventScroll: true });
    function key(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
      if (e.key !== "Tab") return;
      const items = controls(),
        first = items[0],
        last = items.at(-1);
      if (
        !items.includes(document.activeElement) ||
        document.activeElement === (e.shiftKey ? first : last)
      ) {
        e.preventDefault();
        (e.shiftKey ? last : first)?.focus();
      }
    }
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = overflow;
      previous?.focus({ preventScroll: true });
    };
  }, [open]);
  return ref;
}

export function ProductCard({ item, onAdd, onSave, saved, onView }) {
  return (
    <article className="product-card">
      <button
        className="heart"
        aria-label={
          (saved ? "Remove from saved: " : "Save product: ") + item.name
        }
        aria-pressed={saved}
        onClick={() => onSave(item)}
      >
        <Heart fill={saved ? "currentColor" : "none"} size={21} />
      </button>
      <button
        className="product-image"
        aria-label={"View " + item.name}
        onClick={() => onView(item)}
      >
        <Photo loading="lazy" src={compactImage(imageFor(item))} alt={item.name} />
        {(item.preview || item.section === "new") && (
          <span className="product-ribbon">
            {item.preview ? "PREVIEW" : "NEW ARRIVAL"}
          </span>
        )}
        <span className="quick-add">
          <Eye size={17} /> Quick view
        </span>
      </button>
      <div className="product-meta">
        <small>{item.category}</small>
        <h3>
          <button onClick={() => onView(item)}>{item.name}</button>
        </h3>
        <div className="price-line">
          <b>{money(item.sale_price || item.price)}</b>
          {item.sale_price && <del>{money(item.price)}</del>}
        </div>
        <button
          className="add-button"
          disabled={!item.stock}
          onClick={() => onAdd(item)}
        >
          {item.stock ? "ADD TO BAG" : "SOLD OUT"}
        </button>
      </div>
    </article>
  );
}
export function Details({ item, onClose, add }) {
  const panel = usePanel(true, onClose);
  return (
    <div
      className="overlay product-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        ref={panel}
        className="details-panel"
        role="dialog"
        aria-modal="true"
        aria-label={item.name}
      >
        <button className="close" onClick={onClose} aria-label="Close product">
          <X />
        </button>
        <Photo src={imageFor(item)} alt={item.name} />
        <div>
          <small>{item.category}</small>
          <h2>{item.name}</h2>
          <div className="price-line">
            <b>{money(item.sale_price || item.price)}</b>
            {item.sale_price && <del>{money(item.price)}</del>}
          </div>
          {item.description &&
            !item.description.startsWith("Sample catalogue") && (
              <p>{item.description}</p>
            )}
          <p>
            {item.preview
              ? "Preview item · Sample price. Available to try in your bag only."
              : item.stock
                ? "In stock · " + item.stock + " available"
                : "Out of stock"}
          </p>
          <button
            className="gold-button"
            disabled={!item.stock}
            onClick={() => {
              add(item);
              onClose();
            }}
          >
            ADD TO BAG
          </button>
        </div>
      </section>
    </div>
  );
}
export function Carousel({ slides, kind, delay, children }) {
  const [current, setCurrent] = useState(0),
    [ready, setReady] = useState([]),
    [paused, setPaused] = useState(false),
    [hover, setHover] = useState(false);
  const [reduce, setReduce] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [visible, setVisible] = useState(false);
  const root = useRef(),
    touch = useRef(null);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const changed = () => setReduce(motion.matches);
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { rootMargin: "150px" },
    );
    observer.observe(root.current);
    motion.addEventListener("change", changed);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", changed);
    };
  }, []);
  const loaded = slides
    .map((s, i) => (ready.includes(s.image) ? i : -1))
    .filter((i) => i >= 0);
  const index = loaded.includes(current) ? current : (loaded[0] ?? 0);
  function step(n) {
    if (loaded.length > 1)
      setCurrent(
        loaded[(loaded.indexOf(index) + n + loaded.length) % loaded.length],
      );
  }
  useEffect(() => {
    if (!visible || paused || reduce || hover || loaded.length < 2) return;
    const timer = setInterval(() => {
      if (!document.hidden) step(1);
    }, delay);
    const resume = () => {
      if (!document.hidden) setHover(false);
    };
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [visible, paused, reduce, hover, index, loaded.join()]);
  const hero = kind === "hero";
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (visible) setStarted(true);
  }, [visible]);
  const photos = (
    <div className={hero ? "hero-photos" : "feature-image"} aria-hidden="true">
      {slides.map(({ image }, i) => (hero || started) && (i === 0 || ready.length > 0) && (
        <picture key={slides[i].id ?? i}>
        <source media="(max-width: 760px)" srcSet={compactImage(image)} />
        <img
          key={slides[i].id ?? i}
          className={
            "slide-photo " + (i === index && loaded.includes(i) ? "shown" : "")
          }
          src={image}
          alt=""
          loading={hero || visible ? "eager" : "lazy"}
          fetchPriority={hero && i === 0 ? "high" : "low"}
          onLoad={async (e) => {
            const img = e.currentTarget;
            try {
              await img.decode();
            } catch {
              if (!img.naturalWidth) return;
            }
            setReady((old) => (old.includes(image) ? old : [...old, image]));
          }}
          onError={() => setReady((old) => old.length ? old : ["failed"])}
        />
        </picture>
      ))}
    </div>
  );
  const dots = (
    <div className={kind + "-pagination"}>
      {slides.map((s, i) => (
        <button
          key={i}
          disabled={!loaded.includes(i)}
          aria-label={"Show " + kind + " slide " + (i + 1)}
          aria-pressed={index === i}
          onClick={() => setCurrent(i)}
        >
          <span />
        </button>
      ))}
      {!reduce && (
        <button
          aria-label={(paused ? "Play " : "Pause ") + kind + " slideshow"}
          onClick={() => setPaused((v) => !v)}
        >
          {paused ? <Play size={17} /> : <Pause size={17} />}
        </button>
      )}
    </div>
  );
  return (
    <div
      ref={root}
      role="region"
      aria-label={hero ? "Home collection" : "Featured collection"}
      className={hero ? "hero-image" : "feature-editor"}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setHover(true);
      }}
      onPointerLeave={() => setHover(false)}
      onTouchStart={(e) => (touch.current = e.touches[0])}
      onTouchEnd={(e) => {
        if (!touch.current) return;
        const dx = e.changedTouches[0].clientX - touch.current.clientX,
          dy = e.changedTouches[0].clientY - touch.current.clientY;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy))
          step(dx < 0 ? 1 : -1);
        touch.current = null;
      }}
    >
      {hero && photos}
      {children(slides[index], dots)}
      {!hero && photos}
    </div>
  );
}
