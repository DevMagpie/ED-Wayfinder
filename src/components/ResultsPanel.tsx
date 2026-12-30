import { ArrowRight } from 'lucide-react';
import type { AnchorMode, RouteCalculationResult, SegmentPosition, StepStatus, Vec3 } from '../types/route';
import { formatFixed, formatPlainCoord, formatSignedFixed } from '../lib/vectorMath';
import { CopyButton } from './CopyButton';

interface ResultsPanelProps {
  result: RouteCalculationResult;
  anchorMode: AnchorMode;
  clampToSegment: boolean;
  decimals: number;
  onUsePointAsCurrent: (point: Vec3, label: string) => void;
}

function getSegmentLabel(pos: SegmentPosition, clamped: boolean): { text: string; tone: string } {
  switch (pos) {
    case 'before_origin':
      return {
        text: clamped ? 'Before Origin A (clamped to A)' : 'Before Origin A (extended line)',
        tone: 'text-[#E5A93C]',
      };
    case 'past_destination':
      return {
        text: clamped ? 'Past Destination B (clamped to B)' : 'Past Destination B (extended line)',
        tone: 'text-[#E5A93C]',
      };
    default:
      return {
        text: 'On route segment A–B',
        tone: 'text-[#34D399]',
      };
  }
}

function getStepStatusLabel(status: StepStatus): { text: string; tone: string } {
  switch (status) {
    case 'clamped_destination':
      return { text: 'Clamped to Destination B', tone: 'text-[#E5A93C]' };
    case 'clamped_origin':
      return { text: 'Clamped to Origin A', tone: 'text-[#E5A93C]' };
    case 'already_at_destination':
      return { text: 'Already at Destination B', tone: 'text-[#34D399]' };
    case 'past_destination_unclamped':
      return { text: 'Projects past Destination B (unclamped)', tone: 'text-[#E5A93C]' };
    case 'zero_step':
      return { text: 'Zero step distance (matches anchor point)', tone: 'text-[#94A3B8]' };
    default:
      return { text: 'On target vector toward B', tone: 'text-[#34D399]' };
  }
}

interface CoordReadoutGridProps {
  point: Vec3;
  decimals: number;
  pointLabel: string;
  highlight?: boolean;
}

function CoordReadoutGrid({ point, decimals, pointLabel, highlight = false }: CoordReadoutGridProps) {
  const axes: Array<{ key: 'x' | 'y' | 'z'; label: string }> = [
    { key: 'x', label: 'X' },
    { key: 'y', label: 'Y' },
    { key: 'z', label: 'Z' },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
      {axes.map(({ key, label }) => {
        const display = formatFixed(point[key], decimals);
        const plain = formatPlainCoord(point[key], decimals);
        return (
          <div
            key={key}
            className="flex items-center justify-between gap-2 bg-[#090C11] rounded-lg px-3.5 py-2.5 border border-[#222B3A]"
          >
            <div className="min-w-0">
              <span className="block text-xs font-mono text-[#64748B] leading-none mb-1.5">
                {label}
              </span>
              <span
                className={`block font-mono tabular-nums font-semibold truncate ${
                  highlight ? 'text-lg sm:text-xl text-[#E5A93C]' : 'text-base text-[#EDF2F7]'
                }`}
                title={plain}
              >
                {display}
              </span>
            </div>
            <CopyButton
              value={plain}
              ariaLabel={`Copy ${pointLabel} ${label} coordinate (${plain})`}
            />
          </div>
        );
      })}
    </div>
  );
}

interface MetricRowProps {
  label: string;
  note?: string;
  value: string;
  emphasized?: boolean;
}

function MetricRow({ label, note, value, emphasized = false }: MetricRowProps) {
  return (
    <tr className="border-t border-[#222B3A]/80 first:border-t-0">
      <td className="py-2.5 pr-4 text-sm text-[#94A3B8]">
        <span className={emphasized ? 'text-[#EDF2F7] font-medium' : ''}>{label}</span>
        {note ? <span className="ml-2 text-xs text-[#64748B]">{note}</span> : null}
      </td>
      <td
        className={`py-2.5 text-right font-mono tabular-nums text-sm whitespace-nowrap ${
          emphasized ? 'text-[#EDF2F7] font-semibold' : 'text-[#CBD5E1]'
        }`}
      >
        {value}
      </td>
    </tr>
  );
}

