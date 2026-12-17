import React, { useState, useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { useGallery, type GalleryImage } from '@/lib/useGallery';
import type { ApiResponseData } from '@/lib/useGallery';
import PhotoFilter from './PhotoFilter';
import FeaturedCarousel from './FeaturedCarousel';
import MasonryGrid from './MasonryGrid';
import PhotoModal from './PhotoModal';

interface PhotoGalleryProps {
  initialData: ApiResponseData;
}

const preload = (url: string) =>
  new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = url;
  });

const runTransition = (update: () => void) => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!('startViewTransition' in document) || reduceMotion) {
    update();
    return;
  }
  document.startViewTransition(() => flushSync(update));
};

const PhotoGallery: React.FC<PhotoGalleryProps> = ({ initialData }) => {
  const {
    images,
    featuredPhotos,
    hasMore,
    loading,
    availableTags,
    availableCollections,
    filters,
    toggleTag,
    setCollection,
    loadMore,
    clearFilters,
    hasFilters,
  } = useGallery(initialData);

  const [modalImages, setModalImages] = useState<GalleryImage[] | null>(null);
  const [modalIndex, setModalIndex] = useState(0);
  const [originId, setOriginId] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && hasMore && !loading) {
          loadMore();
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loading, loadMore]);

  const openModal = async (img: GalleryImage, clickedOriginId: string) => {
    const inGrid = images.some((i) => i.key === img.key);
    const list = inGrid ? images : featuredPhotos;
    const idx = list.findIndex((i) => i.key === img.key);
    if (idx < 0) return;

    flushSync(() => setOriginId(clickedOriginId));
    await preload(img.url);
    document.body.style.overflow = 'hidden';
    runTransition(() => {
      setModalImages(list);
      setModalIndex(idx);
    });
  };

  const step = async (delta: number) => {
    if (!modalImages) return;
    const next = modalIndex + delta;
    if (next < 0 || next >= modalImages.length) return;
    await preload(modalImages[next].url);
    runTransition(() => setModalIndex(next));
  };

  const goNext = () => step(1);
  const goPrev = () => step(-1);

  const closeModal = () => {
    runTransition(() => {
      setModalImages(null);
      document.body.style.overflow = '';
    });
  };

  const current = modalImages ? modalImages[modalIndex] : null;
  const isFirst = modalIndex === 0;
  const isLast = modalImages ? modalIndex === modalImages.length - 1 : true;
  const morphId = current ? null : originId;

  return (
    <>
       <div className="lg:flex lg:gap-6 lg:px-5">
        {/* Desktop sidebar */}
        <div className="hidden lg:block w-56 shrink-0">
          <PhotoFilter
            availableTags={availableTags}
            availableCollections={availableCollections}
            activeFilters={filters}
            onToggleTag={toggleTag}
            onSelectCollection={setCollection}
            onClear={clearFilters}
            variant="sidebar"
          />
        </div>

        {/* Main area */}
        <div className="flex-1 min-w-0">
          {/* Mobile filter bar */}
          <div className="lg:hidden sticky top-16 z-30 bg-ink/90 backdrop-blur border-b border-line">
            <PhotoFilter
              availableTags={availableTags}
              availableCollections={availableCollections}
              activeFilters={filters}
              onToggleTag={toggleTag}
              onSelectCollection={setCollection}
              onClear={clearFilters}
              variant="collapsible"
            />
          </div>

          {/* Featured carousel */}
          {!hasFilters && featuredPhotos.length > 0 && (
            <FeaturedCarousel
              images={featuredPhotos}
              morphId={morphId}
              onImageClick={openModal}
            />
          )}

          <MasonryGrid images={images} morphId={morphId} onImageClick={openModal} />
        </div>
      </div>

      {loading && (
        <div className="text-center py-8">
          <div className="inline-block w-8 h-8 border-4 border-line border-t-amber rounded-full animate-spin" />
          <p className="text-muted mt-2">Loading more images...</p>
        </div>
      )}

      {!loading && images.length === 0 && (
        <div className="text-center py-8 text-muted">
          <p>
            {hasFilters
              ? 'No images match the selected filters.'
              : 'No images found.'}
          </p>
        </div>
      )}

      {!hasMore && images.length > 0 && !hasFilters && (
        <div className="text-center py-8 text-muted">
          <p>You've reached the end of the gallery!</p>
        </div>
      )}

      <div ref={sentinelRef} className="h-20" />

      {modalImages && current && (
        <PhotoModal
          image={current}
          index={modalIndex}
          total={modalImages.length}
          isFirst={isFirst}
          isLast={isLast}
          onClose={closeModal}
          onNext={goNext}
          onPrev={goPrev}
        />
      )}
    </>
  );
};

export default PhotoGallery;
