import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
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
  ariaLabel,
  onDismissOutside,
  className = '',
}: UpwardSelectProps) {
  const [open, setOpen] = useState(false);
  const triggerWrapRef = useRef<HTMLDivElement>(null);
  const selectedOptionRef = useRef<HTMLButtonElement>(null);
  const listboxId = `${id}-listbox`;

  const normalizedOptions: UpwardSelectOption[] = options.map((opt) =>
    typeof opt === 'string' ? { value: opt, label: opt } : opt,
  );

  const matchedOption = normalizedOptions.find((opt) => opt.value === value);
  const hasSelection = Boolean(matchedOption || value);
  const selectedLabel = matchedOption?.label ?? (value || placeholder || 'Select');

  useEffect(() => {
    if (!open) return;

    const rafId = window.requestAnimationFrame(() => {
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
  }, [open, listboxId, onDismissOutside]);

  return (
    <div ref={triggerWrapRef} className="relative">
      <button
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
        maxHeight={240}
      >
        <div className="overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-outline-variant hover:[&::-webkit-scrollbar-thumb]:bg-outline p-1.5 flex flex-col gap-0.5">
          {normalizedOptions.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                ref={isSelected ? selectedOptionRef : undefined}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`ios-picker-option w-full rounded-xl px-3.5 py-2.5 text-left font-body text-body-md flex items-center justify-between gap-gutter-sm transition-colors duration-150 cursor-pointer ${
                  isSelected
                    ? 'bg-surface-variant text-primary font-medium'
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
          })}
        </div>
      </UpwardPopover>
    </div>
  );
}
