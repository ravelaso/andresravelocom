import type { AdminPhoto, PhotoCollection } from '@/types/admin';

interface PhotoGridProps {
  photos: AdminPhoto[];
  collections: Record<string, PhotoCollection>;
  selectedKeys: Set<string>;
  onSelect: (photo: AdminPhoto) => void;
  onToggleSelect: (key: string) => void;
}

export default function PhotoGrid({ photos, collections, selectedKeys, onSelect, onToggleSelect }: PhotoGridProps) {
  if (!photos.length) {
    return (
      <div className="flex items-center justify-center h-64 text-muted">
        No photos found.
      </div>
    );
  }

  const photoCollections = (key: string): string[] => {
    return Object.entries(collections)
      .filter(([_, c]) => c.photos.includes(key))
      .map(([slug]) => slug);
  };

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
      {photos.map((photo) => {
        const inCollections = photoCollections(photo.key);
        const isSelected = selectedKeys.has(photo.key);
        return (
          <div
            key={photo.key}
            onClick={() => {
              if (selectedKeys.size > 0) onToggleSelect(photo.key);
              else onSelect(photo);
            }}
            className={`group relative aspect-square overflow-hidden border transition-all cursor-pointer rounded-sm ${
              isSelected
                ? 'border-paper ring-2 ring-paper/40'
                : 'border-line hover:border-paper/40'
            }`}
          >
            <img
              src={photo.url}
              alt={photo.meta?.title ?? photo.key}
              className="w-full h-full object-cover"
              loading="lazy"
            />

            <div
              className="absolute top-2 left-2 z-10"
              onClick={(e) => { e.stopPropagation(); onToggleSelect(photo.key); }}
            >
              <div className={`w-5 h-5 border-2 flex items-center justify-center transition-colors rounded-sm ${
                isSelected
                  ? 'bg-paper border-paper'
                  : 'bg-black/50 border-white/60 hover:bg-black/70'
              }`}>
                {isSelected && (
                  <svg className="w-3 h-3 text-ink" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>
            </div>

            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-3 pointer-events-none">
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onSelect(photo); }}
                className="pointer-events-auto text-left w-full"
              >
                <p className="text-sm font-medium truncate">
                  {photo.meta?.title ?? photo.key}
                </p>
                {photo.meta?.tags && photo.meta.tags.length > 0 && (
                  <p className="text-xs text-body truncate mt-1">
                    {photo.meta.tags.join(', ')}
                  </p>
                )}
                {inCollections.length > 0 && (
                  <p className="text-xs text-paper truncate">
                    {inCollections.join(', ')}
                  </p>
                )}
              </button>
            </div>

            {photo.meta?.featured && (
              <span className="absolute top-2 right-2 px-2 py-0.5 text-xs bg-paper text-ink rounded-sm font-medium z-10">
                Featured
              </span>
            )}

            {!photo.meta && (
              <span className="absolute top-2 right-2 px-2 py-0.5 text-xs bg-red-600/80 text-white rounded-sm z-10">
                No meta
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
