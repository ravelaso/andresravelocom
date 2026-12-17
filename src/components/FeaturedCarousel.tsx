import React from 'react';
import type { GalleryImage } from '@/lib/useGallery';
import { PHOTO_MORPH_NAME } from './PhotoCard';

interface FeaturedCarouselProps {
  images: GalleryImage[];
  morphId: string | null;
  onImageClick: (image: GalleryImage, originId: string) => void;
}

const originIdOf = (img: GalleryImage) => `featured:${img.key}`;

const FeaturedCarousel: React.FC<FeaturedCarouselProps> = ({ images, morphId, onImageClick }) => {
  return (
    <div className="px-5 pt-5">
      <h2 className="text-[11px] tracking-[0.3em] uppercase text-muted mb-3">
        Highlights
      </h2>
      <div
        className="flex gap-3 overflow-x-auto pb-3 scroll-smooth snap-x snap-mandatory scrollbar-thin scrollbar-thumb-gray-700 scrollbar-track-transparent"
        style={{ scrollbarWidth: 'thin' }}
      >
        {images.map((img) => (
          <button
            key={img.key}
            onClick={() => onImageClick(img, originIdOf(img))}
            className="snap-start shrink-0 w-48 group cursor-pointer text-left"
          >
            <div
              className="overflow-hidden aspect-[3/2] bg-surface-2"
              style={
                morphId === originIdOf(img)
                  ? ({ viewTransitionName: PHOTO_MORPH_NAME } as React.CSSProperties)
                  : undefined
              }
            >
              <img
                src={img.url}
                alt={img.title}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                loading="lazy"
              />
            </div>
            {img.title.trim() && (
              <p className="text-sm text-body mt-1.5 truncate">{img.title}</p>
            )}
          </button>
        ))}
      </div>
    </div>
  );
};

export default FeaturedCarousel;
