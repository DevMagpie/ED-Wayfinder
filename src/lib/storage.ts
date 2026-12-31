import type {
  AnchorMode,
  ImportValidationResult,
  RouteDraft,
  RouteExportPayload,
  SavedRoute,
  Vec3String,
} from '../types/route';
import { bdIsNegative, bdToString, parseBigDec } from './bigMath';
import { parseVec3Input, vec3ToExactStrings } from './vectorMath';

const STORAGE_KEY = 'coursecalc_routes_v1';
const DRAFT_KEY = 'coursecalc_active_draft_v1';

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `route-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createEmptyDraft(): RouteDraft {
  return {
    id: null,
    name: '',
    origin: { x: '', y: '', z: '' },
    destination: { x: '', y: '', z: '' },
    current: { x: '', y: '', z: '' },
    stepDistance: '100',
    anchorMode: 'nearest',
    clampToSegment: true,
    decimals: 2,
  };
}

export function savedRouteToDraft(route: SavedRoute): RouteDraft {
  return {
    id: route.id,
    name: route.name,
    origin: { ...route.origin },
    destination: { ...route.destination },
    current: { ...route.current },
    stepDistance: route.stepDistance,
    anchorMode: route.anchorMode,
    clampToSegment: route.clampToSegment,
    decimals: route.decimals,
  };
}

export function draftToSavedRoute(
  draft: RouteDraft,
  name: string,
  idOverride?: string | null
): SavedRoute | null {
  const origin = parseVec3Input(draft.origin);
  const destination = parseVec3Input(draft.destination);
  if (!origin || !destination) return null;

  const current = parseVec3Input(draft.current) ?? origin;
  const parsedStep = parseBigDec(draft.stepDistance);
  const stepDistance =
    parsedStep !== null && !bdIsNegative(parsedStep) ? bdToString(parsedStep) : '0';

  return {
    id: idOverride ?? draft.id ?? createId(),
    name: name.trim() || 'Untitled Route',
    origin: vec3ToExactStrings(origin),
    destination: vec3ToExactStrings(destination),
    current: vec3ToExactStrings(current),
    stepDistance,
    anchorMode: draft.anchorMode,
    clampToSegment: draft.clampToSegment,
    decimals: Math.min(4, Math.max(0, Math.round(draft.decimals))),
    updatedAt: new Date().toISOString(),
  };
}

export function loadSavedRoutes(): SavedRoute[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => validateSingleRoute(item))
      .filter((r): r is SavedRoute => r !== null);
  } catch {
    return [];
  }
}

export function persistSavedRoutes(routes: SavedRoute[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(routes));
  } catch {
    // Storage quota or privacy restriction; ignore silently while keeping session state alive
  }
}

export function loadActiveDraft(): RouteDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<RouteDraft>;
    if (!d || typeof d !== 'object') return null;

    const cleanVec = (v: unknown) => {
      if (!v || typeof v !== 'object') return { x: '', y: '', z: '' };
      const obj = v as Record<string, unknown>;
      return {
        x: typeof obj.x === 'string' ? obj.x : '',
        y: typeof obj.y === 'string' ? obj.y : '',
        z: typeof obj.z === 'string' ? obj.z : '',
      };
    };

    return {
      id: typeof d.id === 'string' ? d.id : null,
      name: typeof d.name === 'string' ? d.name : '',
      origin: cleanVec(d.origin),
      destination: cleanVec(d.destination),
      current: cleanVec(d.current),
      stepDistance: typeof d.stepDistance === 'string' ? d.stepDistance : '100',
      anchorMode: d.anchorMode === 'current' ? 'current' : 'nearest',
      clampToSegment: typeof d.clampToSegment === 'boolean' ? d.clampToSegment : true,
      decimals:
        typeof d.decimals === 'number' && Number.isFinite(d.decimals)
          ? Math.min(4, Math.max(0, Math.round(d.decimals)))
          : 2,
    };
  } catch {
    return null;
  }
}

export function persistActiveDraft(draft: RouteDraft): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage write errors
  }
}

/** Accept either an exact decimal string (v2) or a finite JSON number (legacy v1) and normalize via BigDec. */
function parseScalarToExactString(value: unknown): string | null {
  if (typeof value === 'string') {
    const parsed = parseBigDec(value);
    return parsed ? bdToString(parsed) : null;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    const parsed = parseBigDec(String(value));
    return parsed ? bdToString(parsed) : null;
  }
  return null;
}

function parseVec3String(value: unknown): Vec3String | null {
  if (!value || typeof value !== 'object') return null;
  const obj = value as Record<string, unknown>;
  const x = parseScalarToExactString(obj.x);
  const y = parseScalarToExactString(obj.y);
  const z = parseScalarToExactString(obj.z);
  if (x === null || y === null || z === null) return null;
  return { x, y, z };
}

function validateSingleRoute(raw: unknown): SavedRoute | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const origin = parseVec3String(obj.origin);
  const destination = parseVec3String(obj.destination);
  if (!origin || !destination) {
    return null;
  }

  const current = parseVec3String(obj.current) ?? { ...origin };

  const parsedStepStr = parseScalarToExactString(obj.stepDistance);
  const parsedStep = parsedStepStr !== null ? parseBigDec(parsedStepStr) : null;
  const stepDistance =
    parsedStep !== null && !bdIsNegative(parsedStep) ? bdToString(parsedStep) : '100';

  const anchorMode: AnchorMode = obj.anchorMode === 'current' ? 'current' : 'nearest';
  const clampToSegment = typeof obj.clampToSegment === 'boolean' ? obj.clampToSegment : true;
  const decimals =
    typeof obj.decimals === 'number' && Number.isFinite(obj.decimals)
      ? Math.min(4, Math.max(0, Math.round(obj.decimals)))
      : 2;

  const name =
    typeof obj.name === 'string' && obj.name.trim().length > 0
      ? obj.name.trim().slice(0, 80)
      : 'Imported Route';

  const id =
    typeof obj.id === 'string' && obj.id.trim().length > 0
      ? obj.id.trim()
      : createId();

  const updatedAt =
    typeof obj.updatedAt === 'string' && !Number.isNaN(Date.parse(obj.updatedAt))
      ? obj.updatedAt
      : new Date().toISOString();

  return {
    id,
    name,
    origin,
    destination,
    current,
    stepDistance,
    anchorMode,
    clampToSegment,
    decimals,
    updatedAt,
  };
}

export function parseImportJson(jsonText: string): ImportValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      routes: [],
      skippedCount: 0,
      errors: ['The selected file is not valid JSON.'],
    };
  }

  let candidateList: unknown[] = [];
  if (Array.isArray(parsed)) {
    candidateList = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.routes)) {
      candidateList = obj.routes;
    } else if (obj.origin && obj.destination) {
      candidateList = [obj];
    } else {
      return {
        routes: [],
        skippedCount: 0,
        errors: ['JSON does not match CourseCalc route format (missing "routes" array or origin/destination coordinates).'],
      };
    }
  } else {
    return {
      routes: [],
      skippedCount: 0,
      errors: ['JSON root must be an object or array of routes.'],
    };
  }

  const routes: SavedRoute[] = [];
  const errors: string[] = [];
  let skippedCount = 0;

  candidateList.forEach((item, index) => {
    const valid = validateSingleRoute(item);
    if (valid) {
      routes.push(valid);
    } else {
      skippedCount += 1;
      if (errors.length < 5) {
        errors.push(`Entry #${index + 1} skipped: invalid or missing origin/destination coordinates.`);
      }
    }
  });

  if (candidateList.length === 0) {
    errors.push('No routes were found in the JSON file.');
  }

  return { routes, skippedCount, errors };
}

export function exportRoutesToJsonFile(routes: SavedRoute[], filename?: string): void {
  const payload: RouteExportPayload = {
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    routes,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = filename ?? `coursecalc-routes-${dateStamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
