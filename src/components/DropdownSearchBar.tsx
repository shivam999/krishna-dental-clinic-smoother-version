import { useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';

interface DropdownSearchBarProps {
  open: boolean;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onEnter?: () => void;
}

export function DropdownSearchBar({
  open,
  value,
  onChange,
  placeholder = 'Type to filter...',
  onEnter,
}: DropdownSearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;

    const rafId = window.requestAnimationFrame(() => {
      const isCoarsePointer =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches;
      if (!isCoarsePointer) {
        inputRef.current?.focus({ preventScroll: true });
      }
    });

    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (
        document.activeElement !== inputRef.current &&
        event.key.length === 1 &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        const tag = (document.activeElement as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        event.preventDefault();
        onChange(value + event.key);
        inputRef.current?.focus({ preventScroll: true });
      }
    };

    document.addEventListener('keydown', handleGlobalKeyDown, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('keydown', handleGlobalKeyDown, true);
    };
  }, [open, value, onChange]);

  return (
    <div className="shrink-0 p-1.5 border-b border-outline-variant/80 bg-surface-container-lowest">
      <div className="relative flex items-center">
        <Search
          className="w-3.5 h-3.5 absolute left-2.5 text-on-surface-variant pointer-events-none"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && onEnter) {
              e.preventDefault();
              onEnter();
            }
          }}
          placeholder={placeholder}
          aria-label={placeholder}
          autoComplete="off"
          spellCheck={false}
          className="w-full rounded-xl border border-outline-variant bg-surface-container-low/70 pl-8 pr-7 py-1.5 font-body text-body-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:bg-surface-container-lowest"
        />
        {value && (
          <button
            type="button"
            aria-label="Clear filter"
            onClick={() => {
              onChange('');
              inputRef.current?.focus({ preventScroll: true });
            }}
            className="absolute right-2 p-0.5 rounded-full text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
