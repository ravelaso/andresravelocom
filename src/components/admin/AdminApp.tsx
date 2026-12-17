import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import AdminLayout from './AdminLayout';
import PhotoGrid from './PhotoGrid';
import PhotoEditor from './PhotoEditor';
import UploadZone from './UploadZone';
import CollectionEditor from './CollectionEditor';
import BatchEditor from './BatchEditor';
import TagPicker from './TagPicker';
import NotificationToast, { useToast } from './NotificationToast';
import type { AdminPhoto, AdminPhotosResponse, AdminApiError, PhotoMeta, PhotoCollection, ReferenceList, TagSummary } from '@/types/admin';

type ReadResult<T> = { ok: true; data: T } | { ok: false };

function buildMetaMap(photos: AdminPhoto[]): Record<string, PhotoMeta> {
  const map: Record<string, PhotoMeta> = {};
  for (const p of photos) {
    if (p.meta) map[p.key] = p.meta;
  }
  return map;
}

function withoutKeys(cols: Record<string, PhotoCollection>, keys: string[]): Record<string, PhotoCollection> {
  const out: Record<string, PhotoCollection> = {};
  for (const slug of Object.keys(cols)) {
    out[slug] = { ...cols[slug], photos: cols[slug].photos.filter((k) => !keys.includes(k)) };
  }
  return out;
}

async function readDataFile<T>(file: string): Promise<ReadResult<T | Record<string, never>>> {
  try {
    const res = await fetch(`/_admin-io/read?file=${file}`);
    if (res.status === 404) return { ok: true, data: {} };
    if (!res.ok) return { ok: false };
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false };
  }
}

