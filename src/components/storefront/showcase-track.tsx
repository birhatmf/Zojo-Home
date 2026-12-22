"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";

const AUTOPLAY_MS = 4000;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(callback: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

/**
 * Yana kayan şerit: kendiliğinden ilerler; ok, dokunma ve fareyle sürükleme ile
 * gezilir. Ekranda değilken, üzerine gelince veya durdurulunca bekler.
 */
export function ShowcaseTrack({
  heading,
  linkLabel,
  children,
}: {
  heading: string;
  linkLabel: string;
  children: React.ReactNode;
}) {
  const trackRef = useRef<HTMLUListElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [edge, setEdge] = useState({ overflow: true, position: 0, count: 0 });
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
  const playing = visible && edge.overflow && !hovered && !paused && !reducedMotion;

  /** Her ürünün hizalanacağı kaydırma konumu. */
  function stops(track: HTMLUListElement): number[] {
    const items = [...track.children] as HTMLElement[];
    return items.map((item) => item.offsetLeft - items[0].offsetLeft);
  }

  function measure() {
    const track = trackRef.current;
    if (!track) return;
    const max = track.scrollWidth - track.clientWidth;
    const offsets = stops(track);
    const nearest = offsets.findLastIndex((offset) => offset <= track.scrollLeft + 40);
    setEdge({
      overflow: max > 4,
      count: offsets.length,
      position: track.scrollLeft >= max - 4 ? offsets.length - 1 : Math.max(0, nearest),
    });
  }

  function go(direction: 1 | -1) {
    const track = trackRef.current;
    if (!track) return;
    const max = track.scrollWidth - track.clientWidth;
    const offsets = stops(track);
    const left = track.scrollLeft;
    const target =
      direction === 1
        ? left >= max - 4
          ? 0
          : (offsets.find((offset) => offset > left + 4) ?? 0)
        : left <= 4
          ? max
          : (offsets.findLast((offset) => offset < left - 4) ?? 0);
    track.scrollTo({ left: target, behavior: reducedMotion ? "auto" : "smooth" });
  }

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const resize = new ResizeObserver(measure);
    resize.observe(track);
    const view = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      threshold: 0.4,
    });
    view.observe(track);
    return () => {
      resize.disconnect();
      view.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") go(1);
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
    // `go` yalnızca ref ve hareket tercihini okur; tercih `playing` içinde.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  function endDrag() {
    const track = trackRef.current;
    const state = drag.current;
    if (!track || !state) return;
    if (!state.moved) {
      drag.current = null;
      return;
    }
    // Bırakılan yere en yakın ürüne yumuşakça otur, sonra hizalamayı geri aç.
    const nearest = stops(track).reduce((best, offset) =>
      Math.abs(offset - track.scrollLeft) < Math.abs(best - track.scrollLeft) ? offset : best,
    );
    track.scrollTo({ left: nearest, behavior: "smooth" });
    window.setTimeout(() => {
      track.style.scrollSnapType = "";
    }, 500);
    // Tıklama olayı bundan hemen sonra gelir; sürükleme ürünü açmasın.
    window.setTimeout(() => {
      drag.current = null;
    }, 0);
  }

  const button =
    "inline-flex size-12 items-center justify-center rounded-full border border-foreground transition-colors hover:bg-primary hover:text-primary-foreground";

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        setHovered(false);
        endDrag();
      }}
      onFocus={(event) => {
        // Yalnızca klavye odağı bekletir; tıklama sonrası hareket sürsün.
        if (event.target.matches(":focus-visible")) setHovered(true);
      }}
      onBlur={() => setHovered(false)}
    >
      <div className="wrap flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h2 className="font-heading text-4xl leading-none font-medium sm:text-5xl">{heading}</h2>
        <div className="flex flex-1 items-center gap-2 sm:flex-none">
          <Link
            href="/urunler"
            className="mr-auto inline-flex min-h-11 items-center font-medium whitespace-nowrap underline-offset-4 hover:text-accent hover:underline sm:mr-4"
          >
            {linkLabel}
          </Link>
          {edge.overflow && (
            <>
              {!reducedMotion && (
                <button
                  type="button"
                  onClick={() => setPaused((value) => !value)}
                  aria-label={paused ? "Otomatik ilerlemeyi başlat" : "Otomatik ilerlemeyi durdur"}
                  className="inline-flex size-12 items-center justify-center rounded-full transition-colors hover:text-accent"
                >
                  {paused ? (
                    <Play aria-hidden="true" className="size-4" />
                  ) : (
                    <Pause aria-hidden="true" className="size-4" />
                  )}
                </button>
              )}
              <button type="button" onClick={() => go(-1)} aria-label="Önceki ürün" className={button}>
                <ArrowLeft aria-hidden="true" className="size-5" />
              </button>
              <button type="button" onClick={() => go(1)} aria-label="Sonraki ürün" className={button}>
                <ArrowRight aria-hidden="true" className="size-5" />
              </button>
            </>
          )}
        </div>
      </div>

      <ul
        ref={trackRef}
        tabIndex={0}
        aria-label={heading}
        onScroll={measure}
        onTouchStart={() => setPaused(true)}
        onPointerDown={(event) => {
          if (event.pointerType !== "mouse" || event.button !== 0) return;
          drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft, moved: false };
        }}
        onPointerMove={(event) => {
          const state = drag.current;
          if (!state || event.buttons !== 1) return;
          const delta = event.clientX - state.x;
          if (!state.moved && Math.abs(delta) < 6) return;
          state.moved = true;
          event.currentTarget.style.scrollSnapType = "none";
          event.currentTarget.scrollLeft = state.left - delta;
        }}
        onPointerUp={endDrag}
        onClickCapture={(event) => {
          if (drag.current?.moved) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        onDragStart={(event) => event.preventDefault()}
        className="no-scrollbar mt-8 flex cursor-grab snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 select-none active:cursor-grabbing sm:gap-8 lg:mt-10 lg:scroll-px-[max(2.5rem,calc((100%-84rem)/2+2.5rem))] lg:px-[max(2.5rem,calc((100%-84rem)/2+2.5rem))]"
      >
        {children}
      </ul>

      {edge.overflow && (
        <div className="wrap mt-8" aria-hidden="true">
          <div className="h-1 overflow-hidden rounded-full bg-foreground/15">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-500"
              style={{ width: `${((edge.position + 1) / Math.max(1, edge.count)) * 100}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
