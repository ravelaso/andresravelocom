import React from 'react';
import CollectionManager from './CollectionManager';
import TagManager from './TagManager';
import type { PhotoCollection, TagSummary } from '@/types/admin';

interface AdminLayoutProps {
  collections: Record<string, PhotoCollection>;
  activeCollection: string | null;
  activeFilter: 'all' | 'featured' | 'untagged';
  activeTag: string | null;
  tags: TagSummary[];
  onFilterChange: (f: 'all' | 'featured' | 'untagged') => void;
  onSelectCollection: (slug: string | null) => void;
  onSelectTag: (tag: string) => void;
  onRenameTag: (oldName: string, newName: string) => Promise<boolean>;
  onDeleteTag: (name: string) => void;
  onAddCollection: () => void;
  onEditCollection: (slug: string) => void;
  onDeleteCollection: (slug: string) => void;
  onUpload: () => void;
  onDownload: () => void;
  children: React.ReactNode;
}

export default function AdminLayout({
  collections,
  activeCollection,
  activeFilter,
  activeTag,
  tags,
  onFilterChange,
  onSelectCollection,
  onSelectTag,
  onRenameTag,
  onDeleteTag,
  onAddCollection,
  onEditCollection,
  onDeleteCollection,
  onUpload,
  onDownload,
  children,
}: AdminLayoutProps) {
  return (
    <div className="min-h-screen bg-ink text-body">
      <header className="border-b border-line px-6 py-4 flex items-center justify-between">
        <h1 className="text-xl font-serif font-light tracking-tight text-paper">Photo Admin</h1>
        <div className="flex gap-3">
          <button
            onClick={onDownload}
            className="px-4 py-2 text-sm border border-line text-body hover:text-paper hover:border-paper rounded-sm transition-colors"
          >
            Download All
          </button>
          <button
            onClick={onUpload}
            className="px-4 py-2 bg-paper text-ink rounded-sm font-medium hover:opacity-90 transition-colors"
          >
            Upload
          </button>
        </div>
      </header>

      <div className="flex">
        <aside className="w-64 shrink-0 border-r border-line p-4 h-[calc(100vh-65px)] overflow-y-auto">
          <nav className="space-y-1 mb-6">
            <FilterButton
              label="All"
              active={activeFilter === 'all' && !activeCollection && !activeTag}
              onClick={() => { onSelectCollection(null); onFilterChange('all'); }}
            />
            <FilterButton
              label="Featured"
              active={activeFilter === 'featured'}
              onClick={() => { onSelectCollection(null); onFilterChange('featured'); }}
            />
            <FilterButton
              label="Untagged"
              active={activeFilter === 'untagged'}
              onClick={() => { onSelectCollection(null); onFilterChange('untagged'); }}
            />
          </nav>

          <div className="border-t border-line pt-4">
            <CollectionManager
              collections={collections}
              activeCollection={activeCollection}
              onSelect={onSelectCollection}
              onAdd={onAddCollection}
              onEdit={onEditCollection}
              onDelete={onDeleteCollection}
            />
          </div>

          <div className="border-t border-line pt-4">
            <TagManager
              tags={tags}
              activeTag={activeTag}
              onSelect={onSelectTag}
              onRename={onRenameTag}
              onDelete={onDeleteTag}
            />
          </div>
        </aside>

        <main className="flex-1 p-6 overflow-y-auto h-[calc(100vh-65px)]">
          {children}
        </main>
      </div>
    </div>
  );
}

function FilterButton({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-3 py-2 rounded-sm text-sm transition-colors ${
        active ? 'bg-paper/10 text-paper font-medium' : 'text-muted hover:text-paper hover:bg-paper/5'
      }`}
    >
      {label}
    </button>
  );
}
