import React, { useState } from 'react';
import { flushSync } from 'react-dom';
import type { GalleryImage } from '@/lib/useGallery';
import PhotoModal from './PhotoModal';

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

interface PhotoViewerProps {
  images: GalleryImage[];
  startIndex: number;
  onClose: (index: number) => void;
}

const PhotoViewer: React.FC<PhotoViewerProps> = ({ images, startIndex, onClose }) => {
  const [index, setIndex] = useState(startIndex);

  const step = async (delta: number) => {
    const next = index + delta;
    if (next < 0 || next >= images.length) return;
    await preload(images[next].url);
    runTransition(() => setIndex(next));
  };

  return (
    <PhotoModal
      image={images[index]}
      index={index}
      total={images.length}
      isFirst={index === 0}
      isLast={index === images.length - 1}
      onClose={() => onClose(index)}
      onNext={() => step(1)}
      onPrev={() => step(-1)}
    />
  );
};

export interface PhotoViewerOptions {
  originIdOf: (img: GalleryImage) => string;
  onClose?: (index: number) => void;
}

interface PhotoViewState extends PhotoViewerOptions {
  images: GalleryImage[];
  index: number;
}

export function usePhotoViewer() {
  const [view, setView] = useState<PhotoViewState | null>(null);
  const [originId, setOriginId] = useState<string | null>(null);

  const open = async (images: GalleryImage[], index: number, options: PhotoViewerOptions) => {
    const img = images[index];
    if (!img) return;
    flushSync(() => setOriginId(options.originIdOf(img)));
    await preload(img.url);
    document.body.style.overflow = 'hidden';
    runTransition(() => setView({ ...options, images, index }));
  };

  const close = (index: number) => {
    if (!view) return;
    const { images, originIdOf, onClose } = view;
    runTransition(() => {
      setOriginId(originIdOf(images[index]));
      onClose?.(index);
      setView(null);
      document.body.style.overflow = '';
    });
  };

  return {
    open,
    morphId: view ? null : originId,
    element: view ? (
      <PhotoViewer images={view.images} startIndex={view.index} onClose={close} />
    ) : null,
  };
}

export default PhotoViewer;
