import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { UpwardPopover } from './UpwardPopover';

interface UpwardSelectOption {
  value: string;
  label: string;
}

interface UpwardSelectProps {
  id: string;
  value: string;
  options: readonly (string | UpwardSelectOption)[];
  onChange: (value: string) => void;
  placeholder?: string;
  invalid?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  ariaLabel?: string;
  onDismissOutside?: () => void;
  className?: string;
}

export function UpwardSelect({
  id,
  value,
  options,
  onChange,
  placeholder,
  invalid = false,
  searchable = true,
  searchPlaceholder = 'Type to filter...',
  ariaLabel,
  onDismissOutside,
  className = '',
}: UpwardSelectProps) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const triggerWrapRef = useRef<HTMLDivElement>(null);
  const triggerBtnRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const selectedOptionRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const listboxId = `${id}-listbox`;

  const normalizedOptions: UpwardSelectOption[] = useMemo(
    () =>
      options.map((opt) =>
        typeof opt === 'string' ? { value: opt, label: opt } : opt,
      ),
    [options],
  );

  const filteredOptions: UpwardSelectOption[] = useMemo(() => {
    if (!searchable) return normalizedOptions;
    const query = searchQuery.trim().toLowerCase();
    if (!query) return normalizedOptions;

    const startsWithMatches: UpwardSelectOption[] = [];
    const containsMatches: UpwardSelectOption[] = [];

    for (const opt of normalizedOptions) {
      const lower = opt.label.toLowerCase();
      if (lower.startsWith(query)) {
        startsWithMatches.push(opt);
      } else if (lower.includes(query)) {
        containsMatches.push(opt);
      }
    }

    return [...startsWithMatches, ...containsMatches];
  }, [normalizedOptions, searchable, searchQuery]);

  const matchedOption = normalizedOptions.find((opt) => opt.value === value);
  const hasSelection = Boolean(matchedOption || value);
  const selectedLabel = matchedOption?.label ?? (value || placeholder || 'Select');

  useEffect(() => {
    if (!open) {
      setSearchQuery('');
      setHighlightedIndex(-1);
      return;
    }

    const rafId = window.requestAnimationFrame(() => {
      if (searchable) {
        const isCoarsePointer =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(pointer: coarse)').matches;
        if (!isCoarsePointer) {
          searchInputRef.current?.focus({ preventScroll: true });
        }
      }
      selectedOptionRef.current?.scrollIntoView({ block: 'nearest' });
    });

    const isInside = (event: Event) => {
      const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
      if (triggerWrapRef.current) {
        if (path.includes(triggerWrapRef.current)) return true;
        if (event.target instanceof Node && triggerWrapRef.current.contains(event.target)) {
          return true;
        }
      }
      const popoverEl = document.querySelector(`[data-upward-popover="${listboxId}"]`);
      if (popoverEl) {
        if (path.includes(popoverEl)) return true;
        if (event.target instanceof Node && popoverEl.contains(event.target)) {
          return true;
        }
      }
      return false;
    };

    const handleOutside = (event: Event) => {
      if (!isInside(event)) {
        onDismissOutside?.();
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
        triggerBtnRef.current?.focus({ preventScroll: true });
        return;
      }

      // If searchable and user starts typing directly while dropdown is open (even before focusing input),
      // capture printable characters into the filter input automatically.
      if (
        searchable &&
        document.activeElement !== searchInputRef.current &&
        event.key.length === 1 &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        event.preventDefault();
        setSearchQuery((prev) => prev + event.key);
        setHighlightedIndex(0);
        searchInputRef.current?.focus({ preventScroll: true });
      }
    };

    const handleWindowBlur = () => setOpen(false);

    window.addEventListener('pointerdown', handleOutside, true);
    window.addEventListener('mousedown', handleOutside, true);
    window.addEventListener('touchstart', handleOutside, true);
    document.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointerdown', handleOutside, true);
      window.removeEventListener('mousedown', handleOutside, true);
      window.removeEventListener('touchstart', handleOutside, true);
      document.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [open, listboxId, onDismissOutside, searchable]);

  useEffect(() => {
    if (!open || highlightedIndex < 0) return;
    optionRefs.current[highlightedIndex]?.scrollIntoView({ block: 'nearest' });
  }, [open, highlightedIndex]);

  const handleSelectOption = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    triggerBtnRef.current?.focus({ preventScroll: true });
  };

  return (
    <div ref={triggerWrapRef} className="relative">
      <button
        ref={triggerBtnRef}
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-invalid={invalid || undefined}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (normalizedOptions.length === 0) return;
            const idx = normalizedOptions.findIndex((opt) => opt.value === value);
            const delta = e.key === 'ArrowDown' ? 1 : -1;
            const nextIdx =
              idx === -1
                ? delta > 0
                  ? 0
                  : normalizedOptions.length - 1
                : (idx + delta + normalizedOptions.length) % normalizedOptions.length;
            onChange(normalizedOptions[nextIdx].value);
            if (!open) setOpen(true);
          }
        }}
        className={`ios-picker-trigger w-full rounded-2xl border bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md flex items-center justify-between gap-gutter-sm text-left transition-colors duration-150 cursor-pointer focus:outline-none focus:ring-1 ${
          hasSelection ? 'text-on-surface' : 'text-on-surface-variant'
        } ${
          invalid
            ? 'border-error focus:border-error focus:ring-error'
            : open
              ? 'border-primary ring-1 ring-primary'
              : 'border-outline focus:border-primary focus:ring-primary'
        } ${className}`}
      >
        <span className="truncate">{selectedLabel}</span>
        <ChevronDown
          className={`w-4 h-4 text-on-surface-variant shrink-0 transition-transform duration-150 ease-out ${
            open ? 'rotate-180 text-primary' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      <UpwardPopover
        open={open}
        anchorRef={triggerWrapRef}
        id={listboxId}
        role="listbox"
        ariaLabel={ariaLabel}
        maxHeight={searchable ? 290 : 240}
      >
        {searchable && (
          <div className="shrink-0 p-1.5 border-b border-outline-variant/80 bg-surface-container-lowest">
            <div className="relative flex items-center">
              <Search
                className="w-3.5 h-3.5 absolute left-2.5 text-on-surface-variant pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setHighlightedIndex(e.target.value.trim() ? 0 : -1);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    if (filteredOptions.length === 0) return;
                    setHighlightedIndex((prev) =>
                      prev < 0 ? 0 : (prev + 1) % filteredOptions.length,
                    );
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    if (filteredOptions.length === 0) return;
                    setHighlightedIndex((prev) =>
                      prev <= 0 ? filteredOptions.length - 1 : prev - 1,
                    );
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    if (filteredOptions.length === 0) return;
                    const targetIdx =
                      highlightedIndex >= 0 && highlightedIndex < filteredOptions.length
                        ? highlightedIndex
                        : 0;
                    handleSelectOption(filteredOptions[targetIdx].value);
                  }
                }}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                autoComplete="off"
                spellCheck={false}
                className="w-full rounded-xl border border-outline-variant bg-surface-container-low/70 pl-8 pr-7 py-1.5 font-body text-body-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:bg-surface-container-lowest"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear filter"
                  onClick={() => {
                    setSearchQuery('');
                    setHighlightedIndex(-1);
                    searchInputRef.current?.focus({ preventScroll: true });
                  }}
                  className="absolute right-2 p-0.5 rounded-full text-on-surface-variant hover:text-on-surface cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-outline-variant hover:[&::-webkit-scrollbar-thumb]:bg-outline p-1.5 flex flex-col gap-0.5">
          {filteredOptions.length === 0 ? (
            <div className="px-3.5 py-3 text-center font-body text-body-sm text-on-surface-variant">
              No matching results
            </div>
          ) : (
            filteredOptions.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightedIndex;
              return (
                <button
                  key={opt.value}
                  ref={(el) => {
                    optionRefs.current[idx] = el;
                    if (isSelected) selectedOptionRef.current = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => handleSelectOption(opt.value)}
                  className={`ios-picker-option w-full rounded-xl px-3.5 py-2.5 text-left font-body text-body-md flex items-center justify-between gap-gutter-sm transition-colors duration-150 cursor-pointer ${
                    isSelected
                      ? 'bg-surface-variant text-primary font-medium'
                      : isHighlighted
                        ? 'bg-surface-variant/75 text-on-surface'
                        : 'text-on-surface hover:bg-surface-variant/70'
                  }`}
                >
                  <span className="leading-snug">{opt.label}</span>
                  {isSelected && (
                    <Check
                      className="w-4 h-4 text-primary shrink-0"
                      strokeWidth={2.5}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })
          )}
        </div>
      </UpwardPopover>
    </div>
  );
}
