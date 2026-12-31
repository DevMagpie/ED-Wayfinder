import type { BigDec } from '../lib/bigMath';

export type Axis = 'x' | 'y' | 'z';

export interface Vec3 {
  x: BigDec;
  y: BigDec;
  z: BigDec;
}

export interface Vec3String {
  x: string;
  y: string;
  z: string;
}

export interface Vec3Input {
  x: string;
  y: string;
  z: string;
}

export type AnchorMode = 'nearest' | 'current';

export type SegmentPosition =
  | 'on_segment'
  | 'before_origin'
  | 'past_destination';

export type StepStatus =
  | 'normal'
  | 'zero_step'
  | 'clamped_origin'
  | 'clamped_destination'
  | 'already_at_destination'
  | 'past_destination_unclamped';

/**
 * Saved route coordinates and step distance are stored as exact decimal strings
 * so BigInt precision survives localStorage and JSON export/import with zero float loss.
 */
export interface SavedRoute {
  id: string;
  name: string;
  origin: Vec3String;
  destination: Vec3String;
  current: Vec3String;
  stepDistance: string;
  anchorMode: AnchorMode;
  clampToSegment: boolean;
  decimals: number;
  updatedAt: string;
}

export interface RouteDraft {
  id: string | null;
  name: string;
  origin: Vec3Input;
  destination: Vec3Input;
  current: Vec3Input;
  stepDistance: string;
  anchorMode: AnchorMode;
  clampToSegment: boolean;
  decimals: number;
}

export interface RouteExportPayload {
  schemaVersion: 2;
  exportedAt: string;
  routes: SavedRoute[];
}

export interface RouteCalculationResult {
  hasRoute: boolean;
  hasCurrent: boolean;
  hasStepDistance: boolean;
  isZeroLengthRoute: boolean;
  isNegativeStep: boolean;
  routeDistance: BigDec | null;
  routeDirection: Vec3 | null;
  rawT: BigDec | null;
  activeT: BigDec | null;
  clampedT: BigDec | null;
  segmentPosition: SegmentPosition | null;
  nearestPoint: Vec3 | null;
  deviationDistance: BigDec | null;
  distanceOriginToNearest: BigDec | null;
  distanceNearestToDest: BigDec | null;
  distanceCurrentToDest: BigDec | null;
  progressPercent: BigDec | null;
  stepPoint: Vec3 | null;
  stepStatus: StepStatus | null;
  distanceCurrentToStep: BigDec | null;
  distanceNearestToStep: BigDec | null;
  distanceStepToDest: BigDec | null;
  deltaCurrentToStep: Vec3 | null;
  deltaCurrentToNearest: Vec3 | null;
  deltaCurrentToDest: Vec3 | null;
}

export interface ImportValidationResult {
  routes: SavedRoute[];
  skippedCount: number;
  errors: string[];
}
