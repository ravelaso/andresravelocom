import { useState } from 'react';
import type { GalleryImage } from '@/lib/useGallery';

export const PHOTO_MORPH_NAME = 'gallery-photo';

interface PhotoCardProps {
  image: GalleryImage;
  onClick: () => void;
  style?: React.CSSProperties;
  morph?: boolean;
}

const PhotoCard: React.FC<PhotoCardProps> = ({ image, onClick, style, morph }) => {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  const morphStyle = morph
    ? ({ ...style, viewTransitionName: PHOTO_MORPH_NAME } as React.CSSProperties)
    : style;

  return (
    <div
      className="overflow-hidden relative cursor-pointer transition-all duration-500 hover:opacity-90 animate-fadeIn bg-surface-2"
      onClick={onClick}
      style={morphStyle}
    >
      {error ? (
        <div className="flex items-center justify-center text-muted w-full h-full p-4">
          <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
        </div>
      ) : (
        <img
          src={image.url}
          alt={image.title}
          className={`w-full h-full object-cover transition-all duration-500 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
          onLoad={() => setLoaded(true)}
          onError={() => setError(true)}
        />
      )}
    </div>
  );
};

export default PhotoCard;
