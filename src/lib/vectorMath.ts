import type {
  AnchorMode,
  RouteCalculationResult,
  SegmentPosition,
  StepStatus,
  Vec3,
  Vec3Input,
  Vec3String,
} from '../types/route';
import {
  type BigDec,
  INPUT_PROMOTE_SCALE,
  ONE,
  WORK_SCALE,
  ZERO,
  bdAdd,
  bdCompare,
  bdDiv,
  bdEq,
  bdFormatFixed,
  bdFormatPlain,
  bdFormatSignedFixed,
  bdFromBigInt,
  bdIsNegative,
  bdIsZero,
  bdMul,
  bdSqrt,
  bdSub,
  bdToString,
  parseBigDec,
} from './bigMath';

const HUNDRED = bdFromBigInt(100n);

export function parseBigNumber(raw: string): BigDec | null {
  return parseBigDec(raw);
}

export function parseVec3Input(input: Vec3Input): Vec3 | null {
  const x = parseBigDec(input.x);
  const y = parseBigDec(input.y);
  const z = parseBigDec(input.z);
  if (x === null || y === null || z === null) {
    return null;
  }
  return { x, y, z };
}

export function vec3ToInput(v: Vec3): Vec3Input {
  return {
    x: bdToString(v.x, INPUT_PROMOTE_SCALE),
    y: bdToString(v.y, INPUT_PROMOTE_SCALE),
    z: bdToString(v.z, INPUT_PROMOTE_SCALE),
  };
}

export function vec3ToExactStrings(v: Vec3): Vec3String {
  return {
    x: bdToString(v.x),
    y: bdToString(v.y),
    z: bdToString(v.z),
  };
}

export function formatFixed(value: BigDec, decimals: number): string {
  return bdFormatFixed(value, decimals);
}

export function formatSignedFixed(value: BigDec, decimals: number): string {
  return bdFormatSignedFixed(value, decimals);
}

export function formatPlainCoord(value: BigDec, decimals: number): string {
  return bdFormatPlain(value, decimals);
}

export function subtract(a: Vec3, b: Vec3): Vec3 {
  return {
    x: bdSub(a.x, b.x),
    y: bdSub(a.y, b.y),
    z: bdSub(a.z, b.z),
  };
}

export function add(a: Vec3, b: Vec3): Vec3 {
  return {
    x: bdAdd(a.x, b.x),
    y: bdAdd(a.y, b.y),
    z: bdAdd(a.z, b.z),
  };
}

export function scaleVec(v: Vec3, s: BigDec): Vec3 {
  return {
    x: bdMul(v.x, s),
    y: bdMul(v.y, s),
    z: bdMul(v.z, s),
  };
}

export function dot(a: Vec3, b: Vec3): BigDec {
  return bdAdd(bdAdd(bdMul(a.x, b.x), bdMul(a.y, b.y)), bdMul(a.z, b.z));
}

export function magnitudeSq(v: Vec3): BigDec {
  return dot(v, v);
}

export function magnitude(v: Vec3, outScale: number = WORK_SCALE): BigDec {
  return bdSqrt(magnitudeSq(v), outScale);
}

export function distance(a: Vec3, b: Vec3, outScale: number = WORK_SCALE): BigDec {
  return magnitude(subtract(b, a), outScale);
}

export function distanceFromStrings(
  a: Vec3String,
  b: Vec3String,
  outScale: number = WORK_SCALE
): BigDec | null {
  const va = parseVec3Input(a);
  const vb = parseVec3Input(b);
  if (!va || !vb) return null;
  return distance(va, vb, outScale);
}

function clampT(value: BigDec): BigDec {
  if (bdCompare(value, ZERO) < 0) return ZERO;
  if (bdCompare(value, ONE) > 0) return ONE;
  return value;
}

export function vec3Equal(a: Vec3, b: Vec3): boolean {
  return bdEq(a.x, b.x) && bdEq(a.y, b.y) && bdEq(a.z, b.z);
}

