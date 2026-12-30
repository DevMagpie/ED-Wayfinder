import type {
  AnchorMode,
  RouteCalculationResult,
  SegmentPosition,
  StepStatus,
  Vec3,
  Vec3Input,
} from '../types/route';

const EPSILON = 1e-12;

export function parseFiniteNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed === '-' || trimmed === '+' || trimmed === '.' || trimmed === '-.' || trimmed === '+.') {
    return null;
  }
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export function parseVec3Input(input: Vec3Input): Vec3 | null {
  const x = parseFiniteNumber(input.x);
  const y = parseFiniteNumber(input.y);
  const z = parseFiniteNumber(input.z);
  if (x === null || y === null || z === null) {
    return null;
  }
  return { x, y, z };
}

export function vec3ToInput(v: Vec3): Vec3Input {
  return {
    x: formatRawNumber(v.x),
    y: formatRawNumber(v.y),
    z: formatRawNumber(v.z),
  };
}

export function formatRawNumber(value: number): string {
  const normalized = normalizeZero(value);
  if (!Number.isFinite(normalized)) return '';
  // Avoid floating noise when promoting calculated coordinates back into inputs
  const rounded = Number(normalized.toPrecision(10));
  return String(normalizeZero(rounded));
}

export function normalizeZero(value: number): number {
  return Math.abs(value) < EPSILON ? 0 : value;
}

export function formatFixed(value: number, decimals: number): string {
  const safeDecimals = Math.min(4, Math.max(0, Math.round(decimals)));
  const normalized = normalizeZero(value);
  const formatted = normalized.toLocaleString('en-US', {
    minimumFractionDigits: safeDecimals,
    maximumFractionDigits: safeDecimals,
  });
  // Guard against "-0.00" after rounding
  const stripped = formatted.replace(/^-/, '');
  return /^0(\.0+)?$/.test(stripped.replace(/,/g, '')) ? stripped : formatted;
}

export function formatSignedFixed(value: number, decimals: number): string {
  const safeDecimals = Math.min(4, Math.max(0, Math.round(decimals)));
  const normalized = normalizeZero(value);
  const abs = Math.abs(normalized);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: safeDecimals,
    maximumFractionDigits: safeDecimals,
  });
  if (/^0(\.0+)?$/.test(formatted.replace(/,/g, ''))) {
    return formatted;
  }
  return normalized > 0 ? `+${formatted}` : `-${formatted}`;
}

export function formatPlainCoord(value: number, decimals: number): string {
  const safeDecimals = Math.min(4, Math.max(0, Math.round(decimals)));
  const normalized = normalizeZero(value);
  const fixed = normalized.toFixed(safeDecimals);
  return /^-[0.]+$/.test(fixed) ? fixed.slice(1) : fixed;
}

