export type Axis = 'x' | 'y' | 'z';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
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

export interface SavedRoute {
  id: string;
  name: string;
  origin: Vec3;
  destination: Vec3;
  current: Vec3;
  stepDistance: number;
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
  schemaVersion: 1;
  exportedAt: string;
  routes: SavedRoute[];
}

export interface RouteCalculationResult {
  hasRoute: boolean;
  hasCurrent: boolean;
  hasStepDistance: boolean;
  isZeroLengthRoute: boolean;
  isNegativeStep: boolean;
  routeDistance: number | null;
  routeDirection: Vec3 | null;
  rawT: number | null;
  activeT: number | null;
  clampedT: number | null;
  segmentPosition: SegmentPosition | null;
  nearestPoint: Vec3 | null;
  deviationDistance: number | null;
  distanceOriginToNearest: number | null;
  distanceNearestToDest: number | null;
  distanceCurrentToDest: number | null;
  progressPercent: number | null;
  stepPoint: Vec3 | null;
  stepStatus: StepStatus | null;
  distanceCurrentToStep: number | null;
  distanceNearestToStep: number | null;
  distanceStepToDest: number | null;
  deltaCurrentToStep: Vec3 | null;
  deltaCurrentToNearest: Vec3 | null;
  deltaCurrentToDest: Vec3 | null;
}

export interface ImportValidationResult {
  routes: SavedRoute[];
  skippedCount: number;
  errors: string[];
}
