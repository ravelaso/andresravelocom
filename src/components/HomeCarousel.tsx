import React, { useState, useEffect, useRef } from 'react';
import type { ApiResponseData, GalleryImage } from '@/lib/useGallery';
import { PHOTO_MORPH_NAME } from './PhotoCard';
import { usePhotoViewer } from './PhotoViewer';

interface HomeCarouselProps {
  count?: number;
  galleryHref?: string;
}

// Each tile sits in a fixed slot sized to the active card, so the scroll targets never move.
// The card inside is a real 3:2 box that animates its own height/width (no scale, no crop).
const cardHeight = (isActive: boolean) =>
  `min(${isActive ? 'var(--active-h)' : 'var(--h)'}, calc(var(--maxw) / 1.5))`;

const slotStyle: React.CSSProperties = {
  width: 'min(var(--maxw), calc(var(--active-h) * 1.5))',
  height: 'min(var(--active-h), calc(var(--maxw) / 1.5))',
};

const cardStyle = (isActive: boolean): React.CSSProperties => ({
  height: cardHeight(isActive),
  width: `min(var(--maxw), calc(${cardHeight(isActive)} * 1.5))`,
});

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

  // Mouse drag: free movement while held, then snap to the nearest card on release.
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

      const trackRect = track.getBoundingClientRect();
      const center = trackRect.left + trackRect.width / 2;
      let bestEl: HTMLDivElement | null = null;
      let bestDist = Infinity;
      for (const el of itemRefs.current) {
        if (!el) continue;
        const r = el.getBoundingClientRect();
        const dist = Math.abs(r.left + r.width / 2 - center);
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
    if (!track || e.pointerType !== 'mouse' || e.button !== 0) return;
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
    const first = itemRefs.current[0];
    if (first) first.scrollIntoView({ behavior: 'instant', block: 'nearest', inline: 'center' });

    let raf = 0;
    const updateActive = () => {
      const t = trackRef.current;
      if (!t) return;
      const trackRect = t.getBoundingClientRect();
      const center = trackRect.left + trackRect.width / 2;
      let best = 0;
      let bestDist = Infinity;
      itemRefs.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const c = r.left + r.width / 2;
        const d = Math.abs(c - center);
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

  // Vertical wheel moves one card per gesture. React's onWheel is passive, so a native
  // listener is needed to call preventDefault. A lock holds until wheel events go quiet,
  // so a trackpad flick doesn't skip several cards.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let locked = false;
    let idleTimer = 0;

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;

      clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => { locked = false; }, 200);

      const next = activeRef.current + (e.deltaY > 0 ? 1 : -1);
      if (next < 0 || next >= itemRefs.current.length) return;

      e.preventDefault();
      if (locked) return;
      locked = true;
      itemRefs.current[next]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    };

    track.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      track.removeEventListener('wheel', onWheel);
      clearTimeout(idleTimer);
    };
  }, []);

  const goPrev = () => {
    if (active <= 0) return;
    itemRefs.current[active - 1]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  };

  const goNext = () => {
    if (active >= images.length - 1) return;
    itemRefs.current[active + 1]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  };

  const galleryLink = (
    <div className="mt-12 text-center min-h-[2em] px-6">
      <a
        href={galleryHref}
        className="mt-8 inline-flex items-center gap-2 text-[11px] tracking-[0.3em] uppercase text-muted hover:text-paper transition-colors"
      >
        View gallery
        <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
      </a>
    </div>
  );

  // No featured photos: show only the gallery link.
  if (loaded && images.length === 0) {
    return (
      <section className="home-carousel relative h-screen overflow-hidden bg-ink flex flex-col justify-center pt-16">
        {galleryLink}
      </section>
    );
  }

  return (
    <section className="home-carousel relative h-screen overflow-hidden bg-ink flex flex-col justify-center pt-16">
      <div
        ref={trackRef}
        className="w-full overflow-x-auto scrollbar-hide snap-x snap-mandatory flex items-center gap-3 md:gap-[14px] px-[8vw] md:px-[10vw] cursor-grab"
        onPointerDown={onTrackPointerDown}
        onClickCapture={onTrackClickCapture}
        onDragStart={(e) => e.preventDefault()}
      >
        {images.length
          ? images.map((img, i) => (
              <div
                key={img.key ?? img.url}
                ref={(el) => { itemRefs.current[i] = el; }}
                className="shrink-0 snap-center flex items-center justify-center"
                style={slotStyle}
              >
                <a
                  href={galleryHref}
                  onClick={(e) => {
                    e.preventDefault();
                    setActive(i);
                    viewer.open(images, i, {
                      originIdOf: (photo) => `home:${photo.key}`,
                      onClose: (index) => {
                        setActive(index);
                        itemRefs.current[index]?.scrollIntoView({ behavior: 'instant', block: 'nearest', inline: 'center' });
                      },
                    });
                  }}
                  className={`home-carousel-item block overflow-hidden bg-surface-2 transition-[height,width,opacity] duration-700 ${
                    i === active ? 'opacity-100' : 'opacity-45'
                  }`}
                  style={{
                    ...cardStyle(i === active),
                    ...(viewer.morphId === `home:${img.key}`
                      ? { viewTransitionName: PHOTO_MORPH_NAME } as React.CSSProperties
                      : {}),
                  }}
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
              <div
                key={i}
                className="shrink-0 snap-center flex items-center justify-center"
                style={slotStyle}
              >
                <div className="home-carousel-item bg-surface-2" style={cardStyle(false)} />
              </div>
            ))}
      </div>

      <button
        type="button"
        onClick={goPrev}
        disabled={active <= 0}
        aria-label="Previous image"
        className="absolute left-3 md:left-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 md:w-12 md:h-12 flex items-center justify-center text-paper/70 hover:text-paper bg-ink/30 hover:bg-ink/60 backdrop-blur-sm rounded-full transition-all disabled:opacity-20 disabled:cursor-not-allowed"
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
        className="absolute right-3 md:right-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 md:w-12 md:h-12 flex items-center justify-center text-paper/70 hover:text-paper bg-ink/30 hover:bg-ink/60 backdrop-blur-sm rounded-full transition-all disabled:opacity-20 disabled:cursor-not-allowed"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5l7 7-7 7" />
        </svg>
      </button>

      {galleryLink}

      <style>{`
        .home-carousel { --h: 46vh; --active-h: 70vh; --maxw: 70vw; }
        @media (max-width: 749px) {
          .home-carousel { --h: 36vh; --active-h: 70vh; --maxw: 80vw; }
        }
      `}</style>

      {viewer.element}
    </section>
  );
};

export default HomeCarousel;