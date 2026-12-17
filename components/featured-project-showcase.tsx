"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import Image from "next/image";
import { animate, motionValue } from "framer-motion";
import { useEffect, useEffectEvent, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent } from "react";
import { useTheme } from "next-themes";
import type { Project, ProjectPreviewImage } from "@/lib/portfolio-data";
import workDeskLight from "@/public/images/projects/wd/mock-light.webp";
import workDeskDark from "@/public/images/projects/wd/mock-dark.png";
import omidBankLight from "@/public/images/projects/pwa/mock-light.png";
import omidBankDark from "@/public/images/projects/pwa/mock-dark.png";
import atomLight from "@/public/images/projects/attom/mock-light.png";
import atomDark from "@/public/images/projects/attom/mock-dark.png";
import omsLight from "@/public/images/projects/oms/mock-light.webp";
import omsDark from "@/public/images/projects/oms/mock-dark.png";

const mockups = {
  workDesk: { light: workDeskLight, dark: workDeskDark, desktopSize: "min(54vw, 720px)" },
  omidBank: { light: omidBankLight, dark: omidBankDark, desktopSize: "min(35vw, 465px)" },
  atom: { light: atomLight, dark: atomDark, desktopSize: "min(39vw, 510px)" },
  oms: { light: omsLight, dark: omsDark, desktopSize: "min(50vw, 675px)" },
};

type Screenshot = ProjectPreviewImage & { width: number; height: number };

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

const emptySubscribe = () => () => {};

function ProjectCover({ project }: { project: Project }) {
  const { resolvedTheme } = useTheme();
  const [loadedTheme, setLoadedTheme] = useState<"light" | "dark">();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  if (!mounted || !project.cover) return null;

  const mockup = mockups[project.cover.mockup];
  const theme = resolvedTheme === "dark" ? "dark" : "light";
  const variants: ("light" | "dark")[] = loadedTheme && loadedTheme !== theme ? [loadedTheme, theme] : [theme];
  return variants.map((variant) => (
    <Image
      key={variant}
      src={mockup[variant]}
      data-cover-theme={variant}
      onLoad={() => setLoadedTheme(variant)}
      style={{ opacity: loadedTheme && loadedTheme !== variant ? 0 : 1 }}
      alt=""
      draggable={false}
      sizes={`(max-width: 767px) 93vw, ${mockup.desktopSize}`}
    />
  ));
}

export function FeaturedProjectShowcase({ project }: { project: Project }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger className="project-cover" aria-label={`Open ${project.title} screenshot gallery`}>
        <ProjectCover project={project} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="gallery-lightbox-overlay" />
        <Dialog.Content
          className="gallery-lightbox showcase-gallery"
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            if (!(event.target instanceof HTMLElement)) return;
            const slide = event.target.querySelector<HTMLElement>(".featured-showcase-slide[data-active=true]");
            if (slide) {
              event.preventDefault();
              slide.focus({ preventScroll: true });
            }
          }}
        >
          <div className="gallery-lightbox-top">
            <Dialog.Title>{project.title}</Dialog.Title>
            <Dialog.Close className="gallery-lightbox-close" aria-label="Close gallery"><X size={20} /></Dialog.Close>
          </div>
          <ProjectScreenshots project={project} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ProjectScreenshots({ project }: { project: Project }) {
  const { resolvedTheme } = useTheme();
  const images = getScreenshots(project, resolvedTheme === "light");

  // Reset the native scroll
  return <ScreenshotCarousel key={images.map((image) => image.src).join("|")} images={images} title={project.title} />;
}

