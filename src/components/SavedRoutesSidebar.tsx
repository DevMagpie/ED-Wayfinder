import { useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import type { SavedRoute } from '../types/route';
import { formatFixed, distanceFromStrings, parseBigNumber } from '../lib/vectorMath';

interface SavedRoutesSidebarProps {
  routes: SavedRoute[];
  activeRouteId: string | null;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onLoadRoute: (route: SavedRoute) => void;
  onNewRoute: () => void;
  onRenameRoute: (id: string, nextName: string) => void;
  onDeleteRoute: (id: string) => void;
  onExportSingle: (route: SavedRoute) => void;
  onTriggerImport: () => void;
  onExportAll: () => void;
}

function formatCoordPreview(raw: string): string {
  const parsed = parseBigNumber(raw);
  return parsed ? formatFixed(parsed, 0) : raw;
}

export function SavedRoutesSidebar({
  routes,
  activeRouteId,
  isOpenMobile,
  onCloseMobile,
  onLoadRoute,
  onNewRoute,
  onRenameRoute,
  onDeleteRoute,
  onExportSingle,
  onTriggerImport,
  onExportAll,
}: SavedRoutesSidebarProps) {
  const [query, setQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  const trimmedQuery = query.trim().toLowerCase();
  const filteredRoutes = trimmedQuery
    ? routes.filter((r) => r.name.toLowerCase().includes(trimmedQuery))
    : routes;

  const startRename = (route: SavedRoute) => {
    setConfirmDeleteId(null);
    setEditingId(route.id);
    setEditingName(route.name);
  };

  const commitRename = () => {
    if (editingId && editingName.trim()) {
      onRenameRoute(editingId, editingName.trim());
    }
    setEditingId(null);
    setEditingName('');
  };

  const content = (
    <div className="flex flex-col h-full bg-[#10151E] border-r border-[#222B3A]">
      <div className="p-4 border-b border-[#222B3A] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="text-sm font-semibold text-[#EDF2F7] whitespace-nowrap">
              Saved Routes
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#64748B]">
              {routes.length}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                onNewRoute();
                onCloseMobile();
              }}
              aria-label="Start a new blank route"
              title="New route"
              className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#EDF2F7] hover:bg-[#161D29] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close saved routes drawer"
              className="lg:hidden p-1.5 rounded-md text-[#94A3B8] hover:text-[#EDF2F7] hover:bg-[#161D29] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <label className="flex items-center gap-2 bg-[#090C11] border border-[#222B3A] rounded-lg px-2.5 h-9 focus-within:border-[#E5A93C] transition-colors">
          <Search className="w-3.5 h-3.5 text-[#64748B] shrink-0" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter routes..."
            aria-label="Filter saved routes"
            className="w-full min-w-0 bg-transparent text-xs text-[#EDF2F7] placeholder:text-[#64748B] focus:outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear route filter"
              className="text-[#64748B] hover:text-[#EDF2F7]"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </label>
      </div>

      <div className="flex-1 overflow-y-auto">
        {routes.length === 0 ? (
          <div className="p-5 space-y-3">
            <p className="text-xs font-medium text-[#CBD5E1]">No saved routes yet</p>
            <p className="text-xs text-[#64748B] leading-relaxed">
              Enter Origin and Destination coordinates, then click Save Route to keep them in this browser or import a JSON backup.
            </p>
            <button
              type="button"
              onClick={onTriggerImport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-[#EDF2F7] bg-[#161D29] border border-[#222B3A] hover:border-[#334155] transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Import JSON</span>
            </button>
          </div>
        ) : filteredRoutes.length === 0 ? (
          <div className="p-5 space-y-2">
            <p className="text-xs text-[#94A3B8]">No routes match “{query}”.</p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs text-[#E5A93C] hover:underline"
            >
              Clear filter
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-[#222B3A]/70">
            {filteredRoutes.map((route) => {
              const isActive = route.id === activeRouteId;
              const isConfirming = confirmDeleteId === route.id;
              const isEditing = editingId === route.id;
              const dist = distanceFromStrings(route.origin, route.destination);

              return (
                <li
                  key={route.id}
                  className={`px-4 py-3 transition-colors duration-150 ${
                    isActive ? 'bg-[#161D29]' : 'hover:bg-[#141A25]'
                  }`}
                >
                  {isEditing ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        commitRename();
                      }}
                      className="space-y-2"
                    >
                      <input
                        type="text"
                        autoFocus
                        maxLength={80}
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        aria-label="Rename route"
                        className="w-full h-8 px-2.5 text-xs bg-[#090C11] border border-[#E5A93C] rounded-md text-[#EDF2F7] focus:outline-none"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          className="px-2.5 py-1 rounded text-xs font-medium bg-[#E5A93C] text-[#090C11] hover:bg-[#EEB854] whitespace-nowrap shrink-0"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2 py-1 rounded text-xs text-[#94A3B8] hover:text-[#EDF2F7] whitespace-nowrap shrink-0"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : isConfirming ? (
                    <div className="space-y-2">
                      <p className="text-xs text-[#EDF2F7]">
                        Delete <span className="font-semibold">{route.name}</span>?
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteRoute(route.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1 rounded text-xs font-semibold bg-[#FB7185] text-[#090C11] hover:opacity-90 whitespace-nowrap shrink-0"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded text-xs text-[#94A3B8] hover:text-[#EDF2F7] whitespace-nowrap shrink-0"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onLoadRoute(route);
                          onCloseMobile();
                        }}
                        className="w-full text-left group focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E5A93C] rounded"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span
                            className={`text-sm font-medium truncate ${
                              isActive
                                ? 'text-[#E5A93C]'
                                : 'text-[#EDF2F7] group-hover:text-[#E5A93C]'
                            } transition-colors`}
                          >
                            {route.name}
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-[#64748B] shrink-0">
                            {dist ? formatFixed(dist, Math.min(route.decimals, 1)) : '—'}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono tabular-nums text-[#64748B] truncate mt-0.5">
                          ({formatCoordPreview(route.origin.x)}, {formatCoordPreview(route.origin.y)}, {formatCoordPreview(route.origin.z)})
                          <span className="mx-1">→</span>
                          ({formatCoordPreview(route.destination.x)}, {formatCoordPreview(route.destination.y)}, {formatCoordPreview(route.destination.z)})
                        </p>
                      </button>

                      <div className="flex items-center gap-3 pt-0.5 text-[11px] text-[#64748B]">
                        <button
                          type="button"
                          onClick={() => startRename(route)}
                          aria-label={`Rename ${route.name}`}
                          className="inline-flex items-center gap-1 hover:text-[#EDF2F7] transition-colors whitespace-nowrap shrink-0"
                        >
                          <Pencil className="w-3 h-3" aria-hidden="true" />
                          <span>Rename</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onExportSingle(route)}
                          aria-label={`Export ${route.name} as JSON`}
                          className="inline-flex items-center gap-1 hover:text-[#EDF2F7] transition-colors whitespace-nowrap shrink-0"
                        >
                          <Download className="w-3 h-3" aria-hidden="true" />
                          <span>Export</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(route.id)}
                          aria-label={`Delete ${route.name}`}
                          className="inline-flex items-center gap-1 hover:text-[#FB7185] transition-colors whitespace-nowrap shrink-0 ml-auto"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Footer JSON controls for compact viewports */}
      <div className="p-3 border-t border-[#222B3A] flex items-center gap-2 lg:hidden">
        <button
          type="button"
          onClick={() => {
            onTriggerImport();
            onCloseMobile();
          }}
          className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-md text-xs font-medium text-[#EDF2F7] bg-[#161D29] border border-[#222B3A] whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Import</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onExportAll();
            onCloseMobile();
          }}
          disabled={routes.length === 0}
          className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-md text-xs font-medium text-[#EDF2F7] bg-[#161D29] border border-[#222B3A] disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Export All</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside aria-label="Saved routes library" className="hidden lg:block w-[272px] shrink-0">
        <div className="sticky top-[56px] h-[calc(100vh-56px)]">{content}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {isOpenMobile ? (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Close saved routes menu"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/70"
          />
          <aside
            aria-label="Saved routes library"
            className="relative z-10 w-[290px] max-w-[85vw] h-full"
          >
            {content}
          </aside>
        </div>
      ) : null}
    </>
  );
}
