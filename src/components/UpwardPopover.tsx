import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

interface UpwardPopoverProps {
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  id?: string;
  role?: string;
  ariaLabel?: string;
  alignRight?: boolean;
  minWidth?: number;
  maxHeight?: number;
  className?: string;
  children: ReactNode;
}

export function UpwardPopover({
  open,
  anchorRef,
  id,
  role,
  ariaLabel,
  alignRight = false,
  minWidth,
  maxHeight = 256,
  className = '',
  children,
}: UpwardPopoverProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      const anchor = anchorRef.current;
      const panel = panelRef.current;
      if (!anchor || !panel) return;

      const rect = anchor.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const margin = 8;
      const gap = 6;

      const desiredWidth = minWidth ? Math.max(rect.width, minWidth) : rect.width;
      const panelWidth = Math.min(desiredWidth, vw - margin * 2);

      const rawLeft = alignRight ? rect.right - panelWidth : rect.left;
      const clampedLeft = Math.max(margin, Math.min(rawLeft, vw - panelWidth - margin));

      const bottomOffset = Math.max(margin, vh - rect.top + gap);
      const availableAbove = Math.max(120, rect.top - gap - margin);
      const cappedMaxHeight = Math.min(maxHeight, availableAbove);

      panel.style.left = `${clampedLeft}px`;
      panel.style.bottom = `${bottomOffset}px`;
      panel.style.width = `${panelWidth}px`;
      panel.style.maxHeight = `${cappedMaxHeight}px`;
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, anchorRef, alignRight, minWidth, maxHeight]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      ref={panelRef}
      id={id}
      role={role}
      aria-label={ariaLabel}
      data-upward-popover={id || 'true'}
      onClick={(e) => e.stopPropagation()}
      className={`fixed z-[130] flex flex-col rounded-2xl border border-outline-variant bg-surface-container-lowest/98 backdrop-blur-md shadow-[0_20px_55px_-12px_rgba(12,24,25,0.28),0_6px_18px_-5px_rgba(12,24,25,0.12)] antialiased overflow-hidden ${className}`}
    >
      {children}
    </div>,
    document.body,
  );
}