export function ResultsPanel({
  result,
  anchorMode,
  clampToSegment,
  decimals,
  onUsePointAsCurrent,
}: ResultsPanelProps) {
  if (!result.hasRoute) {
    return (
      <section
        aria-label="Calculated Waypoints and Distances"
        className="bg-[#10151E] border border-[#222B3A] rounded-xl p-6 sm:p-8 flex flex-col justify-center min-h-[360px]"
      >
        <div className="max-w-md space-y-2">
          <h2 className="text-base font-semibold text-[#EDF2F7]">
            Enter Origin (A) and Destination (B)
          </h2>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            Provide all three coordinates for both route endpoints to calculate total route distance. Add Current Position (C) to compute the nearest point on line and your next step-ahead waypoint.
          </p>
        </div>
      </section>
    );
  }

  if (result.isZeroLengthRoute) {
    return (
      <section
        aria-label="Calculated Waypoints and Distances"
        className="bg-[#10151E] border border-[#222B3A] rounded-xl p-6 sm:p-8 space-y-4 min-h-[320px]"
      >
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#FB7185]">Zero-length route</p>
          <h2 className="text-base font-semibold text-[#EDF2F7]">
            Origin (A) and Destination (B) are identical
          </h2>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            Adjust either endpoint so the route has a non-zero length to project a nearest point on line and step-ahead waypoint.
          </p>
        </div>
        {result.distanceCurrentToDest !== null ? (
          <div className="border-t border-[#222B3A] pt-4 flex items-baseline justify-between gap-4">
            <span className="text-sm text-[#94A3B8]">Direct distance C → B</span>
            <span className="font-mono tabular-nums text-sm font-semibold text-[#EDF2F7]">
              {formatFixed(result.distanceCurrentToDest, decimals)}
            </span>
          </div>
        ) : null}
      </section>
    );
  }

  const formatTriplet = (p: Vec3) =>
    `${formatPlainCoord(p.x, decimals)}, ${formatPlainCoord(p.y, decimals)}, ${formatPlainCoord(p.z, decimals)}`;

  const segmentStatus = result.segmentPosition
    ? getSegmentLabel(result.segmentPosition, clampToSegment)
    : null;

  const stepStatus = result.stepStatus ? getStepStatusLabel(result.stepStatus) : null;

  return (
    <section
      aria-label="Calculated Waypoints and Distances"
      className="bg-[#10151E] border border-[#222B3A] rounded-xl p-5 sm:p-6 space-y-6"
    >
      {/* Headline Readout: Next Step-Ahead Waypoint */}
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <h2 className="text-base font-semibold text-[#EDF2F7] tracking-wide">
              Next Step-Ahead Waypoint
            </h2>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#94A3B8]">
              <span>
                {anchorMode === 'nearest'
                  ? 'From Nearest Point on Line'
                  : 'From Current Point (C)'}
              </span>
              {stepStatus ? (
                <>
                  <span aria-hidden="true" className="text-[#475569]">·</span>
                  <span className={stepStatus.tone}>{stepStatus.text}</span>
                </>
              ) : null}
            </div>
          </div>

          {result.stepPoint ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <CopyButton
                value={formatTriplet(result.stepPoint)}
                label="Copy X, Y, Z"
                ariaLabel="Copy step-ahead waypoint coordinates"
                size="sm"
                className="bg-[#161D29] text-[#EDF2F7] border border-[#222B3A]"
              />
              <button
                type="button"
                onClick={() => onUsePointAsCurrent(result.stepPoint!, 'Next waypoint')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold bg-[#E5A93C] text-[#090C11] hover:bg-[#EEB854] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] focus-visible:ring-offset-1 focus-visible:ring-offset-[#10151E]"
              >
                <span>Use as Current</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>

        {result.stepPoint ? (
          <CoordReadoutGrid
            point={result.stepPoint}
            decimals={decimals}
            pointLabel="Next Waypoint"
            highlight
          />
        ) : (
          <p className="text-sm text-[#94A3B8] py-3 bg-[#090C11] border border-[#222B3A] rounded-lg px-4">
            {!result.hasCurrent
              ? 'Enter Current Position (C) to calculate the step-ahead waypoint.'
              : result.isNegativeStep
                ? 'Step distance must be zero or positive.'
                : 'Enter a valid step distance to calculate the next waypoint.'}
          </p>
        )}
      </div>

      <div className="border-t border-[#222B3A]" />

      {/* Nearest Point on Line (P) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <h3 className="text-sm font-semibold text-[#EDF2F7] tracking-wide">
              Nearest Point on Line (P)
            </h3>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#94A3B8]">
              {segmentStatus ? (
                <>
                  <span className={segmentStatus.tone}>{segmentStatus.text}</span>
                  {result.progressPercent !== null ? (
                    <>
                      <span aria-hidden="true" className="text-[#475569]">·</span>
                      <span className="font-mono tabular-nums">
                        {formatFixed(result.progressPercent, Math.min(decimals, 2))}% along route
                      </span>
                    </>
                  ) : null}
                </>
              ) : (
                <span>Awaiting Current Position (C)</span>
              )}
            </div>
          </div>

          {result.nearestPoint ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <CopyButton
                value={formatTriplet(result.nearestPoint)}
                label="Copy X, Y, Z"
                ariaLabel="Copy nearest point coordinates"
                size="sm"
              />
              <button
                type="button"
                onClick={() => onUsePointAsCurrent(result.nearestPoint!, 'Nearest point')}
                className="px-2.5 py-1.5 rounded-md text-xs font-medium text-[#EDF2F7] bg-[#161D29] border border-[#222B3A] hover:border-[#334155] hover:bg-[#1C2535] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
              >
                Use as Current
              </button>
            </div>
          ) : null}
        </div>

        {result.nearestPoint ? (
          <CoordReadoutGrid
            point={result.nearestPoint}
            decimals={decimals}
            pointLabel="Nearest Point"
          />
        ) : (
          <p className="text-sm text-[#94A3B8]">
            Provide X, Y, and Z for Current Position (C) to project the nearest point on line A–B.
          </p>
        )}
      </div>

      <div className="border-t border-[#222B3A]" />

      {/* Pure Numeric Distance Breakdown Table */}
      <div className="space-y-2.5">
        <h3 className="text-sm font-semibold text-[#EDF2F7] tracking-wide">
          Route Distances
        </h3>
        <table className="w-full border-collapse">
          <tbody>
            <MetricRow
              label="Total route distance"
              note="A → B"
              value={formatFixed(result.routeDistance!, decimals)}
              emphasized
            />
            {result.distanceOriginToNearest !== null ? (
              <MetricRow
                label="Completed along route"
                note="A → P"
                value={formatFixed(result.distanceOriginToNearest, decimals)}
              />
            ) : null}
            {result.distanceNearestToDest !== null ? (
              <MetricRow
                label="Remaining along route"
                note="P → B"
                value={formatFixed(result.distanceNearestToDest, decimals)}
                emphasized
              />
            ) : null}
            {result.deviationDistance !== null ? (
              <MetricRow
                label="Off-route deviation"
                note="C → P"
                value={formatFixed(result.deviationDistance, decimals)}
              />
            ) : null}
            {result.distanceCurrentToDest !== null ? (
              <MetricRow
                label="Direct to destination"
                note="C → B"
                value={formatFixed(result.distanceCurrentToDest, decimals)}
              />
            ) : null}
            {result.distanceCurrentToStep !== null ? (
              <MetricRow
                label="Current to next waypoint"
                note="C → Next"
                value={formatFixed(result.distanceCurrentToStep, decimals)}
              />
            ) : null}
            {result.distanceStepToDest !== null ? (
              <MetricRow
                label="Remaining after next waypoint"
                note="Next → B"
                value={formatFixed(result.distanceStepToDest, decimals)}
              />
            ) : null}
          </tbody>
        </table>
      </div>

      {/* Heading Delta & Unit Direction Vector */}
      {(result.deltaCurrentToStep || result.routeDirection) ? (
        <>
          <div className="border-t border-[#222B3A]" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {result.deltaCurrentToStep ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[#94A3B8]">
                    Offset from Current to Next (Δ)
                  </span>
                </div>
                <p className="font-mono tabular-nums text-[#EDF2F7] leading-relaxed">
                  <span>X {formatSignedFixed(result.deltaCurrentToStep.x, decimals)}</span>
                  <span aria-hidden="true" className="mx-2 text-[#475569]">·</span>
                  <span>Y {formatSignedFixed(result.deltaCurrentToStep.y, decimals)}</span>
                  <span aria-hidden="true" className="mx-2 text-[#475569]">·</span>
                  <span>Z {formatSignedFixed(result.deltaCurrentToStep.z, decimals)}</span>
                </p>
              </div>
            ) : null}

            {result.routeDirection ? (
              <div className="space-y-1.5">
                <span className="block font-medium text-[#94A3B8]">
                  Unit route direction (A → B)
                </span>
                <p className="font-mono tabular-nums text-[#CBD5E1] leading-relaxed">
                  <span>{formatSignedFixed(result.routeDirection.x, 4)}</span>
                  <span aria-hidden="true" className="mx-1.5 text-[#475569]">,</span>
                  <span>{formatSignedFixed(result.routeDirection.y, 4)}</span>
                  <span aria-hidden="true" className="mx-1.5 text-[#475569]">,</span>
                  <span>{formatSignedFixed(result.routeDirection.z, 4)}</span>
                </p>
              </div>
            ) : null}
          </div>
        </>
      ) : null}
    </section>
  );
}
