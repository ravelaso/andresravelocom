import React, { useState, useEffect } from 'react';
import type { ApiResponseData, GalleryImage } from '@/lib/useGallery';

interface RecentImagesCarouselProps {
  count?: number;
  galleryHref?: string;
}

const RecentImagesCarousel: React.FC<RecentImagesCarouselProps> = ({
  count = 8,
  galleryHref = '/gallery',
}) => {
  const [images, setImages] = useState<GalleryImage[]>([]);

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

  return (
    <div className="w-full overflow-x-auto px-4 md:px-12 lg:px-20 pb-8 snap-x snap-mandatory scroll-smooth" style={{ scrollbarWidth: 'thin' }}>
      <div className="flex gap-4">
        {images.length
          ? images.map((img) => (
              <a
                key={img.key ?? img.url}
                href={galleryHref}
                className="group shrink-0 snap-start block overflow-hidden bg-surface-2 h-[70vh] aspect-[3/2]"
              >
                <img
                  src={img.url}
                  alt={img.title}
                  className="w-full h-full object-cover grayscale transition-transform duration-700 group-hover:scale-105"
                  loading="lazy"
                />
              </a>
            ))
          : Array.from({ length: count }, (_, i) => (
              <div key={i} className="shrink-0 h-[70vh] aspect-[3/2] bg-surface-2" />
            ))}
      </div>
    </div>
  );
};

export default RecentImagesCarousel;