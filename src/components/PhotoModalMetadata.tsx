import React from 'react';
import type { GalleryImage } from '@/lib/useGallery';

interface PhotoModalMetadataProps {
  image: GalleryImage;
  index: number;
  total: number;
}

const iconProps = {
  className: 'w-4 h-4 shrink-0',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  viewBox: '0 0 24 24',
  'aria-hidden': true,
};

const CameraIcon = () => (
  <svg {...iconProps}>
    <path d="M3 8h3l2-3h8l2 3h3v11H3z" />
    <circle cx="12" cy="13" r="3.5" />
  </svg>
);

const FilmIcon = () => (
  <svg {...iconProps}>
    <rect x="3" y="4" width="18" height="16" rx="1" />
    <path d="M7 4v16M17 4v16M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4" />
  </svg>
);

const LensIcon = () => (
  <svg {...iconProps}>
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="3.5" />
  </svg>
);

const PinIcon = () => (
  <svg {...iconProps}>
    <path d="M12 21s-6-5.33-6-11a6 6 0 1 1 12 0c0 5.67-6 11-6 11z" />
    <circle cx="12" cy="10" r="2.25" />
  </svg>
);

const CalendarIcon = () => (
  <svg {...iconProps}>
    <rect x="3" y="5" width="18" height="16" rx="1" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </svg>
);

const MetaItem = ({ icon, label }: { icon: React.ReactNode; label: string }) => (
  <span className="inline-flex items-center gap-1.5">
    {icon}
    {label}
  </span>
);

const PhotoModalMetadata: React.FC<PhotoModalMetadataProps> = ({ image, index, total }) => (
  <div className="shrink-0 bg-ink/85 border-t border-line px-6 py-4">
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        {image.title.trim() && (
          <h2 className="text-paper font-semibold text-base truncate">{image.title}</h2>
        )}

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted mt-1.5">
          {image.camera && <MetaItem icon={<CameraIcon />} label={image.camera} />}
          {image.film && <MetaItem icon={<FilmIcon />} label={image.film} />}
          {image.lens && <MetaItem icon={<LensIcon />} label={image.lens} />}
          {image.location && <MetaItem icon={<PinIcon />} label={image.location} />}
          {image.date && <MetaItem icon={<CalendarIcon />} label={image.date} />}
        </div>

        {image.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {image.tags.map((tag) => (
              <span
                key={tag}
                className="text-xs px-2.5 py-0.5 bg-paper/10 text-body rounded-full"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <span className="shrink-0 text-sm text-faint mt-1">
        {index + 1} of {total}
      </span>
    </div>
  </div>
);

export default PhotoModalMetadata;