async function writeDataFile(file: string, data: unknown): Promise<boolean> {
  try {
    const res = await fetch('/_admin-io/write', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file, data }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

let writeChain: Promise<unknown> = Promise.resolve();

function enqueueWrite(file: string, data: unknown): Promise<boolean> {
  const next = writeChain.then(() => writeDataFile(file, data));
  writeChain = next.catch(() => undefined);
  return next;
}

export default function AdminApp() {
  const { toasts, addToast, dismissToast } = useToast();
  const [photos, setPhotos] = useState<AdminPhoto[]>([]);
  const [collections, setCollections] = useState<Record<string, PhotoCollection>>({});
  const [cameras, setCameras] = useState<ReferenceList>([]);
  const [lenses, setLenses] = useState<ReferenceList>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<AdminPhoto | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [editingCollection, setEditingCollection] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<'all' | 'featured' | 'untagged'>('all');
  const [activeCollection, setActiveCollection] = useState<string | null>(null);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [tagPickerOpen, setTagPickerOpen] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [batchEditorOpen, setBatchEditorOpen] = useState(false);

  const loadedRef = useRef(false);
  const photosRef = useRef<AdminPhoto[]>([]);
  const savedPhotosRef = useRef<AdminPhoto[]>([]);
  const collectionsRef = useRef<Record<string, PhotoCollection>>({});
  const savedCollectionsRef = useRef<Record<string, PhotoCollection>>({});

  const updatePhotos = (next: AdminPhoto[]) => {
    photosRef.current = next;
    setPhotos(next);
  };

  const updateCollections = (next: Record<string, PhotoCollection>) => {
    collectionsRef.current = next;
    setCollections(next);
  };

  const commitPhotos = async (mutate: (list: AdminPhoto[]) => AdminPhoto[]): Promise<boolean> => {
    if (!loadedRef.current) return false;
    updatePhotos(mutate(photosRef.current));
    const written = photosRef.current;
    const ok = await enqueueWrite('photos.json', buildMetaMap(written));
    if (ok) savedPhotosRef.current = written;
    else updatePhotos(savedPhotosRef.current);
    return ok;
  };

  const commitCollections = async (mutate: (cols: Record<string, PhotoCollection>) => Record<string, PhotoCollection>): Promise<boolean> => {
    if (!loadedRef.current) return false;
    updateCollections(mutate(collectionsRef.current));
    const written = collectionsRef.current;
    const ok = await enqueueWrite('collections.json', written);
    if (ok) savedCollectionsRef.current = written;
    else updateCollections(savedCollectionsRef.current);
    return ok;
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    loadedRef.current = false;

    try {
      const [photosRes, metaRes, collectionsRes, camerasRes, lensesRes] = await Promise.all([
        fetch('/api/admin/photos'),
        readDataFile<Record<string, PhotoMeta>>('photos.json'),
        readDataFile<Record<string, PhotoCollection>>('collections.json'),
        readDataFile<ReferenceList>('cameras.json'),
        readDataFile<ReferenceList>('lenses.json'),
      ]);

      if (!photosRes.ok || !metaRes.ok || !collectionsRes.ok || !camerasRes.ok || !lensesRes.ok) {
        setError('Could not read the data files. Editing is disabled until they load.');
        return;
      }

      const r2Photos = ((await photosRes.json()) as AdminPhotosResponse).photos;
      const existingMeta = metaRes.data as Record<string, PhotoMeta>;
      const collectionsData = collectionsRes.data as Record<string, PhotoCollection>;

      const merged: AdminPhoto[] = r2Photos.map((p) => ({
        key: p.key,
        url: p.url,
        size: p.size,
        lastModified: p.lastModified,
        meta: existingMeta[p.key] ?? null,
      }));

      loadedRef.current = true;

      const needMeta = merged.filter((p) => !p.meta);
      if (needMeta.length > 0) {
        const synced: Record<string, PhotoMeta> = { ...existingMeta };
        for (const p of needMeta) {
          synced[p.key] = {
            title: null,
            tags: [],
            featured: false,
            forSale: false,
          };
        }
        for (const p of merged) {
          if (synced[p.key]) p.meta = synced[p.key];
        }
        await enqueueWrite('photos.json', synced);
        addToast('info', `Found ${needMeta.length} new photo(s) — metadata synced`);
      }

      updatePhotos(merged);
      savedPhotosRef.current = merged;
      updateCollections(collectionsData);
      savedCollectionsRef.current = collectionsData;
      const camerasData = camerasRes.data as ReferenceList;
      const lensesData = lensesRes.data as ReferenceList;
      setCameras(Array.isArray(camerasData) ? camerasData : []);
      setLenses(Array.isArray(lensesData) ? lensesData : []);
    } catch {
      setError('Failed to load photos and collections');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleFilterChange = (f: 'all' | 'featured' | 'untagged') => {
    setActiveCollection(null);
    setActiveTag(null);
    setActiveFilter(f);
  };

  const handleSelectCollection = (slug: string | null) => {
    setActiveCollection(slug);
    setActiveTag(null);
    if (slug) setActiveFilter('all');
  };

  const handleSelectTag = (tag: string) => {
    setActiveTag(tag);
    setActiveCollection(null);
    setActiveFilter('all');
    setSelectedKeys(new Set());
  };

  const filteredPhotos = photos.filter((p) => {
    if (activeTag) return p.meta?.tags?.includes(activeTag);
    if (activeCollection) {
      const col = collections[activeCollection];
      return col ? col.photos.includes(p.key) : false;
    }
    if (activeFilter === 'featured') return p.meta?.featured;
    if (activeFilter === 'untagged') return !p.meta?.tags?.length;
    return true;
  });

  const handleSaveMeta = async (key: string, data: Partial<PhotoMeta>) => {
    const ok = await commitPhotos((list) =>
      list.map((p) => (p.key === key ? { ...p, meta: { ...p.meta, ...data } as PhotoMeta } : p))
    );
    addToast(ok ? 'success' : 'error', ok ? 'Saved' : 'Failed to save metadata');
  };

  const handleDeletePhoto = async (key: string) => {
    const res = await fetch(`/api/admin/photos/${encodeURIComponent(key)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as AdminApiError;
      addToast('error', body.error || 'Failed to delete photo from R2');
      return;
    }

    const [photosOk, collectionsOk] = await Promise.all([
      commitPhotos((list) => list.filter((p) => p.key !== key)),
      commitCollections((cols) => withoutKeys(cols, [key])),
    ]);
    if (!photosOk || !collectionsOk) {
      addToast('error', 'Photo deleted from R2, but the local data could not be saved');
    }

    setSelectedPhoto(null);
  };

  const handleSaveCollection = async (slug: string, data: PhotoCollection) => {
    if (editingCollection === '__new__' && collectionsRef.current[slug]) {
      addToast('error', 'A collection with this slug already exists');
      return;
    }
    const ok = await commitCollections((cols) => ({ ...cols, [slug]: data }));
    addToast(ok ? 'success' : 'error', ok ? 'Collection saved' : 'Failed to save collection');
    setEditingCollection(null);
  };

  const handleToggleCollection = async (slug: string, add: boolean) => {
    if (!selectedPhoto) return;
    const key = selectedPhoto.key;
    const ok = await commitCollections((cols) => {
      const updated: Record<string, PhotoCollection> = {};
      for (const s of Object.keys(cols)) {
        updated[s] = { ...cols[s] };
        if (s === slug) {
          if (add && !updated[s].photos.includes(key)) {
            updated[s].photos = [...updated[s].photos, key];
          } else if (!add) {
            updated[s].photos = updated[s].photos.filter((k) => k !== key);
          }
        }
      }
      return updated;
    });
    if (!ok) addToast('error', 'Failed to update collection');
  };

  const handleDeleteCollection = async (slug: string) => {
    if (slug === activeCollection) setActiveCollection(null);
    const ok = await commitCollections((cols) => {
      const updated: Record<string, PhotoCollection> = {};
      for (const key of Object.keys(cols)) {
        if (key !== slug) updated[key] = cols[key];
      }
      return updated;
    });
    if (!ok) addToast('error', 'Failed to delete collection');
  };

  const handleSaveReferenceList = async (list: 'cameras' | 'lenses', data: ReferenceList) => {
    const previous = list === 'cameras' ? cameras : lenses;
    if (!loadedRef.current) {
      addToast('error', `Failed to save ${list}`);
      return;
    }
    if (list === 'cameras') setCameras(data);
    else setLenses(data);
    const ok = await enqueueWrite(`${list}.json`, data);
    if (!ok) {
      if (list === 'cameras') setCameras(previous);
      else setLenses(previous);
    }
    addToast(ok ? 'success' : 'error', ok ? `${list} saved` : `Failed to save ${list}`);
  };

  const handleToggleSelect = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleClearSelection = () => setSelectedKeys(new Set());

  const handleBatchApply = async (data: Partial<PhotoMeta>) => {
    const ok = await commitPhotos((list) =>
      list.map((p) => (selectedKeys.has(p.key) ? { ...p, meta: { ...p.meta, ...data } as PhotoMeta } : p))
    );
    addToast(ok ? 'success' : 'error', ok ? 'Batch update applied' : 'Failed to apply batch update');
    setSelectedKeys(new Set());
    setBatchEditorOpen(false);
  };

  const handleBatchDelete = async () => {
    const count = selectedKeys.size;
    if (!window.confirm(`Delete ${count} photo${count !== 1 ? 's' : ''}? This cannot be undone.`)) return;

    const keys = Array.from(selectedKeys);
    const results = await Promise.allSettled(
      keys.map((key) =>
        fetch(`/api/admin/photos/${encodeURIComponent(key)}`, { method: 'DELETE' })
      )
    );

    const succeeded: string[] = [];
    const failed: string[] = [];
    results.forEach((r, i) => {
      if (r.status === 'fulfilled' && r.value.ok) succeeded.push(keys[i]);
      else failed.push(keys[i]);
    });

    const [photosOk, collectionsOk] = await Promise.all([
      commitPhotos((list) => list.filter((p) => !succeeded.includes(p.key))),
      commitCollections((cols) => withoutKeys(cols, succeeded)),
    ]);

    setSelectedKeys(new Set());
    setBatchEditorOpen(false);

    if (!photosOk || !collectionsOk) {
      addToast('error', 'Photos were deleted from R2, but the local data could not be saved');
    } else if (failed.length === 0) {
      addToast('success', `Deleted ${succeeded.length} photo${succeeded.length !== 1 ? 's' : ''}`);
    } else {
      addToast('error', `Deleted ${succeeded.length}, failed ${failed.length}`);
    }
  };

  const handleSaveTagMembers = async (tag: string, addedKeys: string[], removedKeys: string[]) => {
    const added = new Set(addedKeys);
    const removed = new Set(removedKeys);
    const ok = await commitPhotos((list) =>
      list.map((p) => {
        if (!added.has(p.key) && !removed.has(p.key)) return p;
        const currentTags = p.meta?.tags ?? [];
        const tags = added.has(p.key)
          ? currentTags.includes(tag) ? currentTags : [...currentTags, tag]
          : currentTags.filter((t) => t !== tag);
        return { ...p, meta: { ...p.meta, tags } as PhotoMeta };
      })
    );
    const addedMsg = addedKeys.length ? `Added ${addedKeys.length} photo${addedKeys.length !== 1 ? 's' : ''} to "${tag}"` : '';
    const removedMsg = removedKeys.length ? `Removed ${removedKeys.length} photo${removedKeys.length !== 1 ? 's' : ''} from "${tag}"` : '';
    addToast(ok ? 'success' : 'error', ok ? [addedMsg, removedMsg].filter(Boolean).join(', ') || 'No changes' : 'Failed to update tags');
    setTagPickerOpen(false);
  };

  const handleRemoveTagFromSelected = async () => {
    if (!activeTag) return;
    const keys = Array.from(selectedKeys);
    const ok = await commitPhotos((list) =>
      list.map((p) =>
        keys.includes(p.key)
          ? { ...p, meta: { ...p.meta, tags: (p.meta?.tags ?? []).filter((t) => t !== activeTag) } as PhotoMeta }
          : p
      )
    );
    addToast(ok ? 'success' : 'error', ok ? `Removed "${activeTag}" from ${keys.length} photo${keys.length !== 1 ? 's' : ''}` : 'Failed to update tags');
    setSelectedKeys(new Set());
  };

  const handleRenameTag = async (oldName: string, newName: string): Promise<boolean> => {
    const name = newName.trim().toLowerCase();
    if (!name) {
      addToast('error', 'Tag name cannot be empty');
      return false;
    }
    if (name === oldName) return true;
    if (tags.some((t) => t.name === name)) {
      addToast('error', `A tag named "${name}" already exists`);
      return false;
    }
    const ok = await commitPhotos((list) =>
      list.map((p) => {
        const current = p.meta?.tags ?? [];
        if (!current.includes(oldName)) return p;
        return { ...p, meta: { ...p.meta, tags: current.map((t) => (t === oldName ? name : t)) } as PhotoMeta };
      })
    );
    addToast(ok ? 'success' : 'error', ok ? `Renamed "${oldName}" to "${name}"` : 'Failed to rename tag');
    if (ok && activeTag === oldName) setActiveTag(name);
    return ok;
  };

  const handleDeleteTag = async (name: string) => {
    const count = photos.filter((p) => p.meta?.tags?.includes(name)).length;
    if (!window.confirm(`Delete tag "${name}" from ${count} photo${count !== 1 ? 's' : ''}?`)) return;
    const ok = await commitPhotos((list) =>
      list.map((p) => {
        const current = p.meta?.tags ?? [];
        if (!current.includes(name)) return p;
        return { ...p, meta: { ...p.meta, tags: current.filter((t) => t !== name) } as PhotoMeta };
      })
    );
    addToast(ok ? 'success' : 'error', ok ? `Deleted tag "${name}"` : 'Failed to delete tag');
    if (ok && activeTag === name) setActiveTag(null);
  };

  const handleDownloadBackup = async () => {
    try {
      addToast('info', 'Preparing backup...');
      const res = await fetch('/api/admin/backup');
      if (!res.ok) { addToast('error', 'Backup failed'); return; }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `photos-backup-${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      addToast('success', 'Backup downloaded');
    } catch {
      addToast('error', 'Backup failed');
    }
  };

  const tags = useMemo<TagSummary[]>(() => {
    const counts = new Map<string, number>();
    for (const p of photos) {
      if (!p.meta?.tags) continue;
      for (const t of p.meta.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [photos]);

  const availableTags = useMemo(() => tags.map((t) => t.name), [tags]);

  const collectionLabel = activeCollection && collections[activeCollection];
  const collectionPhotoCount = collectionLabel
    ? photos.filter((p) => collectionLabel.photos.includes(p.key)).length
    : 0;

  const tagPhotoCount = activeTag
    ? photos.filter((p) => p.meta?.tags?.includes(activeTag)).length
    : 0;

  return (
    <>
      <AdminLayout
        collections={collections}
        activeCollection={activeCollection}
        activeFilter={activeFilter}
        activeTag={activeTag}
        tags={tags}
        onFilterChange={handleFilterChange}
        onSelectCollection={handleSelectCollection}
        onSelectTag={handleSelectTag}
        onRenameTag={handleRenameTag}
        onDeleteTag={handleDeleteTag}
        onAddCollection={() => setEditingCollection('__new__')}
        onEditCollection={setEditingCollection}
        onDeleteCollection={handleDeleteCollection}
          onUpload={() => setShowUpload(true)}
          onDownload={handleDownloadBackup}
        >
        {loading ? (
          <div className="flex flex-col items-center justify-center h-64 gap-3">
            <div className="w-8 h-8 border-4 border-gray-600 border-t-white rounded-full animate-spin" />
            <span className="text-sm text-muted">Loading photos...</span>
          </div>
        ) : error ? (
          <div className="text-red-400 text-center py-8">{error}</div>
        ) : (
          <>
            {activeTag && (
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => { setActiveTag(null); setSelectedKeys(new Set()); }}
                    className="text-sm text-paper hover:text-paper/80 underline-offset-2 hover:underline"
                  >
                    ← All Photos
                  </button>
                  <h2 className="text-lg font-semibold">
                    #{activeTag}
                    <span className="text-sm font-normal text-muted ml-2">
                      {tagPhotoCount} photo{tagPhotoCount !== 1 ? 's' : ''}
                    </span>
                  </h2>
                </div>
                <button
                  onClick={() => setTagPickerOpen(true)}
                  className="px-3 py-1.5 text-sm bg-paper/10 hover:bg-paper/20 rounded-sm transition-colors"
                >
                  Add photos
                </button>
              </div>
            )}
            {collectionLabel && (
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleSelectCollection(null)}
                    className="text-sm text-paper hover:text-paper/80 underline-offset-2 hover:underline"
                  >
                    ← All Photos
                  </button>
                  <h2 className="text-lg font-semibold">
                    {collectionLabel.title}
                    <span className="text-sm font-normal text-muted ml-2">
                      {collectionPhotoCount} photo{collectionPhotoCount !== 1 ? 's' : ''}
                    </span>
                  </h2>
                </div>
                <button
                  onClick={() => setEditingCollection(activeCollection)}
                  className="px-3 py-1.5 text-sm bg-paper/10 hover:bg-paper/20 rounded-sm transition-colors"
                >
                  Edit Collection
                </button>
              </div>
            )}
            <PhotoGrid
              photos={filteredPhotos}
              collections={collections}
              onSelect={setSelectedPhoto}
              selectedKeys={selectedKeys}
              onToggleSelect={handleToggleSelect}
            />
          </>
        )}
      </AdminLayout>

      {selectedKeys.size > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-50 bg-ink/95 backdrop-blur border-t border-line px-6 py-3 flex items-center justify-between">
          <span className="text-sm text-body">
            {selectedKeys.size} photo{selectedKeys.size !== 1 ? 's' : ''} selected
          </span>
          <div className="flex gap-3">
            <button
              onClick={handleClearSelection}
              className="px-3 py-1.5 text-sm text-muted hover:text-white transition-colors"
            >
              Clear
            </button>
            {activeTag && (
              <button
                onClick={handleRemoveTagFromSelected}
                className="px-4 py-1.5 text-sm bg-paper text-ink hover:opacity-90 rounded-sm transition-colors"
              >
                Remove from #{activeTag}
              </button>
            )}
            <button
              onClick={handleBatchDelete}
              className="px-4 py-1.5 text-sm bg-red-600 hover:bg-red-500 rounded-sm transition-colors"
            >
              Delete Selected
            </button>
            <button
              onClick={() => setBatchEditorOpen(true)}
              className="px-4 py-1.5 text-sm bg-paper text-ink hover:opacity-90 rounded-sm transition-colors"
            >
              Batch Edit
            </button>
          </div>
        </div>
      )}

      {selectedPhoto && (
        <PhotoEditor
          photo={selectedPhoto}
          collections={collections}
          cameras={cameras}
          lenses={lenses}
          availableTags={availableTags}
          onSave={handleSaveMeta}
          onDelete={handleDeletePhoto}
          onToggleCollection={handleToggleCollection}
          onSaveReferenceList={handleSaveReferenceList}
          onClose={() => setSelectedPhoto(null)}
        />
      )}

      {showUpload && (
        <UploadZone
          onDone={() => { setShowUpload(false); loadData(); }}
          onClose={() => setShowUpload(false)}
        />
      )}

      {editingCollection && (
        <CollectionEditor
          slug={editingCollection === '__new__' ? null : editingCollection}
          data={editingCollection === '__new__' ? null : collections[editingCollection]}
          photos={photos}
          onSave={handleSaveCollection}
          onClose={() => setEditingCollection(null)}
        />
      )}

      {batchEditorOpen && (
        <BatchEditor
          count={selectedKeys.size}
          cameras={cameras}
          lenses={lenses}
          availableTags={availableTags}
          onApply={handleBatchApply}
          onBatchDelete={handleBatchDelete}
          onSaveReferenceList={handleSaveReferenceList}
          onClose={() => setBatchEditorOpen(false)}
        />
      )}

      {tagPickerOpen && activeTag && (
        <TagPicker
          tag={activeTag}
          photos={photos}
          onSave={handleSaveTagMembers}
          onClose={() => setTagPickerOpen(false)}
        />
      )}

      <NotificationToast toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
