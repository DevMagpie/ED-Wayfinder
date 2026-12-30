import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface SaveRouteModalProps {
  isOpen: boolean;
  initialName: string;
  canOverwriteExisting: boolean;
  existingRouteName: string | null;
  onClose: () => void;
  onSaveAsNew: (name: string) => void;
  onOverwriteExisting: (name: string) => void;
}

export function SaveRouteModal({
  isOpen,
  initialName,
  canOverwriteExisting,
  existingRouteName,
  onClose,
  onSaveAsNew,
  onOverwriteExisting,
}: SaveRouteModalProps) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(initialName);
      setError('');
    }
  }, [isOpen, initialName]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const validateName = (): string | null => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a name for this route.');
      return null;
    }
    return trimmed;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-route-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="fixed inset-0 bg-black/75" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-[#10151E] border border-[#222B3A] rounded-xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 id="save-route-title" className="text-base font-semibold text-[#EDF2F7]">
              Save Route
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Stored locally in this browser. Export JSON anytime for backup.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close save dialog"
            className="p-1 rounded-md text-[#94A3B8] hover:text-[#EDF2F7] hover:bg-[#161D29] transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const valid = validateName();
            if (!valid) return;
            if (canOverwriteExisting) {
              onOverwriteExisting(valid);
            } else {
              onSaveAsNew(valid);
            }
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label htmlFor="save-route-name" className="block text-xs font-medium text-[#CBD5E1]">
              Route name
            </label>
            <input
              id="save-route-name"
              type="text"
              autoFocus
              maxLength={80}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g., Hub Outpost to North Crater"
              className="w-full h-10 px-3 rounded-lg bg-[#090C11] border border-[#222B3A] text-sm text-[#EDF2F7] placeholder:text-[#64748B] focus:outline-none focus:border-[#E5A93C]"
            />
            {error ? <p className="text-xs text-[#FB7185]">{error}</p> : null}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#94A3B8] hover:text-[#EDF2F7] hover:bg-[#161D29] transition-colors whitespace-nowrap shrink-0"
            >
              Cancel
            </button>

            {canOverwriteExisting ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const valid = validateName();
                    if (valid) onSaveAsNew(valid);
                  }}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#EDF2F7] bg-[#161D29] border border-[#222B3A] hover:border-[#334155] transition-colors whitespace-nowrap shrink-0"
                >
                  Save as New
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#E5A93C] text-[#090C11] hover:bg-[#EEB854] transition-colors whitespace-nowrap shrink-0"
                >
                  Update “{existingRouteName?.slice(0, 20) || 'Route'}”
                </button>
              </>
            ) : (
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#E5A93C] text-[#090C11] hover:bg-[#EEB854] transition-colors whitespace-nowrap shrink-0"
              >
                Save Route
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
