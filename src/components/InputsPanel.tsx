import { RotateCcw } from 'lucide-react';
import type { AnchorMode, Axis, RouteCalculationResult, RouteDraft, Vec3Input } from '../types/route';
import {
  INPUT_PROMOTE_SCALE,
  ZERO,
  bdAbs,
  bdCompare,
  bdDiv,
  bdFromBigInt,
  bdIsNegative,
  bdMul,
  bdToString,
  parseBigDec,
} from '../lib/bigMath';

interface InputsPanelProps {
  draft: RouteDraft;
  result: RouteCalculationResult;
  onUpdatePoint: (pointKey: 'origin' | 'destination' | 'current', axis: Axis, value: string) => void;
  onUpdateStepDistance: (value: string) => void;
  onUpdateAnchorMode: (mode: AnchorMode) => void;
  onToggleClamp: (clamp: boolean) => void;
  onSetCurrentFromOrigin: () => void;
  onSetCurrentFromNearest: () => void;
  onSetCurrentFromStep: () => void;
}

const AXES: Axis[] = ['x', 'y', 'z'];
const TWO = bdFromBigInt(2n);
const DEFAULT_STEP = bdFromBigInt(100n);

function sanitizeNumericInput(raw: string): string {
  // Allow digits, leading/exponent signs, decimal point, and scientific notation
  return raw.replace(/[^0-9eE.+-]/g, '');
}

interface CoordRowProps {
  groupId: string;
  title: string;
  subtitle: string;
  value: Vec3Input;
  onChange: (axis: Axis, value: string) => void;
  actions?: React.ReactNode;
}

function CoordGroup({ groupId, title, subtitle, value, onChange, actions }: CoordRowProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-[#EDF2F7] tracking-wide whitespace-nowrap">
            {title}
          </h2>
          <span className="text-xs text-[#94A3B8] truncate">{subtitle}</span>
        </div>
        {actions ? <div className="flex items-center gap-3 shrink-0">{actions}</div> : null}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {AXES.map((axis) => {
          const fieldId = `${groupId}-${axis}`;
          const raw = value[axis];
          const isInvalid = raw.trim() !== '' && parseBigDec(raw) === null && !/^[-+]?\.?$/.test(raw.trim());

          return (
            <label
              key={axis}
              htmlFor={fieldId}
              className={`group flex items-center bg-[#090C11] border rounded-lg px-3 h-11 transition-colors duration-150 focus-within:border-[#E5A93C] ${
                isInvalid ? 'border-[#FB7185]/70' : 'border-[#222B3A] hover:border-[#334155]'
              }`}
            >
              <span className="text-xs font-mono font-semibold text-[#94A3B8] group-focus-within:text-[#E5A93C] uppercase select-none mr-2.5 shrink-0">
                {axis}
              </span>
              <input
                id={fieldId}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                spellCheck={false}
                placeholder="0"
                value={raw}
                onChange={(e) => onChange(axis, sanitizeNumericInput(e.target.value))}
                className="w-full min-w-0 bg-transparent text-sm font-mono tabular-nums text-[#EDF2F7] placeholder:text-[#475569] focus:outline-none text-right"
              />
            </label>
          );
        })}
      </div>
    </div>
  );
}