export function subtract(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function scale(v: Vec3, s: number): Vec3 {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

export function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function magnitude(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

export function distance(a: Vec3, b: Vec3): number {
  return Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function computeRoute(params: {
  origin: Vec3 | null;
  destination: Vec3 | null;
  current: Vec3 | null;
  stepDistance: number | null;
  anchorMode: AnchorMode;
  clampToSegment: boolean;
}): RouteCalculationResult {
  const { origin, destination, current, stepDistance, anchorMode, clampToSegment } = params;

  const empty: RouteCalculationResult = {
    hasRoute: false,
    hasCurrent: current !== null,
    hasStepDistance: stepDistance !== null,
    isZeroLengthRoute: false,
    isNegativeStep: stepDistance !== null && stepDistance < 0,
    routeDistance: null,
    routeDirection: null,
    rawT: null,
    activeT: null,
    clampedT: null,
    segmentPosition: null,
    nearestPoint: null,
    deviationDistance: null,
    distanceOriginToNearest: null,
    distanceNearestToDest: null,
    distanceCurrentToDest: null,
    progressPercent: null,
    stepPoint: null,
    stepStatus: null,
    distanceCurrentToStep: null,
    distanceNearestToStep: null,
    distanceStepToDest: null,
    deltaCurrentToStep: null,
    deltaCurrentToNearest: null,
    deltaCurrentToDest: null,
  };

  if (!origin || !destination) {
    return empty;
  }

  const routeVec = subtract(destination, origin);
  const routeDistance = magnitude(routeVec);

  if (routeDistance <= EPSILON) {
    const directToDest = current ? distance(current, destination) : null;
    return {
      ...empty,
      hasRoute: true,
      isZeroLengthRoute: true,
      routeDistance: 0,
      distanceCurrentToDest: directToDest,
      deltaCurrentToDest: current ? subtract(destination, current) : null,
    };
  }

  const routeDirection = scale(routeVec, 1 / routeDistance);

  if (!current) {
    return {
      ...empty,
      hasRoute: true,
      routeDistance,
      routeDirection,
    };
  }

  const originToCurrent = subtract(current, origin);
  const rawT = dot(originToCurrent, routeVec) / (routeDistance * routeDistance);
  const clampedT = clamp(rawT, 0, 1);
  const activeT = clampToSegment ? clampedT : rawT;

  let segmentPosition: SegmentPosition = 'on_segment';
  if (rawT < -EPSILON) {
    segmentPosition = 'before_origin';
  } else if (rawT > 1 + EPSILON) {
    segmentPosition = 'past_destination';
  }

  const nearestPoint = add(origin, scale(routeVec, activeT));
  const deviationDistance = distance(current, nearestPoint);
  const distanceOriginToNearest = activeT * routeDistance;
  const distanceNearestToDest = clampToSegment
    ? (1 - activeT) * routeDistance
    : distance(nearestPoint, destination);
  const distanceCurrentToDest = distance(current, destination);
  const progressPercent = (clampToSegment ? clampedT : rawT) * 100;
  const deltaCurrentToNearest = subtract(nearestPoint, current);
  const deltaCurrentToDest = subtract(destination, current);

  let stepPoint: Vec3 | null = null;
  let stepStatus: StepStatus | null = null;
  let distanceCurrentToStep: number | null = null;
  let distanceNearestToStep: number | null = null;
  let distanceStepToDest: number | null = null;
  let deltaCurrentToStep: Vec3 | null = null;

  if (stepDistance !== null && stepDistance >= 0) {
    if (anchorMode === 'nearest') {
      const targetT = activeT + stepDistance / routeDistance;
      if (stepDistance <= EPSILON) {
        stepPoint = { ...nearestPoint };
        stepStatus =
          segmentPosition === 'before_origin' && clampToSegment
            ? 'clamped_origin'
            : segmentPosition === 'past_destination' && clampToSegment
              ? 'clamped_destination'
              : 'zero_step';
      } else if (clampToSegment && targetT >= 1 - EPSILON) {
        stepPoint = { ...destination };
        stepStatus = activeT >= 1 - EPSILON ? 'already_at_destination' : 'clamped_destination';
      } else {
        stepPoint = add(origin, scale(routeVec, targetT));
        if (targetT > 1 + EPSILON) {
          stepStatus = 'past_destination_unclamped';
        } else {
          stepStatus = 'normal';
        }
      }
    } else {
      // Anchor mode: 'current' — move from Current Position directly toward Destination B
      if (distanceCurrentToDest <= EPSILON) {
        stepPoint = { ...destination };
        stepStatus = 'already_at_destination';
      } else if (stepDistance <= EPSILON) {
        stepPoint = { ...current };
        stepStatus = 'zero_step';
      } else if (clampToSegment && stepDistance >= distanceCurrentToDest - EPSILON) {
        stepPoint = { ...destination };
        stepStatus = 'clamped_destination';
      } else {
        const directDir = scale(deltaCurrentToDest, 1 / distanceCurrentToDest);
        stepPoint = add(current, scale(directDir, stepDistance));
        if (stepDistance > distanceCurrentToDest + EPSILON) {
          stepStatus = 'past_destination_unclamped';
        } else {
          stepStatus = 'normal';
        }
      }
    }

    if (stepPoint) {
      distanceCurrentToStep = distance(current, stepPoint);
      distanceNearestToStep = distance(nearestPoint, stepPoint);
      distanceStepToDest = distance(stepPoint, destination);
      deltaCurrentToStep = subtract(stepPoint, current);
    }
  }

  return {
    hasRoute: true,
    hasCurrent: true,
    hasStepDistance: stepDistance !== null,
    isZeroLengthRoute: false,
    isNegativeStep: stepDistance !== null && stepDistance < 0,
    routeDistance,
    routeDirection,
    rawT,
    activeT,
    clampedT,
    segmentPosition,
    nearestPoint,
    deviationDistance,
    distanceOriginToNearest,
    distanceNearestToDest,
    distanceCurrentToDest,
    progressPercent,
    stepPoint,
    stepStatus,
    distanceCurrentToStep,
    distanceNearestToStep,
    distanceStepToDest,
    deltaCurrentToStep,
    deltaCurrentToNearest,
    deltaCurrentToDest,
  };
}

export function vec3Equal(a: Vec3, b: Vec3): boolean {
  return (
    Math.abs(a.x - b.x) < EPSILON &&
    Math.abs(a.y - b.y) < EPSILON &&
    Math.abs(a.z - b.z) < EPSILON
  );
}
