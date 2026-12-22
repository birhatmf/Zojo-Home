"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Pause, Play } from "lucide-react";

export type HeroSlideData = {
  id: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  imageUrl: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
};

const AUTOPLAY_MS = 7000;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(callback: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

/**
 * Yazı hiçbir zaman fotoğrafın üstüne binmez: yönetici hangi görseli yüklerse
 * yüklesin başlık okunur kalır. Alt başlık (genelde fiyat), panel ile fotoğrafı
 * birbirine kilitleyen "ek" parçasının içindedir.
 */
export function HeroSlider({ slides }: { slides: HeroSlideData[] }) {
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const touchStart = useRef<number | null>(null);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );

  const count = slides.length;
  const slide = slides[index];
  const playing = count > 1 && !hovered && !userPaused && !reducedMotion;

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") setIndex((i) => (i + 1) % count);
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [playing, index, count]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Öne çıkanlar"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      className="grid bg-primary text-primary-foreground lg:h-[min(calc(100svh-4.5rem),50rem)] lg:grid-cols-[minmax(0,1fr)_minmax(26rem,32vw)]"
    >
      <div
        className="relative aspect-[4/5] max-h-[62svh] w-full overflow-hidden lg:aspect-auto lg:h-full lg:max-h-none"
        onTouchStart={(event) => {
          touchStart.current = event.touches[0].clientX;
        }}
        onTouchEnd={(event) => {
          if (touchStart.current === null) return;
          const delta = event.changedTouches[0].clientX - touchStart.current;
          touchStart.current = null;
          if (Math.abs(delta) > 48) setIndex((i) => (i + (delta < 0 ? 1 : -1) + count) % count);
        }}
      >
        {slides.map((item, i) => (
          <div
            key={`${item.id}-${i === index}`}
            aria-hidden={i !== index}
            className={`absolute inset-0 ${i === index ? "hero-open z-10" : "z-0"} ${
              i === index || i === (index - 1 + count) % count ? "" : "invisible"
            }`}
          >
            <Image
              src={item.imageUrl}
              alt={i === index ? item.title : ""}
              fill
              priority={i === 0}
              sizes="(min-width: 1024px) 68vw, 100vw"
              className="object-cover"
            />
          </div>
        ))}
      </div>

      <div className="relative z-20 flex flex-col px-4 pt-20 pb-6 sm:px-10 lg:justify-between lg:pt-14 lg:pr-10 lg:pb-8 lg:pl-14">
        {slide.subtitle && (
          <p
            key={`ek-${index}`}
            className="absolute -top-8 left-4 flex h-16 rounded-2xl items-center bg-accent px-6 font-heading text-3xl font-semibold text-accent-foreground tabular-nums sm:left-10 lg:top-14 lg:-left-24 lg:h-20 lg:min-w-52 lg:px-8 lg:text-4xl"
          >
            {slide.subtitle}
          </p>
        )}

        <div key={index} aria-live={playing ? "off" : "polite"} className="hero-rise lg:mt-28">
          <h1 className="font-heading text-5xl leading-[0.95] font-medium sm:text-6xl xl:text-7xl">
            {slide.title}
          </h1>
          {slide.description && (
            <p className="mt-5 line-clamp-5 max-w-md leading-relaxed whitespace-pre-line text-primary-foreground/80 lg:line-clamp-6">
              {slide.description.replace(/\s*\n\s*/g, "\n")}
            </p>
          )}
          {slide.ctaLabel && slide.ctaUrl && (
            <Link
              href={slide.ctaUrl}
              className="mt-7 inline-flex rounded-xl min-h-13 items-center gap-3 bg-primary-foreground px-6 py-3 font-semibold text-primary transition-colors hover:bg-petal"
            >
              {slide.ctaLabel}
              <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
            </Link>
          )}
        </div>

        {count > 1 && (
          <div className="mt-10 flex items-end gap-2 lg:mt-8 lg:pr-12">
            <ul className="flex flex-1 gap-2">
              {slides.map((item, i) => (
                <li key={item.id} className="w-full max-w-28">
                  <button
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-label={`${item.title} slaytını göster`}
                    aria-current={i === index}
                    className="group block w-full text-left"
                  >
                    <span
                      className={`relative block aspect-[4/3] overflow-hidden rounded-lg transition-opacity ${
                        i === index ? "" : "opacity-50 group-hover:opacity-100"
                      }`}
                    >
                      <Image src={item.imageUrl} alt="" fill sizes="7rem" className="object-cover" />
                    </span>
                    <span
                      className={`mt-2 block h-1 rounded-full ${i === index ? "bg-petal" : "bg-primary-foreground/25"}`}
                    />
                  </button>
                </li>
              ))}
            </ul>
            {!reducedMotion && (
              <button
                type="button"
                onClick={() => setUserPaused((value) => !value)}
                aria-label={userPaused ? "Otomatik oynatmayı başlat" : "Otomatik oynatmayı duraklat"}
                className="flex size-11 shrink-0 items-center justify-center text-primary-foreground/80 hover:text-petal"
              >
                {userPaused ? (
                  <Play aria-hidden="true" className="size-4" />
                ) : (
                  <Pause aria-hidden="true" className="size-4" />
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