export function InputsPanel({
  draft,
  result,
  onUpdatePoint,
  onUpdateStepDistance,
  onUpdateAnchorMode,
  onToggleClamp,
  onSetCurrentFromOrigin,
  onSetCurrentFromNearest,
  onSetCurrentFromStep,
}: InputsPanelProps) {
  const stepValue = parseBigDec(draft.stepDistance);
  const hasNegativeStep = stepValue !== null && bdIsNegative(stepValue);

  const halveStep = () => {
    const base = stepValue !== null && bdCompare(stepValue, ZERO) > 0 ? stepValue : DEFAULT_STEP;
    const next = bdDiv(base, TWO, Math.max(base.scale + 1, INPUT_PROMOTE_SCALE));
    onUpdateStepDistance(bdToString(next));
  };

  const doubleStep = () => {
    const base = stepValue !== null && bdCompare(stepValue, ZERO) > 0 ? stepValue : DEFAULT_STEP;
    const next = bdMul(base, TWO);
    onUpdateStepDistance(bdToString(next));
  };

  const setMidpointStep = () => {
    if (!result.distanceCurrentToDest) return;
    const next = bdDiv(result.distanceCurrentToDest, TWO, INPUT_PROMOTE_SCALE);
    onUpdateStepDistance(bdToString(next));
  };

  return (
    <section
      aria-label="Route Coordinates and Step Parameters"
      className="bg-[#10151E] border border-[#222B3A] rounded-xl p-5 sm:p-6 space-y-6"
    >
      <CoordGroup
        groupId="origin"
        title="Origin (A)"
        subtitle="Route start point"
        value={draft.origin}
        onChange={(axis, val) => onUpdatePoint('origin', axis, val)}
      />

      <div className="border-t border-[#222B3A]" />

      <CoordGroup
        groupId="destination"
        title="Destination (B)"
        subtitle="Route end point"
        value={draft.destination}
        onChange={(axis, val) => onUpdatePoint('destination', axis, val)}
      />

      <div className="border-t border-[#222B3A]" />

      <CoordGroup
        groupId="current"
        title="Current Position (C)"
        subtitle="Reference point"
        value={draft.current}
        onChange={(axis, val) => onUpdatePoint('current', axis, val)}
        actions={
          <>
            {result.hasRoute && !result.isZeroLengthRoute ? (
              <button
                type="button"
                onClick={onSetCurrentFromOrigin}
                className="text-xs font-medium text-[#94A3B8] hover:text-[#EDF2F7] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:underline"
              >
                Use A
              </button>
            ) : null}
            {result.nearestPoint ? (
              <button
                type="button"
                onClick={onSetCurrentFromNearest}
                className="text-xs font-medium text-[#94A3B8] hover:text-[#EDF2F7] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:underline"
              >
                Use Nearest
              </button>
            ) : null}
            {result.stepPoint ? (
              <button
                type="button"
                onClick={onSetCurrentFromStep}
                className="text-xs font-medium text-[#E5A93C] hover:text-[#EEB854] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:underline"
              >
                Use Next
              </button>
            ) : null}
          </>
        }
      />

      <div className="border-t border-[#222B3A]" />

      {/* Step-Ahead Controls */}
      <div className="space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#EDF2F7] tracking-wide whitespace-nowrap">
            Step-Ahead Distance
          </h2>
          <span className="text-xs text-[#94A3B8]">Generic units</span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <label
            htmlFor="step-distance-input"
            className={`flex-1 flex items-center bg-[#090C11] border rounded-lg px-3 h-11 transition-colors duration-150 focus-within:border-[#E5A93C] ${
              hasNegativeStep ? 'border-[#FB7185]/70' : 'border-[#222B3A] hover:border-[#334155]'
            }`}
          >
            <span className="text-xs font-mono font-medium text-[#94A3B8] select-none mr-2.5 shrink-0">
              Dist
            </span>
            <input
              id="step-distance-input"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              placeholder="100"
              value={draft.stepDistance}
              onChange={(e) => onUpdateStepDistance(sanitizeNumericInput(e.target.value))}
              className="w-full min-w-0 bg-transparent text-sm font-mono tabular-nums text-[#EDF2F7] placeholder:text-[#475569] focus:outline-none text-right"
            />
          </label>

          <div className="flex items-center gap-1 p-1 bg-[#090C11] border border-[#222B3A] rounded-lg shrink-0">
            <button
              type="button"
              onClick={halveStep}
              aria-label="Halve step distance"
              className="px-2.5 h-9 text-xs font-mono font-medium text-[#94A3B8] hover:text-[#EDF2F7] hover:bg-[#161D29] rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E5A93C]"
            >
              ÷2
            </button>
            <button
              type="button"
              onClick={doubleStep}
              aria-label="Double step distance"
              className="px-2.5 h-9 text-xs font-mono font-medium text-[#94A3B8] hover:text-[#EDF2F7] hover:bg-[#161D29] rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E5A93C]"
            >
              ×2
            </button>
            {result.distanceCurrentToDest !== null && bdCompare(result.distanceCurrentToDest, ZERO) > 0 ? (
              <button
                type="button"
                onClick={setMidpointStep}
                aria-label="Set step distance to half of remaining direct distance"
                className="px-2.5 h-9 text-xs font-medium text-[#94A3B8] hover:text-[#EDF2F7] hover:bg-[#161D29] rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E5A93C]"
              >
                Midpoint
              </button>
            ) : null}
          </div>
        </div>

        {hasNegativeStep && stepValue ? (
          <p className="text-xs text-[#FB7185] flex items-center gap-1.5">
            <span>Enter a zero or positive distance to project forward toward Destination (B).</span>
            <button
              type="button"
              onClick={() => onUpdateStepDistance(bdToString(bdAbs(stepValue)))}
              className="inline-flex items-center gap-1 text-[#EDF2F7] underline hover:text-[#E5A93C] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              Make positive
            </button>
          </p>
        ) : null}

        {/* Anchor Mode Toggle */}
        <div className="space-y-2 pt-1">
          <span className="block text-xs font-medium text-[#94A3B8]">
            Measure step distance from
          </span>
          <div
            role="radiogroup"
            aria-label="Step-ahead anchor mode"
            className="grid grid-cols-1 sm:grid-cols-2 gap-1 p-1 bg-[#090C11] border border-[#222B3A] rounded-lg"
          >
            <button
              type="button"
              role="radio"
              aria-checked={draft.anchorMode === 'nearest'}
              onClick={() => onUpdateAnchorMode('nearest')}
              className={`h-9 px-3 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] ${
                draft.anchorMode === 'nearest'
                  ? 'bg-[#1C2535] text-[#E5A93C] font-semibold'
                  : 'text-[#94A3B8] hover:text-[#EDF2F7]'
              }`}
            >
              Nearest Point on Line
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={draft.anchorMode === 'current'}
              onClick={() => onUpdateAnchorMode('current')}
              className={`h-9 px-3 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] ${
                draft.anchorMode === 'current'
                  ? 'bg-[#1C2535] text-[#E5A93C] font-semibold'
                  : 'text-[#94A3B8] hover:text-[#EDF2F7]'
              }`}
            >
              Current Point (C)
            </button>
          </div>
          <p className="text-xs text-[#64748B] leading-relaxed">
            {draft.anchorMode === 'nearest'
              ? 'Projects Current (C) onto line A→B first, then steps forward along the route toward Destination (B).'
              : 'Steps directly from Current (C) along the straight vector toward Destination (B).'}
          </p>
        </div>

        {/* Clamp Toggle */}
        <label className="flex items-start justify-between gap-4 pt-2 cursor-pointer select-none">
          <div className="space-y-0.5">
            <span className="block text-xs font-medium text-[#EDF2F7]">
              Clamp to route segment (A–B)
            </span>
            <span className="block text-xs text-[#64748B]">
              Prevents nearest point and step-ahead waypoint from overshooting Origin A or Destination B.
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={draft.clampToSegment}
            onClick={() => onToggleClamp(!draft.clampToSegment)}
            className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#10151E] ${
              draft.clampToSegment
                ? 'bg-[#E5A93C] border-[#E5A93C]'
                : 'bg-[#090C11] border-[#334155]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full transition-transform duration-150 ${
                draft.clampToSegment
                  ? 'translate-x-5.5 bg-[#090C11]'
                  : 'translate-x-1 bg-[#94A3B8]'
              }`}
            />
          </button>
        </label>
      </div>
    </section>
  );
}
