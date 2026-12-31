import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  Download,
  Menu,
  RotateCcw,
  Upload,
} from 'lucide-react';
import type {
  AnchorMode,
  Axis,
  ImportValidationResult,
  RouteDraft,
  SavedRoute,
  Vec3,
} from './types/route';
import {
  computeRoute,
  parseBigNumber,
  parseVec3Input,
  vec3Equal,
  vec3ToInput,
} from './lib/vectorMath';
import { bdEq } from './lib/bigMath';
import {
  createEmptyDraft,
  createId,
  draftToSavedRoute,
  exportRoutesToJsonFile,
  loadActiveDraft,
  loadSavedRoutes,
  parseImportJson,
  persistActiveDraft,
  persistSavedRoutes,
  savedRouteToDraft,
} from './lib/storage';
import { InputsPanel } from './components/InputsPanel';
import { ResultsPanel } from './components/ResultsPanel';
import { SavedRoutesSidebar } from './components/SavedRoutesSidebar';
import { SaveRouteModal } from './components/SaveRouteModal';
import { ImportJsonModal } from './components/ImportJsonModal';

const PRECISION_OPTIONS = [0, 1, 2, 3, 4] as const;

interface ToastState {
  message: string;
  tone: 'neutral' | 'success' | 'error';
}

export default function App() {
  const [routes, setRoutes] = useState<SavedRoute[]>(() => loadSavedRoutes());
  const [draft, setDraft] = useState<RouteDraft>(() => loadActiveDraft() ?? createEmptyDraft());
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [importModalState, setImportModalState] = useState<{
    open: boolean;
    fileName: string;
    validation: ImportValidationResult | null;
  }>({ open: false, fileName: '', validation: null });
  const [toast, setToast] = useState<ToastState | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'neutral') => {
    setToast({ message, tone });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    persistSavedRoutes(routes);
  }, [routes]);

  useEffect(() => {
    persistActiveDraft(draft);
  }, [draft]);

  const parsedOrigin = useMemo(() => parseVec3Input(draft.origin), [draft.origin]);
  const parsedDestination = useMemo(() => parseVec3Input(draft.destination), [draft.destination]);
  const parsedCurrent = useMemo(() => parseVec3Input(draft.current), [draft.current]);
  const parsedStepDistance = useMemo(
    () => parseBigNumber(draft.stepDistance),
    [draft.stepDistance]
  );

  const result = useMemo(
    () =>
      computeRoute({
        origin: parsedOrigin,
        destination: parsedDestination,
        current: parsedCurrent,
        stepDistance: parsedStepDistance,
        anchorMode: draft.anchorMode,
        clampToSegment: draft.clampToSegment,
      }),
    [
      parsedOrigin,
      parsedDestination,
      parsedCurrent,
      parsedStepDistance,
      draft.anchorMode,
      draft.clampToSegment,
    ]
  );

  const activeSavedRoute = useMemo(
    () => (draft.id ? routes.find((r) => r.id === draft.id) ?? null : null),
    [draft.id, routes]
  );

  const isDirty = useMemo(() => {
    if (!activeSavedRoute) return false;
    if (draft.name.trim() !== activeSavedRoute.name) return true;
    if (draft.anchorMode !== activeSavedRoute.anchorMode) return true;
    if (draft.clampToSegment !== activeSavedRoute.clampToSegment) return true;
    if (draft.decimals !== activeSavedRoute.decimals) return true;

    const savedStep = parseBigNumber(activeSavedRoute.stepDistance);
    if (parsedStepDistance === null || savedStep === null || !bdEq(parsedStepDistance, savedStep)) {
      return true;
    }

    const savedOrigin = parseVec3Input(activeSavedRoute.origin);
    const savedDestination = parseVec3Input(activeSavedRoute.destination);
    const savedCurrent = parseVec3Input(activeSavedRoute.current);
    if (!parsedOrigin || !savedOrigin || !vec3Equal(parsedOrigin, savedOrigin)) return true;
    if (!parsedDestination || !savedDestination || !vec3Equal(parsedDestination, savedDestination)) return true;
    if (!parsedCurrent || !savedCurrent || !vec3Equal(parsedCurrent, savedCurrent)) return true;
    return false;
  }, [
    activeSavedRoute,
    draft.name,
    draft.anchorMode,
    draft.clampToSegment,
    draft.decimals,
    parsedStepDistance,
    parsedOrigin,
    parsedDestination,
    parsedCurrent,
  ]);

  const canSaveRoute = parsedOrigin !== null && parsedDestination !== null;

  const handleUpdatePoint = useCallback(
    (pointKey: 'origin' | 'destination' | 'current', axis: Axis, value: string) => {
      setDraft((prev) => ({
        ...prev,
        [pointKey]: {
          ...prev[pointKey],
          [axis]: value,
        },
      }));
    },
    []
  );

  const handleUpdateStepDistance = useCallback((value: string) => {
    setDraft((prev) => ({ ...prev, stepDistance: value }));
  }, []);

  const handleUpdateAnchorMode = useCallback((anchorMode: AnchorMode) => {
    setDraft((prev) => ({ ...prev, anchorMode }));
  }, []);

  const handleToggleClamp = useCallback((clampToSegment: boolean) => {
    setDraft((prev) => ({ ...prev, clampToSegment }));
  }, []);

  const handleUsePointAsCurrent = useCallback(
    (point: Vec3, label: string) => {
      setDraft((prev) => ({
        ...prev,
        current: vec3ToInput(point),
      }));
      showToast(`Current Position (C) updated to ${label}.`, 'neutral');
    },
    [showToast]
  );

  const handleSetCurrentFromOrigin = useCallback(() => {
    if (!parsedOrigin) return;
    handleUsePointAsCurrent(parsedOrigin, 'Origin (A)');
  }, [parsedOrigin, handleUsePointAsCurrent]);

  const handleSwapEndpoints = useCallback(() => {
    setDraft((prev) => ({
      ...prev,
      origin: { ...prev.destination },
      destination: { ...prev.origin },
    }));
    showToast('Swapped Origin (A) and Destination (B).', 'neutral');
  }, [showToast]);

  const handleReset = useCallback(() => {
    setDraft((prev) => ({
      ...createEmptyDraft(),
      decimals: prev.decimals,
    }));
    showToast('Cleared calculator inputs.', 'neutral');
  }, [showToast]);

  const handleOpenSave = () => {
    if (!canSaveRoute) {
      showToast('Enter valid X, Y, Z coordinates for Origin (A) and Destination (B) first.', 'error');
      return;
    }
    setSaveModalOpen(true);
  };

  const handleSaveAsNew = (name: string) => {
    const newId = createId();
    const saved = draftToSavedRoute(draft, name, newId);
    if (!saved) {
      showToast('Could not save route: check Origin and Destination coordinates.', 'error');
      return;
    }
    setRoutes((prev) => [saved, ...prev]);
    setDraft(savedRouteToDraft(saved));
    setSaveModalOpen(false);
    showToast(`Saved “${saved.name}”.`, 'success');
  };

  const handleOverwriteExisting = (name: string) => {
    if (!activeSavedRoute) {
      handleSaveAsNew(name);
      return;
    }
    const updated = draftToSavedRoute(draft, name, activeSavedRoute.id);
    if (!updated) {
      showToast('Could not update route: check Origin and Destination coordinates.', 'error');
      return;
    }
    setRoutes((prev) => prev.map((r) => (r.id === activeSavedRoute.id ? updated : r)));
    setDraft(savedRouteToDraft(updated));
    setSaveModalOpen(false);
    showToast(`Updated “${updated.name}”.`, 'success');
  };

  const handleLoadRoute = (route: SavedRoute) => {
    setDraft(savedRouteToDraft(route));
    showToast(`Loaded “${route.name}”.`, 'neutral');
  };

  const handleRenameRoute = (id: string, nextName: string) => {
    setRoutes((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, name: nextName, updatedAt: new Date().toISOString() } : r
      )
    );
    if (draft.id === id) {
      setDraft((prev) => ({ ...prev, name: nextName }));
    }
    showToast(`Renamed route to “${nextName}”.`, 'neutral');
  };

  const handleDeleteRoute = (id: string) => {
    const target = routes.find((r) => r.id === id);
    setRoutes((prev) => prev.filter((r) => r.id !== id));
    if (draft.id === id) {
      setDraft((prev) => ({ ...prev, id: null }));
    }
    if (target) {
      showToast(`Deleted “${target.name}”.`, 'neutral');
    }
  };

  const handleExportSingle = (route: SavedRoute) => {
    const slug = route.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'route';
    exportRoutesToJsonFile([route], `coursecalc-${slug}.json`);
    showToast(`Exported “${route.name}”.`, 'success');
  };

  const handleExportAll = () => {
    if (routes.length === 0) {
      showToast('No saved routes to export yet.', 'error');
      return;
    }
    exportRoutesToJsonFile(routes);
    showToast(`Exported ${routes.length} ${routes.length === 1 ? 'route' : 'routes'} to JSON.`, 'success');
  };

  const handleTriggerImport = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const validation = parseImportJson(text);
      setImportModalState({
        open: true,
        fileName: file.name,
        validation,
      });
    } catch {
      showToast('Could not read the selected file.', 'error');
    }
  };

  const handleConfirmImport = (mode: 'merge' | 'replace') => {
    const incoming = importModalState.validation?.routes ?? [];
    if (incoming.length === 0) return;

    if (mode === 'replace') {
      setRoutes(incoming);
      if (draft.id && !incoming.some((r) => r.id === draft.id)) {
        setDraft((prev) => ({ ...prev, id: null }));
      }
      showToast(`Replaced library with ${incoming.length} imported ${incoming.length === 1 ? 'route' : 'routes'}.`, 'success');
    } else {
      setRoutes((prev) => {
        const existingIds = new Set(prev.map((r) => r.id));
        const normalized = incoming.map((r) =>
          existingIds.has(r.id) ? { ...r, id: createId() } : r
        );
        return [...normalized, ...prev];
      });
      showToast(`Imported ${incoming.length} ${incoming.length === 1 ? 'route' : 'routes'}.`, 'success');
    }

    setImportModalState({ open: false, fileName: '', validation: null });
  };

  return (
    <div className="min-h-screen bg-[#090C11] text-[#EDF2F7] flex flex-col">
      {/* Hidden JSON File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleFileChange}
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
      />

      {/* Top Header Bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#090C11]/95 backdrop-blur-sm border-b border-[#222B3A] px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpenMobile(true)}
            aria-label="Open saved routes"
            className="lg:hidden p-1.5 -ml-1.5 rounded-md text-[#94A3B8] hover:text-[#EDF2F7] hover:bg-[#161D29] transition-colors shrink-0"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
          <span className="text-base font-bold tracking-tight text-[#EDF2F7] whitespace-nowrap shrink-0">
            CourseCalc
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleTriggerImport}
            className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs font-medium text-[#CBD5E1] hover:text-[#EDF2F7] hover:bg-[#161D29] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Import JSON</span>
          </button>
          <button
            type="button"
            onClick={handleExportAll}
            disabled={routes.length === 0}
            className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs font-medium text-[#CBD5E1] hover:text-[#EDF2F7] hover:bg-[#161D29] disabled:opacity-40 disabled:hover:bg-transparent transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
          >
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={handleOpenSave}
            className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-md text-xs font-semibold bg-[#E5A93C] text-[#090C11] hover:bg-[#EEB854] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090C11]"
          >
            <Bookmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Save Route</span>
          </button>
        </div>
      </header>

      {/* Main Layout: Sidebar + Calculator Workspace */}
      <div className="flex flex-1 min-h-0">
        <SavedRoutesSidebar
          routes={routes}
          activeRouteId={draft.id}
          isOpenMobile={sidebarOpenMobile}
          onCloseMobile={() => setSidebarOpenMobile(false)}
          onLoadRoute={handleLoadRoute}
          onNewRoute={handleReset}
          onRenameRoute={handleRenameRoute}
          onDeleteRoute={handleDeleteRoute}
          onExportSingle={handleExportSingle}
          onTriggerImport={handleTriggerImport}
          onExportAll={handleExportAll}
        />

        <main className="flex-1 min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
          <div className="max-w-[1180px] mx-auto space-y-5">
            {/* Workspace Control Strip */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#222B3A]">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 min-w-0 flex-1">
                <input
                  type="text"
                  maxLength={80}
                  value={draft.name}
                  onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="Untitled Route"
                  aria-label="Active route name"
                  className="bg-transparent text-lg font-semibold text-[#EDF2F7] placeholder:text-[#64748B] focus:outline-none focus:border-b focus:border-[#E5A93C] min-w-[160px] max-w-full sm:w-auto truncate"
                />
                {activeSavedRoute ? (
                  <span className={`text-xs whitespace-nowrap ${isDirty ? 'text-[#E5A93C]' : 'text-[#64748B]'}`}>
                    {isDirty ? 'Unsaved changes' : 'Saved'}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {/* Decimal Precision Selector */}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#64748B] whitespace-nowrap">Decimals</span>
                  <div
                    role="radiogroup"
                    aria-label="Decimal precision"
                    className="flex items-center gap-0.5 p-0.5 bg-[#10151E] border border-[#222B3A] rounded-md"
                  >
                    {PRECISION_OPTIONS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        role="radio"
                        aria-checked={draft.decimals === p}
                        onClick={() => setDraft((prev) => ({ ...prev, decimals: p }))}
                        className={`w-7 h-7 text-xs font-mono tabular-nums rounded transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E5A93C] ${
                          draft.decimals === p
                            ? 'bg-[#1C2535] text-[#E5A93C] font-semibold'
                            : 'text-[#94A3B8] hover:text-[#EDF2F7]'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="h-5 w-px bg-[#222B3A] hidden sm:block" aria-hidden="true" />

                <button
                  type="button"
                  onClick={handleSwapEndpoints}
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-medium text-[#CBD5E1] hover:text-[#EDF2F7] hover:bg-[#161D29] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Swap A ↔ B</span>
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-medium text-[#94A3B8] hover:text-[#EDF2F7] hover:bg-[#161D29] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {/* Two-Column Console Grid (No Visualizer) */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-5">
                <InputsPanel
                  draft={draft}
                  result={result}
                  onUpdatePoint={handleUpdatePoint}
                  onUpdateStepDistance={handleUpdateStepDistance}
                  onUpdateAnchorMode={handleUpdateAnchorMode}
                  onToggleClamp={handleToggleClamp}
                  onSetCurrentFromOrigin={handleSetCurrentFromOrigin}
                  onSetCurrentFromNearest={() => {
                    if (result.nearestPoint) {
                      handleUsePointAsCurrent(result.nearestPoint, 'Nearest point (P)');
                    }
                  }}
                  onSetCurrentFromStep={() => {
                    if (result.stepPoint) {
                      handleUsePointAsCurrent(result.stepPoint, 'Next waypoint');
                    }
                  }}
                />
              </div>

              <div className="xl:col-span-7">
                <ResultsPanel
                  result={result}
                  anchorMode={draft.anchorMode}
                  clampToSegment={draft.clampToSegment}
                  decimals={draft.decimals}
                  onUsePointAsCurrent={handleUsePointAsCurrent}
                />
              </div>
            </div>

            {/* Quiet Utility Note */}
            <p className="text-xs text-[#64748B] pt-1">
              All calculations and saved routes stay local in your browser. Zero external requests.
            </p>
          </div>
        </main>
      </div>

      {/* Modals */}
      <SaveRouteModal
        isOpen={saveModalOpen}
        initialName={draft.name || activeSavedRoute?.name || ''}
        canOverwriteExisting={activeSavedRoute !== null}
        existingRouteName={activeSavedRoute?.name ?? null}
        onClose={() => setSaveModalOpen(false)}
        onSaveAsNew={handleSaveAsNew}
        onOverwriteExisting={handleOverwriteExisting}
      />

      <ImportJsonModal
        isOpen={importModalState.open}
        fileName={importModalState.fileName}
        validation={importModalState.validation}
        existingCount={routes.length}
        onClose={() => setImportModalState({ open: false, fileName: '', validation: null })}
        onMerge={() => handleConfirmImport('merge')}
        onReplace={() => handleConfirmImport('replace')}
      />

      {/* Non-blocking Toast */}
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg border text-xs font-medium bg-[#161D29] ${
            toast.tone === 'error'
              ? 'border-[#FB7185]/60 text-[#FB7185]'
              : toast.tone === 'success'
                ? 'border-[#34D399]/50 text-[#EDF2F7]'
                : 'border-[#222B3A] text-[#EDF2F7]'
          }`}
        >
          {toast.message}
        </div>
      ) : null}
    </div>
  );
}