export function computeRoute(params: {
  origin: Vec3 | null;
  destination: Vec3 | null;
  current: Vec3 | null;
  stepDistance: BigDec | null;
  anchorMode: AnchorMode;
  clampToSegment: boolean;
}): RouteCalculationResult {
  const { origin, destination, current, stepDistance, anchorMode, clampToSegment } = params;

  const empty: RouteCalculationResult = {
    hasRoute: false,
    hasCurrent: current !== null,
    hasStepDistance: stepDistance !== null,
    isZeroLengthRoute: false,
    isNegativeStep: stepDistance !== null && bdIsNegative(stepDistance),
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

  // Exact BigInt vector subtraction & squared length (zero rounding error)
  const routeVec = subtract(destination, origin);
  const routeLenSq = magnitudeSq(routeVec);

  if (bdIsZero(routeLenSq)) {
    const directToDest = current ? distance(current, destination) : null;
    return {
      ...empty,
      hasRoute: true,
      isZeroLengthRoute: true,
      routeDistance: ZERO,
      distanceCurrentToDest: directToDest,
      deltaCurrentToDest: current ? subtract(destination, current) : null,
    };
  }

  const routeDistance = bdSqrt(routeLenSq, WORK_SCALE);
  const routeDirection: Vec3 = {
    x: bdDiv(routeVec.x, routeDistance, WORK_SCALE),
    y: bdDiv(routeVec.y, routeDistance, WORK_SCALE),
    z: bdDiv(routeVec.z, routeDistance, WORK_SCALE),
  };

  if (!current) {
    return {
      ...empty,
      hasRoute: true,
      routeDistance,
      routeDirection,
    };
  }

  // Exact BigInt dot product for projection parameter classification (no float epsilon needed)
  const originToCurrent = subtract(current, origin);
  const dotCA = dot(originToCurrent, routeVec);
  const rawT = bdDiv(dotCA, routeLenSq, WORK_SCALE);
  const clampedT = clampT(rawT);
  const activeT = clampToSegment ? clampedT : rawT;

  let segmentPosition: SegmentPosition = 'on_segment';
  if (bdCompare(dotCA, ZERO) < 0) {
    segmentPosition = 'before_origin';
  } else if (bdCompare(dotCA, routeLenSq) > 0) {
    segmentPosition = 'past_destination';
  }

  // Compute nearest point with a single division by routeLenSq (exact endpoints when clamped)
  let nearestPoint: Vec3;
  let activeDot: BigDec;
  if (clampToSegment && segmentPosition === 'before_origin') {
    nearestPoint = { x: origin.x, y: origin.y, z: origin.z };
    activeDot = ZERO;
  } else if (clampToSegment && segmentPosition === 'past_destination') {
    nearestPoint = { x: destination.x, y: destination.y, z: destination.z };
    activeDot = routeLenSq;
  } else {
    nearestPoint = {
      x: bdAdd(origin.x, bdDiv(bdMul(dotCA, routeVec.x), routeLenSq, WORK_SCALE)),
      y: bdAdd(origin.y, bdDiv(bdMul(dotCA, routeVec.y), routeLenSq, WORK_SCALE)),
      z: bdAdd(origin.z, bdDiv(bdMul(dotCA, routeVec.z), routeLenSq, WORK_SCALE)),
    };
    activeDot = dotCA;
  }

  const deviationDistance = distance(current, nearestPoint, WORK_SCALE);
  const distanceOriginToNearest = bdIsZero(activeDot)
    ? ZERO
    : bdEq(activeDot, routeLenSq)
      ? routeDistance
      : bdDiv(activeDot, routeDistance, WORK_SCALE);

  const distanceNearestToDest = clampToSegment
    ? bdIsZero(activeDot)
      ? routeDistance
      : bdEq(activeDot, routeLenSq)
        ? ZERO
        : bdSub(routeDistance, distanceOriginToNearest)
    : distance(nearestPoint, destination, WORK_SCALE);

  const deltaCurrentToDest = subtract(destination, current);
  const currentToDestLenSq = magnitudeSq(deltaCurrentToDest);
  const distanceCurrentToDest = bdSqrt(currentToDestLenSq, WORK_SCALE);

  const progressPercent = bdDiv(bdMul(activeDot, HUNDRED), routeLenSq, WORK_SCALE);
  const deltaCurrentToNearest = subtract(nearestPoint, current);

  let stepPoint: Vec3 | null = null;
  let stepStatus: StepStatus | null = null;
  let distanceCurrentToStep: BigDec | null = null;
  let distanceNearestToStep: BigDec | null = null;
  let distanceStepToDest: BigDec | null = null;
  let deltaCurrentToStep: Vec3 | null = null;

  if (stepDistance !== null && !bdIsNegative(stepDistance)) {
    if (anchorMode === 'nearest') {
      if (bdIsZero(stepDistance)) {
        stepPoint = { ...nearestPoint };
        stepStatus =
          segmentPosition === 'before_origin' && clampToSegment
            ? 'clamped_origin'
            : segmentPosition === 'past_destination' && clampToSegment
              ? 'clamped_destination'
              : 'zero_step';
      } else {
        // Combine projection & step numerator before dividing once by routeLenSq
        const combinedNum = bdAdd(activeDot, bdMul(stepDistance, routeDistance));
        const cmpEnd = bdCompare(combinedNum, routeLenSq);

        if (clampToSegment && cmpEnd >= 0) {
          stepPoint = { x: destination.x, y: destination.y, z: destination.z };
          stepStatus =
            bdCompare(activeDot, routeLenSq) >= 0
              ? 'already_at_destination'
              : 'clamped_destination';
        } else {
          stepPoint = {
            x: bdAdd(origin.x, bdDiv(bdMul(combinedNum, routeVec.x), routeLenSq, WORK_SCALE)),
            y: bdAdd(origin.y, bdDiv(bdMul(combinedNum, routeVec.y), routeLenSq, WORK_SCALE)),
            z: bdAdd(origin.z, bdDiv(bdMul(combinedNum, routeVec.z), routeLenSq, WORK_SCALE)),
          };
          stepStatus = cmpEnd > 0 ? 'past_destination_unclamped' : 'normal';
        }
      }
    } else {
      // Anchor mode: 'current' — move from Current Position directly toward Destination B
      if (bdIsZero(currentToDestLenSq)) {
        stepPoint = { x: destination.x, y: destination.y, z: destination.z };
        stepStatus = 'already_at_destination';
      } else if (bdIsZero(stepDistance)) {
        stepPoint = { x: current.x, y: current.y, z: current.z };
        stepStatus = 'zero_step';
      } else {
        // Exact squared comparison avoids any sqrt rounding when deciding clamp
        const stepSq = bdMul(stepDistance, stepDistance);
        const cmpDist = bdCompare(stepSq, currentToDestLenSq);

        if (clampToSegment && cmpDist >= 0) {
          stepPoint = { x: destination.x, y: destination.y, z: destination.z };
          stepStatus = 'clamped_destination';
        } else {
          stepPoint = {
            x: bdAdd(
              current.x,
              bdDiv(bdMul(stepDistance, deltaCurrentToDest.x), distanceCurrentToDest, WORK_SCALE)
            ),
            y: bdAdd(
              current.y,
              bdDiv(bdMul(stepDistance, deltaCurrentToDest.y), distanceCurrentToDest, WORK_SCALE)
            ),
            z: bdAdd(
              current.z,
              bdDiv(bdMul(stepDistance, deltaCurrentToDest.z), distanceCurrentToDest, WORK_SCALE)
            ),
          };
          stepStatus = cmpDist > 0 ? 'past_destination_unclamped' : 'normal';
        }
      }
    }

    if (stepPoint) {
      distanceCurrentToStep = distance(current, stepPoint, WORK_SCALE);
      distanceNearestToStep = distance(nearestPoint, stepPoint, WORK_SCALE);
      distanceStepToDest = distance(stepPoint, destination, WORK_SCALE);
      deltaCurrentToStep = subtract(stepPoint, current);
    }
  }

  return {
    hasRoute: true,
    hasCurrent: true,
    hasStepDistance: stepDistance !== null,
    isZeroLengthRoute: false,
    isNegativeStep: stepDistance !== null && bdIsNegative(stepDistance),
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
