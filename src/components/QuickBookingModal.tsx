import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { CLINIC_IMAGES, CLINIC_INFO, type BookingRequest } from '../data/clinic';
import type { CreateServerBookingResponse } from '../utils/bookingsApi';
import { AppointmentBookingForm } from './AppointmentBookingForm';
import { DoctorEmblem } from './DoctorEmblem';

interface QuickBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  savedBookings: BookingRequest[];
  onSubmitBooking: (
    booking: Omit<BookingRequest, 'id' | 'createdAt'>,
  ) => Promise<CreateServerBookingResponse>;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export function QuickBookingModal({
  isOpen,
  onClose,
  savedBookings,
  onSubmitBooking,
}: QuickBookingModalProps) {
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [isClosingPressed, setIsClosingPressed] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const previousActiveElementRef = useRef<HTMLElement | null>(null);
  const submenuDismissedRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);

  const handleSubmenuDismissed = useCallback(() => {
    submenuDismissedRef.current = true;
    window.setTimeout(() => {
      submenuDismissedRef.current = false;
    }, 0);
  }, []);

  const handleConfirmedChange = useCallback((confirmed: BookingRequest | null) => {
    setIsConfirmed(Boolean(confirmed));
  }, []);

  const handleCloseButtonClick = useCallback(() => {
    if (isClosingPressed) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      onClose();
      return;
    }
    setIsClosingPressed(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setIsClosingPressed(false);
      onClose();
    }, 290);
  }, [isClosingPressed, onClose]);

  // Body scroll lock, initial focus, and restore focus to trigger on close
  useEffect(() => {
    if (!isOpen) return;
    setIsConfirmed(false);
    setIsClosingPressed(false);
    previousActiveElementRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const isFinePointer = window.matchMedia?.('(pointer: fine)').matches ?? true;
    const focusTimer = window.setTimeout(() => {
      if (isFinePointer && nameInputRef.current) {
        nameInputRef.current.focus();
      } else {
        dialogRef.current?.focus();
      }
    }, 60);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(focusTimer);
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      const triggerEl = previousActiveElementRef.current;
      previousActiveElementRef.current = null;
      if (triggerEl && triggerEl.isConnected) {
        window.requestAnimationFrame(() => {
          triggerEl.focus();
        });
      }
    };
  }, [isOpen]);

  // Trap Tab / Shift+Tab focus within the modal dialog (allowing portaled popovers)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const dialogEl = dialogRef.current;
      if (!dialogEl) return;

      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl?.closest('[data-upward-popover]')) {
        return;
      }

      const focusables = Array.from(
        dialogEl.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((el) => el.offsetParent !== null || el.getClientRects().length > 0);

      if (focusables.length === 0) {
        event.preventDefault();
        dialogEl.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey) {
        if (!activeEl || activeEl === first || !dialogEl.contains(activeEl)) {
          event.preventDefault();
          last.focus();
        }
      } else if (!activeEl || activeEl === last || !dialogEl.contains(activeEl)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  if (!isOpen) return null;

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-booking-modal-title"
      className="fixed inset-0 z-[100] bg-primary-container flex items-start justify-center px-2.5 sm:px-5 md:px-6 pt-[max(0.625rem,env(safe-area-inset-top))] sm:pt-4 md:pt-5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:pb-4 md:pb-5 overflow-hidden"
      onClick={() => {
        if (submenuDismissedRef.current) {
          submenuDismissedRef.current = false;
          return;
        }
        onClose();
      }}
    >
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <img
          src={CLINIC_IMAGES.doctorTreatingPatient}
          alt=""
          width={821}
          height={1100}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover object-center scale-110 blur-md"
        />
        <div className="absolute inset-0 bg-primary-container/50" />
      </div>

      <div
        ref={dialogRef}
        tabIndex={-1}
        className="relative z-10 w-full max-w-[min(100%,46rem)] max-h-full overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest shadow-2xl flex flex-col focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="shrink-0 bg-primary-container text-on-primary-container px-3.5 sm:px-6 py-3 sm:py-3.5 flex items-start justify-between gap-gutter-sm sm:gap-gutter-md z-10">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 font-label text-label-sm uppercase tracking-wider text-on-primary-container/90 truncate">
              <DoctorEmblem variant="dark" className="w-5 h-5 shrink-0" />
              <span className="truncate">
                {CLINIC_INFO.clinicName} · {CLINIC_INFO.doctorFull}
              </span>
            </span>
            <h2
              id="quick-booking-modal-title"
              className="font-headline text-title-lg sm:text-headline-md text-on-primary-container leading-snug"
            >
              {isConfirmed ? 'Appointment Submitted Successfully' : 'Book Your Appointment'}
            </h2>
          </div>
          <button
            type="button"
            data-custom-press="true"
            onClick={handleCloseButtonClick}
            aria-label="Close appointment popup"
            className={`inline-flex items-center justify-center w-11 h-11 rounded-full border border-on-primary/35 text-on-primary-container shadow-[0_2px_6px_rgba(3,34,37,0.22),inset_0_1px_0_rgba(255,255,255,0.2)] hover:bg-on-primary/15 transition-colors cursor-pointer shrink-0 ${
              isClosingPressed ? 'modal-close-btn-pressing' : ''
            }`.trim()}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <AppointmentBookingForm
          variant="modal"
          savedBookings={savedBookings}
          onSubmitBooking={onSubmitBooking}
          nameInputRef={nameInputRef}
          onClose={onClose}
          onSubmenuDismissed={handleSubmenuDismissed}
          onConfirmedChange={handleConfirmedChange}
        />
      </div>
    </div>
  );

  if (typeof document === 'undefined') {
    return modalContent;
  }

  return createPortal(modalContent, document.body);
}