function ScreenshotCarousel({ images, title }: { images: Screenshot[]; title: string }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const slidesRef = useRef<(HTMLButtonElement | null)[]>([]);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const selectionRef = useRef(0);
  const targetRef = useRef(0);
  const motionRef = useRef<ReturnType<typeof animate> | null>(null);
  const [scrollPosition] = useState(() => motionValue(0));
  const geometryRef = useRef<{ center: number; width: number }[]>([]);
  const reducedRef = useRef(false);
  const pointerRef = useRef<{ x: number; y: number; dragged: boolean } | null>(null);
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const instructionsId = useId();
  const viewportId = useId();
  const count = images.length;
  const image = images[active];
  const syncPosition = useEffectEvent(onScroll);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    function updatePreference() {
      reducedRef.current = reduced.matches;
      if (reduced.matches) {
        motionRef.current?.stop();
        delete viewport!.dataset.animating;
        const selected = geometryRef.current[targetRef.current];
        if (selected) viewport!.scrollLeft = selected.center - viewport!.clientWidth / 2;
      }
      syncPosition();
    }
    function measure() {
      motionRef.current?.stop();
      delete viewport!.dataset.animating;
      geometryRef.current = slidesRef.current.map((slide) => ({
        center: slide ? slide.offsetLeft + slide.offsetWidth / 2 : 0,
        width: slide?.offsetWidth ?? 1,
      }));
      const selected = geometryRef.current[targetRef.current];
      if (selected) viewport!.scrollLeft = selected.center - viewport!.clientWidth / 2;
      scrollPosition.jump(viewport!.scrollLeft);
      syncPosition();
    }
    reducedRef.current = reduced.matches;
    const resize = new ResizeObserver(measure);
    resize.observe(viewport);
    reduced.addEventListener("change", updatePreference);
    measure();
    return () => {
      resize.disconnect();
      reduced.removeEventListener("change", updatePreference);
      motionRef.current?.stop();
    };
    // Sources are immutable for this keyed carousel instance.
  }, [scrollPosition]);

  function onScroll() {
    const viewport = viewportRef.current;
    if (!viewport) return;
    viewport.dataset.scrolled = "true";
    const width = viewport.clientWidth;
    const center = viewport.scrollLeft + width / 2;
    let next = 0;
    let distance = Infinity;
    geometryRef.current.forEach((geometry, index) => {
      const delta = geometry.center - center;
      if (Math.abs(delta) < distance) { distance = Math.abs(delta); next = index; }
      // Cached geometry avoids layout reads during scrolling. Only visible neighbors move.
      if (Math.abs(delta) > width / 2 + geometry.width / 2 + 32) return;
      const offset = Math.max(-1, Math.min(1, delta / Math.max(geometry.width, 160)));
      const slide = slidesRef.current[index];
      if (!slide) return;
      slide.style.transform = reducedRef.current ? "none" : `perspective(900px) rotateY(${-offset * 4}deg) scale(${1 - Math.abs(offset) * 0.025})`;
      slide.style.opacity = String(1 - Math.abs(offset) * 0.3);
    });
    if (!viewport.dataset.animating) {
      targetRef.current = next;
      scrollPosition.jump(viewport.scrollLeft);
    }
    if (selectionRef.current !== next) {
      selectionRef.current = next;
      setActive(next);
    }
  }

  function goTo(index: number) {
    const next = Math.max(0, Math.min(index, count - 1));
    if (expanded) {
      targetRef.current = next;
      selectionRef.current = next;
      setActive(next);
      return;
    }
    const viewport = viewportRef.current;
    const geometry = geometryRef.current[next];
    if (!viewport || !geometry) return;
    targetRef.current = next;
    motionRef.current?.stop();
    const left = geometry.center - viewport.clientWidth / 2;
    if (reducedRef.current) {
      viewport.scrollLeft = left;
      onScroll();
      return;
    }
    viewport.dataset.animating = "true";
    motionRef.current = animate(scrollPosition, left, {
      type: "spring", stiffness: 160, damping: 27, mass: 0.85,
      restDelta: 0.3, restSpeed: 3,
      onUpdate: (value) => { viewport.scrollLeft = value; },
      onComplete: () => {
        viewport.scrollLeft = left;
        delete viewport.dataset.animating;
        onScroll();
      },
    });
  }

  function interruptMotion() {
    motionRef.current?.stop();
    if (viewportRef.current) delete viewportRef.current.dataset.animating;
    targetRef.current = selectionRef.current;
    if (viewportRef.current) scrollPosition.jump(viewportRef.current.scrollLeft);
  }

  function onKeyDown(event: KeyboardEvent) {
    const destination = {
      ArrowLeft: targetRef.current - 1,
      ArrowRight: targetRef.current + 1,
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
      <div className="featured-showcase" style={{
        "--first-ratio": images[0].width / images[0].height,
        "--last-ratio": images[count - 1].width / images[count - 1].height,
        "--stage-ratio": Math.max(1.35, Math.min(2.1, images[0].width / images[0].height)),
      } as CSSProperties} role="region" aria-roledescription={count > 1 ? "carousel" : undefined} aria-label={`${title} screenshots`} onKeyDown={onKeyDown}>
        <p id={instructionsId} className="sr-only">Use the left and right arrow keys, Home, or End to browse screenshots. Activate a screenshot to expand it.</p>
        <div
          id={viewportId}
          ref={viewportRef}
          className="featured-showcase-viewport"
          data-single={count === 1 || undefined}
          tabIndex={0}
          aria-describedby={instructionsId}
          onScroll={onScroll}
          onWheel={interruptMotion}
          onPointerDown={(event) => {
            interruptMotion();
            pointerRef.current = { x: event.clientX, y: event.clientY, dragged: false };
            if (viewportRef.current) delete viewportRef.current.dataset.scrolled;
          }}
          onPointerMove={(event) => {
            const pointer = pointerRef.current;
            if (pointer && Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 8) pointer.dragged = true;
          }}
        >
          {images.map((item, index) => (
            <button
              key={item.src}
              ref={(node) => { slidesRef.current[index] = node; }}
              type="button"
              className="featured-showcase-slide"
              data-index={index}
              style={{ "--screenshot-ratio": item.width / item.height } as CSSProperties}
              data-active={index === active}
              tabIndex={index === active ? 0 : -1}
              aria-label={`${index === active ? "Expand" : "View"} ${item.label} screenshot, ${index + 1} of ${count}`}
              aria-haspopup="dialog"
              onClick={(event) => {
                if (event.detail !== 0 && (pointerRef.current?.dragged || viewportRef.current?.dataset.scrolled)) return;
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
                sizes={item.width < item.height ? "min(85vw, 360px)" : "min(90vw, 1080px)"}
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
              <button type="button" className="featured-showcase-arrow" aria-label={`Previous ${title} screenshot`} aria-controls={viewportId} aria-disabled={active === 0} onClick={() => goTo(targetRef.current - 1)}><ChevronLeft size={14} strokeWidth={1.6} aria-hidden="true" /></button>
              <button type="button" className="featured-showcase-arrow" aria-label={`Next ${title} screenshot`} aria-controls={viewportId} aria-disabled={active === count - 1} onClick={() => goTo(targetRef.current + 1)}><ChevronRight size={14} strokeWidth={1.6} aria-hidden="true" /></button>
            </div>
          )}
          <span className="sr-only" role="status" aria-atomic="true">{image.label}, screenshot {active + 1} of {count}</span>
        </div>
      </div>
      <Dialog.Portal>
        <Dialog.Overlay className="gallery-lightbox-overlay featured-showcase-overlay" />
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
