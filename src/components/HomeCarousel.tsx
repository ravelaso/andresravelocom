import React, { useState, useEffect, useRef } from 'react';
import type { ApiResponseData, GalleryImage } from '@/lib/useGallery';
import { PHOTO_MORPH_NAME } from './PhotoCard';
import { usePhotoViewer } from './PhotoViewer';

interface HomeCarouselProps {
  count?: number;
  galleryHref?: string;
}

// Mobile (<750px) switches to a vertical list. Keep in sync with the CSS media query below.
const isMobile = () => window.matchMedia('(max-width: 749px)').matches;

const centerOf = (el: HTMLElement, vertical: boolean) => {
  const r = el.getBoundingClientRect();
  return vertical ? r.top + r.height / 2 : r.left + r.width / 2;
};

const scrollToCard = (el: HTMLElement | null | undefined, behavior: ScrollBehavior) => {
  el?.scrollIntoView({ behavior, block: isMobile() ? 'center' : 'nearest', inline: 'center' });
};

const HomeCarousel: React.FC<HomeCarouselProps> = ({ count = 8, galleryHref = '/gallery' }) => {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  activeRef.current = active;
  const trackRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dragRef = useRef({ active: false, startX: 0, startScroll: 0, moved: false });
  const viewer = usePhotoViewer();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Only featured photos are shown; `limit=0` skips the unused paginated list.
        const res = await fetch('/api/photos?limit=0');
        if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        const data = (await res.json()) as ApiResponseData;
        if (cancelled) return;
        setImages(data.featured || []);
      } catch (e) {
        console.error('Error loading featured images:', e);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Mouse drag (desktop only): free movement while held, then snap to the nearest card on release.
  // Window-level listeners are used instead of pointer capture, because capture
  // would retarget the click that opens the viewer.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      const track = trackRef.current;
      if (!d.active || !track) return;
      const dx = e.clientX - d.startX;
      if (Math.abs(dx) > 5) d.moved = true;
      track.scrollLeft = d.startScroll - dx;
    };

    const onUp = () => {
      const d = dragRef.current;
      const track = trackRef.current;
      if (!d.active || !track) return;
      d.active = false;
      track.style.scrollSnapType = '';
      track.style.cursor = '';
      track.style.userSelect = '';
      if (!d.moved) return;

      const center = centerOf(track, false);
      let bestEl: HTMLDivElement | null = null;
      let bestDist = Infinity;
      for (const el of itemRefs.current) {
        if (!el) continue;
        const dist = Math.abs(centerOf(el, false) - center);
        if (dist < bestDist) {
          bestDist = dist;
          bestEl = el;
        }
      }
      bestEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  const onTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    if (!track || isMobile() || e.pointerType !== 'mouse' || e.button !== 0) return;
    dragRef.current = { active: true, startX: e.clientX, startScroll: track.scrollLeft, moved: false };
    track.style.scrollSnapType = 'none';
    track.style.cursor = 'grabbing';
    track.style.userSelect = 'none';
  };

  // A drag ends with a click on the track; swallow it so the viewer doesn't open.
  const onTrackClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
    }
    dragRef.current.moved = false;
  };

  useEffect(() => {
    const track = trackRef.current;
    if (!track || images.length === 0) return;

    // Center the first tile initially so the highlight matches the first image.
    scrollToCard(itemRefs.current[0], 'instant');

    let raf = 0;
    const updateActive = () => {
      const t = trackRef.current;
      if (!t) return;
      const vertical = isMobile();
      const center = centerOf(t, vertical);
      let best = 0;
      let bestDist = Infinity;
      itemRefs.current.forEach((el, i) => {
        if (!el) return;
        const d = Math.abs(centerOf(el, vertical) - center);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      });
      setActive(best);
    };

    const onScroll = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(updateActive);
    };

    track.addEventListener('scroll', onScroll, { passive: true });
    updateActive();
    return () => {
      track.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [images]);

  // Vertical wheel moves one card per gesture (desktop only; mobile scrolls natively).
  // React's onWheel is passive, so a native listener is needed to call preventDefault.
  // A lock holds until wheel events go quiet, so a trackpad flick doesn't skip several cards.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let locked = false;
    let idleTimer = 0;

    const onWheel = (e: WheelEvent) => {
      if (isMobile()) return;
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;

      clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => { locked = false; }, 200);

      const next = activeRef.current + (e.deltaY > 0 ? 1 : -1);
      if (next < 0 || next >= itemRefs.current.length) return;

      e.preventDefault();
      if (locked) return;
      locked = true;
      scrollToCard(itemRefs.current[next], 'smooth');
    };

    track.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      track.removeEventListener('wheel', onWheel);
      clearTimeout(idleTimer);
    };
  }, []);

  const goPrev = () => {
    if (active <= 0) return;
    scrollToCard(itemRefs.current[active - 1], 'smooth');
  };

  const goNext = () => {
    if (active >= images.length - 1) return;
    scrollToCard(itemRefs.current[active + 1], 'smooth');
  };

  const galleryLink = (
    <div className="home-footer text-center min-h-[2em] px-6">
      <a
        href={galleryHref}
        className="mt-8 inline-flex items-center gap-2 text-[11px] tracking-[0.3em] uppercase text-muted hover:text-paper transition-colors"
      >
        View gallery
        <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
      </a>
    </div>
  );

  const styles = (
    <style>{`
      .home-carousel { --h: 46vh; --active-h: 70vh; --maxw: 70vw; height: 100vh; padding-top: 4rem; }
      .home-track {
        display: flex; align-items: center; gap: 14px;
        width: 100%; padding-inline: 10vw;
        overflow-x: auto; overflow-y: hidden;
        scroll-snap-type: x mandatory; cursor: grab;
      }
      .home-slot {
        flex-shrink: 0; scroll-snap-align: center;
        display: flex; align-items: center; justify-content: center;
        width: min(var(--maxw), calc(var(--active-h) * 1.5));
        height: min(var(--active-h), calc(var(--maxw) / 1.5));
      }
      .home-card {
        --card-h: min(var(--h), calc(var(--maxw) / 1.5));
        display: block; overflow: hidden;
        height: var(--card-h);
        width: min(var(--maxw), calc(var(--card-h) * 1.5));
      }
      .home-card[data-active="true"] {
        --card-h: min(var(--active-h), calc(var(--maxw) / 1.5));
      }
      .home-footer { margin-top: 3rem; }

      @media (max-width: 749px) {
        .home-carousel {
          --h: 36vh; --maxw: 80vw;
          height: calc(100vh - 4rem);
          height: calc(100dvh - 4rem);
          padding-top: 0;
        }
        .home-track {
          flex: 1 1 0; min-height: 0;
          flex-direction: column; align-items: stretch; gap: 14px;
          padding-inline: 0; padding-block: 30dvh;
          overflow-x: hidden; overflow-y: auto;
          scroll-snap-type: y mandatory; cursor: auto;
        }
        .home-slot { width: 100%; height: auto; }
        .home-card { width: 72vw; height: calc(72vw / 1.5); }
        .home-card[data-active="true"] { width: 84vw; height: calc(84vw / 1.5); }
        .home-arrow { display: none !important; }
        .home-footer {
          flex-shrink: 0; margin-top: 0;
          padding-bottom: calc(env(safe-area-inset-bottom) + 1rem);
        }
      }
    `}</style>
  );

  // No featured photos: show only the gallery link.
  if (loaded && images.length === 0) {
    return (
      <section className="home-carousel relative overflow-hidden bg-ink flex flex-col justify-center">
        {styles}
        {galleryLink}
      </section>
    );
  }

  return (
    <section className="home-carousel relative overflow-hidden bg-ink flex flex-col justify-center">
      <div
        ref={trackRef}
        className="home-track scrollbar-hide"
        onPointerDown={onTrackPointerDown}
        onClickCapture={onTrackClickCapture}
        onDragStart={(e) => e.preventDefault()}
      >
        {images.length
          ? images.map((img, i) => (
              <div
                key={img.key ?? img.url}
                ref={(el) => { itemRefs.current[i] = el; }}
                className="home-slot"
              >
                <a
                  href={galleryHref}
                  data-active={i === active}
                  onClick={(e) => {
                    e.preventDefault();
                    setActive(i);
                    viewer.open(images, i, {
                      originIdOf: (photo) => `home:${photo.key}`,
                      onClose: (index) => {
                        setActive(index);
                        scrollToCard(itemRefs.current[index], 'instant');
                      },
                    });
                  }}
                  className={`home-card bg-surface-2 transition-[height,width,opacity] duration-700 ${
                    i === active ? 'opacity-100' : 'opacity-45'
                  }`}
                  style={
                    viewer.morphId === `home:${img.key}`
                      ? { viewTransitionName: PHOTO_MORPH_NAME } as React.CSSProperties
                      : undefined
                  }
                >
                  <img
                    src={img.url}
                    alt={img.title}
                    className="w-full h-full object-cover pointer-events-none"
                    loading="lazy"
                    draggable={false}
                  />
                </a>
              </div>
            ))
          : Array.from({ length: count }, (_, i) => (
              <div key={i} className="home-slot">
                <div className="home-card bg-surface-2" data-active="false" />
              </div>
            ))}
      </div>

      <button
        type="button"
        onClick={goPrev}
        disabled={active <= 0}
        aria-label="Previous image"
        className="home-arrow absolute left-3 md:left-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 md:w-12 md:h-12 flex items-center justify-center text-paper/70 hover:text-paper bg-ink/30 hover:bg-ink/60 backdrop-blur-sm rounded-full transition-all disabled:opacity-20 disabled:cursor-not-allowed"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" />
        </svg>
      </button>

      <button
        type="button"
        onClick={goNext}
        disabled={active >= images.length - 1}
        aria-label="Next image"
        className="home-arrow absolute right-3 md:right-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 md:w-12 md:h-12 flex items-center justify-center text-paper/70 hover:text-paper bg-ink/30 hover:bg-ink/60 backdrop-blur-sm rounded-full transition-all disabled:opacity-20 disabled:cursor-not-allowed"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5l7 7-7 7" />
        </svg>
      </button>

      {galleryLink}

      {styles}

      {viewer.element}
    </section>
  );
};

export default HomeCarousel;
