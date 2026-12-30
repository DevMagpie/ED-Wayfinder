import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { ImportValidationResult } from '../types/route';

interface ImportJsonModalProps {
  isOpen: boolean;
  fileName: string;
  validation: ImportValidationResult | null;
  existingCount: number;
  onClose: () => void;
  onMerge: () => void;
  onReplace: () => void;
}

export function ImportJsonModal({
  isOpen,
  fileName,
  validation,
  existingCount,
  onClose,
  onMerge,
  onReplace,
}: ImportJsonModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !validation) return null;

  const validCount = validation.routes.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-json-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="fixed inset-0 bg-black/75" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-[#10151E] border border-[#222B3A] rounded-xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <h2 id="import-json-title" className="text-base font-semibold text-[#EDF2F7]">
              Import Routes JSON
            </h2>
            <p className="text-xs font-mono text-[#94A3B8] truncate">{fileName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import dialog"
            className="p-1 rounded-md text-[#94A3B8] hover:text-[#EDF2F7] hover:bg-[#161D29] transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 text-sm">
          {validCount > 0 ? (
            <p className="text-[#CBD5E1]">
              Found <span className="font-mono font-semibold text-[#34D399]">{validCount}</span> valid{' '}
              {validCount === 1 ? 'route' : 'routes'} ready to import.
              {validation.skippedCount > 0 ? (
                <span className="text-[#E5A93C]">
                  {' '}
                  {validation.skippedCount} invalid {validation.skippedCount === 1 ? 'entry' : 'entries'} skipped.
                </span>
              ) : null}
            </p>
          ) : (
            <p className="text-[#FB7185] font-medium">
              No valid routes could be imported from this file.
            </p>
          )}

          {validation.errors.length > 0 ? (
            <ul className="bg-[#090C11] border border-[#222B3A] rounded-lg p-3 space-y-1 text-xs text-[#94A3B8]">
              {validation.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          ) : null}

          {validCount > 0 && existingCount > 0 ? (
            <p className="text-xs text-[#64748B] leading-relaxed">
              Merge adds the imported routes alongside your {existingCount} existing{' '}
              {existingCount === 1 ? 'route' : 'routes'}. Replace All overwrites your current saved library.
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#94A3B8] hover:text-[#EDF2F7] hover:bg-[#161D29] transition-colors whitespace-nowrap shrink-0"
          >
            {validCount > 0 ? 'Cancel' : 'Close'}
          </button>

          {validCount > 0 ? (
            <>
              {existingCount > 0 ? (
                <button
                  type="button"
                  onClick={onReplace}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#FB7185] bg-[#161D29] border border-[#222B3A] hover:border-[#FB7185]/60 transition-colors whitespace-nowrap shrink-0"
                >
                  Replace All
                </button>
              ) : null}
              <button
                type="button"
                onClick={onMerge}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#E5A93C] text-[#090C11] hover:bg-[#EEB854] transition-colors whitespace-nowrap shrink-0"
              >
                {existingCount > 0 ? 'Merge Routes' : 'Import Routes'}
              </button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
