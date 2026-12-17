import React, { useState, useEffect, useRef } from 'react';
import { useGallery, type GalleryImage } from '@/lib/useGallery';
import type { ApiResponseData } from '@/lib/useGallery';
import PhotoFilter from './PhotoFilter';
import FeaturedCarousel from './FeaturedCarousel';
import MasonryGrid from './MasonryGrid';
import { usePhotoViewer } from './PhotoViewer';

interface PhotoGalleryProps {
  initialData: ApiResponseData;
}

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

  const viewer = usePhotoViewer();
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

  const openModal = (img: GalleryImage, clickedOriginId: string) => {
    const inGrid = images.some((i) => i.key === img.key);
    const list = inGrid ? images : featuredPhotos;
    const idx = list.findIndex((i) => i.key === img.key);
    if (idx < 0) return;
    viewer.open(list, idx, { originIdOf: () => clickedOriginId });
  };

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
              morphId={viewer.morphId}
              onImageClick={openModal}
            />
          )}

          <MasonryGrid images={images} morphId={viewer.morphId} onImageClick={openModal} />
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

      {viewer.element}
    </>
  );
};

export default PhotoGallery;
