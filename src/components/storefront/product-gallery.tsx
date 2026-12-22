"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

type GalleryImage = {
  id: string;
  url: string;
  altText: string | null;
};

export function ProductGallery({
  images,
  productName,
}: {
  images: GalleryImage[];
  productName: string;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const active = images[activeIndex];

  if (!active) {
    return (
      <div className="flex aspect-[4/3] items-center justify-center bg-muted">
        <span
          aria-hidden="true"
          className="font-heading text-7xl text-muted-foreground/30 select-none"
        >
          {productName.charAt(0).toUpperCase()}
        </span>
      </div>
    );
  }

  const lightboxImage = images[lightboxIndex];

  function openLightbox(index: number) {
    setLightboxIndex(index);
    dialogRef.current?.showModal();
  }

  function scrollToImage(index: number) {
    const track = trackRef.current;
    track?.scrollTo({ left: index * track.clientWidth });
  }

  function step(delta: number) {
    setLightboxIndex((current) => (current + delta + images.length) % images.length);
  }

  return (
    <div>
      <div
        ref={trackRef}
        onScroll={(event) => {
          const track = event.currentTarget;
          setActiveIndex(Math.round(track.scrollLeft / track.clientWidth));
        }}
        className="no-scrollbar -mx-4 flex snap-x sm:rounded-3xl snap-mandatory overflow-x-auto sm:mx-0"
      >
        {images.map((image, index) => (
          <button
            key={image.id}
            type="button"
            onClick={() => openLightbox(index)}
            aria-label={`Görsel ${index + 1}, büyüt`}
            className="relative aspect-[4/5] w-full shrink-0 cursor-zoom-in snap-start overflow-hidden bg-muted focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring sm:aspect-[5/4] lg:aspect-[1/1]"
          >
            <Image
              src={image.url}
              alt={image.altText || productName}
              fill
              sizes="(min-width: 1024px) 55vw, 100vw"
              className="object-cover"
              priority={index === 0}
            />
          </button>
        ))}
      </div>

      {images.length > 1 && (
        <div className="mt-2 grid grid-cols-6 gap-2 sm:grid-cols-7">
          {images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              onClick={() => scrollToImage(index)}
              aria-label={`${productName} görsel ${index + 1}`}
              aria-current={index === activeIndex}
              className={`relative aspect-square overflow-hidden rounded-xl border-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                index === activeIndex
                  ? "border-accent"
                  : "border-transparent hover:border-border"
              }`}
            >
              <Image
                src={image.url}
                alt=""
                fill
                sizes="10vw"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}

      <dialog
        ref={dialogRef}
        aria-label={`${productName} görseli`}
        onClose={() => scrollToImage(lightboxIndex)}
        onKeyDown={(event) => {
          if (images.length < 2) return;
          if (event.key === "ArrowLeft") step(-1);
          if (event.key === "ArrowRight") step(1);
        }}
        onClick={(event) => {
          // Yalnızca arka plana (dialog'un kendisine) tıklanınca kapat.
          if (event.target === dialogRef.current) dialogRef.current?.close();
        }}
        className="m-auto max-h-none max-w-none overscroll-contain bg-transparent p-0 backdrop:bg-black/85"
      >
        {lightboxImage && (
          <div className="relative">
            <Image
              src={lightboxImage.url}
              alt={lightboxImage.altText || productName}
              width={1600}
              height={1200}
              sizes="92vw"
              className="max-h-[85svh] w-auto max-w-[92vw] rounded-2xl object-contain"
            />

            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Kapat"
              className="absolute top-0 right-0 flex size-11 items-center justify-center rounded-full bg-background text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <X aria-hidden="true" className="size-5" />
            </button>

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => step(-1)}
                  aria-label="Önceki görsel"
                  className="absolute top-1/2 left-3 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-background text-foreground transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <ChevronLeft aria-hidden="true" className="size-5" />
                </button>
                <button
                  type="button"
                  onClick={() => step(1)}
                  aria-label="Sonraki görsel"
                  className="absolute top-1/2 right-3 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-background text-foreground transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <ChevronRight aria-hidden="true" className="size-5" />
                </button>
              </>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}
