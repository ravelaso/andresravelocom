import React, { useState, useEffect, useRef } from 'react';
import type { ApiResponseData, GalleryImage } from '@/lib/useGallery';

interface HomeCarouselProps {
  count?: number;
  galleryHref?: string;
}

const HomeCarousel: React.FC<HomeCarouselProps> = ({ count = 8, galleryHref = '/gallery' }) => {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [active, setActive] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);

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

    const observer = new IntersectionObserver(
      (entries) => {
        let best: Element | null = null;
        let bestRatio = 0;
        for (const entry of entries) {
          if (entry.intersectionRatio > bestRatio) {
            bestRatio = entry.intersectionRatio;
            best = entry.target;
          }
        }
        if (best) {
          const idx = itemRefs.current.indexOf(best as HTMLAnchorElement);
          if (idx >= 0) setActive(idx);
        }
      },
      { root: track, threshold: [0.4, 0.6, 0.8, 1] },
    );

    itemRefs.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, [images]);

  return (
    <section className="relative h-screen overflow-hidden bg-ink flex flex-col justify-center">
      <div
        ref={trackRef}
        className="w-full overflow-x-auto scrollbar-hide snap-x snap-mandatory flex items-center gap-3 md:gap-[14px] px-[8vw] md:px-[10vw]"
      >
        {images.length
          ? images.map((img, i) => (
              <a
                key={img.key ?? img.url}
                ref={(el) => (itemRefs.current[i] = el)}
                href={galleryHref}
                onClick={() => setActive(i)}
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

      <div className="mt-12 text-center min-h-[2em] px-6">
        <p className="text-paper text-sm md:text-base tracking-[0.3em] uppercase transition-opacity duration-400">
          {images[active]?.title || ''}
        </p>
      </div>

      <style>{`
        @media (max-width: 749px) {
          .home-carousel-item { --h: 40vh; --maxw: 80vw; }
        }
      `}</style>
    </section>
  );
};

export default HomeCarousel;