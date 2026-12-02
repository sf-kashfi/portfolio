"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import Image from "next/image";
import { useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { useTheme } from "next-themes";
import type { Project, ProjectPreviewImage } from "@/lib/portfolio-data";

type Screenshot = ProjectPreviewImage & { width: number; height: number };
const emptySubscribe = () => () => {};

function getScreenshots(project: Project, light: boolean): Screenshot[] {
  const images = project.images ?? [];
  const preferred = light && project.lightPreviewImages?.length
    ? project.lightPreviewImages
    : (project.previewImageSources ?? []).flatMap((src) => {
      const image = images.find((item) => item.src === src);
      return image ? [image] : [];
    });
  const sources = new Set<string>();

  return [...preferred, ...images].flatMap((image) => {
    if (sources.has(image.src)) return [];
    sources.add(image.src);
    const original = images.find((item) => item.src === image.src);
    return [{ ...image, width: original?.width ?? 1024, height: original?.height ?? 512 }];
  });
}

export function FeaturedProjectShowcase({ project }: { project: Project }) {
  const { resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const images = getScreenshots(project, mounted && resolvedTheme === "light");

  // Reset selection
  return <ScreenshotCarousel key={images.map((image) => image.src).join("|")} images={images} title={project.title} />;
}

function ScreenshotCarousel({ images, title }: { images: Screenshot[]; title: string }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const slidesRef = useRef<(HTMLButtonElement | null)[]>([]);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const selectionRef = useRef(0);
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const instructionsId = useId();
  const viewportId = useId();
  const count = images.length;
  const image = images[active];

  function onScroll() {
    const viewport = viewportRef.current;
    const first = slidesRef.current[0];
    const second = slidesRef.current[1];
    if (!viewport || !first || !second) return;
    viewport.dataset.scrolled = "true";
    const center = viewport.scrollLeft + viewport.clientWidth / 2;
    const next = Math.max(0, Math.min(count - 1, Math.round(
      (center - first.offsetLeft - first.offsetWidth / 2) / (second.offsetLeft - first.offsetLeft),
    )));
    if (selectionRef.current !== next) {
      selectionRef.current = next;
      setActive(next);
    }
  }

  function goTo(index: number) {
    const next = Math.max(0, Math.min(index, count - 1));
    if (expanded) {
      selectionRef.current = next;
      setActive(next);
      return;
    }
    const viewport = viewportRef.current;
    const slide = slidesRef.current[next];
    if (!viewport || !slide) return;
    viewport.scrollTo({
      left: slide.offsetLeft - (viewport.clientWidth - slide.clientWidth) / 2,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  function onKeyDown(event: KeyboardEvent) {
    const destination = {
      ArrowLeft: active - 1,
      ArrowRight: active + 1,
      Home: 0,
      End: count - 1,
    }[event.key];
    if (destination === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    goTo(destination);
    if (!expanded && event.target instanceof Element && event.target.closest(".featured-showcase-slide")) {
      slidesRef.current[Math.max(0, Math.min(destination, count - 1))]?.focus({ preventScroll: true });
    }
  }

  if (!image) return null;

  return (
    <Dialog.Root open={expanded} onOpenChange={setExpanded}>
      <div className="featured-showcase" role="region" aria-roledescription={count > 1 ? "carousel" : undefined} aria-label={`${title} screenshots`} onKeyDown={onKeyDown}>
        <p id={instructionsId} className="sr-only">Use the left and right arrow keys, Home, or End to browse screenshots. Activate a screenshot to expand it.</p>
        <div
          id={viewportId}
          ref={viewportRef}
          className="featured-showcase-viewport"
          data-single={count === 1 || undefined}
          data-portrait={images.every((item) => item.width < item.height) || undefined}
          tabIndex={0}
          aria-describedby={instructionsId}
          onScroll={onScroll}
          onPointerDown={() => {
            if (viewportRef.current) delete viewportRef.current.dataset.scrolled;
          }}
        >
          {images.map((item, index) => (
            <button
              key={item.src}
              ref={(node) => { slidesRef.current[index] = node; }}
              type="button"
              className="featured-showcase-slide"
              data-index={index}
              data-active={index === active}
              tabIndex={index === active ? 0 : -1}
              aria-label={`${index === active ? "Expand" : "View"} ${item.label} screenshot, ${index + 1} of ${count}`}
              aria-haspopup="dialog"
              onClick={(event) => {
                if (event.detail !== 0 && viewportRef.current?.dataset.scrolled) return;
                if (index !== active) { goTo(index); return; }
                openerRef.current = event.currentTarget;
                setExpanded(true);
              }}
            >
              <Image
                src={item.src}
                alt={item.alt}
                width={item.width}
                height={item.height}
                sizes={item.width < item.height ? "150px" : "(max-width: 639px) 85vw, (max-width: 1280px) 40vw, 520px"}
                loading="lazy"
                draggable={false}
                className="featured-showcase-image"
              />
              <span className="featured-showcase-expand" aria-hidden="true"><Expand size={14} /></span>
            </button>
          ))}
        </div>
        <div className="featured-showcase-toolbar">
          <span className="featured-showcase-label">{image.label}</span>
          {count > 1 && (
            <div className="featured-showcase-navigation">
              <span className="featured-showcase-position" aria-hidden="true">{String(active + 1).padStart(2, "0")} <span>/ {String(count).padStart(2, "0")}</span></span>
              <button type="button" className="featured-showcase-arrow" aria-label={`Previous ${title} screenshot`} aria-controls={viewportId} disabled={active === 0} onClick={() => goTo(active - 1)}><ChevronLeft size={16} aria-hidden="true" /></button>
              <button type="button" className="featured-showcase-arrow" aria-label={`Next ${title} screenshot`} aria-controls={viewportId} disabled={active === count - 1} onClick={() => goTo(active + 1)}><ChevronRight size={16} aria-hidden="true" /></button>
            </div>
          )}
          <span className="sr-only" role="status" aria-atomic="true">{image.label}, screenshot {active + 1} of {count}</span>
        </div>
      </div>
      <Dialog.Portal>
        <Dialog.Overlay className="gallery-lightbox-overlay" />
        <Dialog.Content
          className="gallery-lightbox featured-showcase-lightbox"
          onKeyDown={onKeyDown}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const viewport = viewportRef.current;
            const slide = slidesRef.current[active];
            if (viewport && slide) viewport.scrollTo({ left: slide.offsetLeft - (viewport.clientWidth - slide.clientWidth) / 2, behavior: "instant" });
            (slide ?? openerRef.current)?.focus({ preventScroll: true });
          }}
        >
          <div className="gallery-lightbox-top">
            <div className="min-w-0">
              <Dialog.Title>{image.label}</Dialog.Title>
              <Dialog.Description>{title} — product screenshots</Dialog.Description>
            </div>
            <span aria-live="polite" aria-atomic="true">{active + 1} / {count}</span>
            <Dialog.Close className="gallery-lightbox-close min-h-11 min-w-11" aria-label="Close expanded screenshot"><X size={20} /></Dialog.Close>
          </div>
          <div className="gallery-lightbox-image">
            <Image key={image.src} src={image.src} alt={image.alt} fill sizes="(max-width: 1100px) 96vw, 1400px" className="featured-showcase-full-image" />
          </div>
          {count > 1 && (
            <div className="gallery-lightbox-controls flex justify-between gap-3">
              <button type="button" className="button button-secondary min-h-11" disabled={active === 0} onClick={() => goTo(active - 1)} aria-label="View previous screenshot"><ChevronLeft size={16} aria-hidden="true" />Previous</button>
              <button type="button" className="button button-secondary min-h-11" disabled={active === count - 1} onClick={() => goTo(active + 1)} aria-label="View next screenshot">Next<ChevronRight size={16} aria-hidden="true" /></button>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
