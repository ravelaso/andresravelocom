import React, { useState, useEffect, useRef } from 'react';
import type { ApiResponseData, GalleryImage } from '@/lib/useGallery';
import { PHOTO_MORPH_NAME } from './PhotoCard';
import { usePhotoViewer } from './PhotoViewer';

interface HomeCarouselProps {
  count?: number;
  galleryHref?: string;
}

const HomeCarousel: React.FC<HomeCarouselProps> = ({ count = 8, galleryHref = '/gallery' }) => {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [active, setActive] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const viewer = usePhotoViewer();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/photos?limit=10');
        if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        const data = (await res.json()) as ApiResponseData;
        if (cancelled) return;
        const list = data.featured?.length ? data.featured : data.images;
        setImages((list || []).slice(0, count));
      } catch (e) {
        console.error('Error loading preview images:', e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [count]);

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

  const goPrev = () => {
    if (active <= 0) return;
    itemRefs.current[active - 1]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  };

  const goNext = () => {
    if (active >= images.length - 1) return;
    itemRefs.current[active + 1]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  };

  const activeImage = images[active];
  const metaParts = [activeImage?.camera, activeImage?.lens, activeImage?.date, activeImage?.location].filter(Boolean);

  return (
    <section className="relative h-screen overflow-hidden bg-ink flex flex-col justify-center pt-16">
      <div
        ref={trackRef}
        className="w-full overflow-x-auto scrollbar-hide snap-x snap-mandatory flex items-center gap-3 md:gap-[14px] px-[8vw] md:px-[10vw]"
      >
        {images.length
          ? images.map((img, i) => (
              <a
                key={img.key ?? img.url}
                ref={(el) => { itemRefs.current[i] = el; }}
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
                className={`home-carousel-item shrink-0 snap-center block overflow-hidden bg-surface-2 transition-all duration-700 ${
                  i === active ? 'opacity-100' : 'opacity-45'
                }`}
                style={{
                  height: 'var(--h, 52vh)',
                  width: 'min(var(--maxw, 70vw), calc(var(--h, 52vh) * 1.5))',
                  boxShadow:
                    i === active
                      ? '0 0 38px rgba(255,255,255,0.32), 0 0 4px rgba(255,255,255,0.5)'
                      : 'none',
                  ...(viewer.morphId === `home:${img.key}`
                    ? { viewTransitionName: PHOTO_MORPH_NAME } as React.CSSProperties
                    : {}),
                }}
              >
                <img
                  src={img.url}
                  alt={img.title}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              </a>
            ))
          : Array.from({ length: count }, (_, i) => (
              <div
                key={i}
                className="home-carousel-item shrink-0 snap-center bg-surface-2"
                style={{ height: 'var(--h, 52vh)', width: 'min(var(--maxw, 70vw), calc(var(--h, 52vh) * 1.5))' }}
              />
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

      <div className="mt-12 text-center min-h-[2em] px-6">
        <p className="text-paper text-sm md:text-base tracking-[0.3em] uppercase transition-opacity duration-400">
          {images[active]?.title || ''}
        </p>
        {metaParts.length > 0 && (
          <p className="mt-3 text-muted text-xs md:text-sm tracking-[0.2em] uppercase">
            {metaParts.join(' · ')}
          </p>
        )}
        <a
          href={galleryHref}
          className="mt-8 inline-flex items-center gap-2 text-[11px] tracking-[0.3em] uppercase text-muted hover:text-paper transition-colors"
        >
          View gallery
          <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
        </a>
      </div>

      <style>{`
        @media (max-width: 749px) {
          .home-carousel-item { --h: 40vh; --maxw: 80vw; }
        }
      `}</style>

      {viewer.element}
    </section>
  );
};

export default HomeCarousel;