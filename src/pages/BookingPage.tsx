import { lazy, Suspense, useEffect, useRef } from 'react';
import { AlertCircle, Clock, MapPin, Phone, Trash2 } from 'lucide-react';
import { CLINIC_IMAGES, CLINIC_INFO, type BookingRequest } from '../data/clinic';
import type { CreateServerBookingResponse } from '../utils/bookingsApi';
import { formatIsoToDisplay } from '../utils/bookingSchedule';
import { AppointmentBookingForm } from '../components/AppointmentBookingForm';
import { ClinicImage } from '../components/ClinicImage';
import { DoctorEmblem } from '../components/DoctorEmblem';

const ClinicDirectionsMap = lazy(() =>
  import('../components/ClinicDirectionsMap').then((m) => ({ default: m.ClinicDirectionsMap })),
);

interface BookingPageProps {
  initialReason?: string;
  scrollToFormTrigger?: number;
  savedBookings: BookingRequest[];
  onSubmitBooking: (
    booking: Omit<BookingRequest, 'id' | 'createdAt'>,
  ) => Promise<CreateServerBookingResponse>;
  onCancelBooking: (id: string) => void;
}

export function BookingPage({
  initialReason,
  scrollToFormTrigger,
  savedBookings,
  onSubmitBooking,
  onCancelBooking,
}: BookingPageProps) {
  const bookingFormRef = useRef<HTMLElement>(null);
  const patientNameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!scrollToFormTrigger) return;
    const rafId = window.requestAnimationFrame(() => {
      bookingFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    const isFinePointer = window.matchMedia?.('(pointer: fine)').matches ?? true;
    const focusTimer = isFinePointer
      ? window.setTimeout(() => {
          patientNameInputRef.current?.focus({ preventScroll: true });
        }, 350)
      : undefined;
    return () => {
      window.cancelAnimationFrame(rafId);
      if (focusTimer !== undefined) {
        window.clearTimeout(focusTimer);
      }
    };
  }, [scrollToFormTrigger]);

  return (
    <>
      {/* Hero Header */}
      <section className="bg-primary-container text-on-primary-container py-gutter-lg md:py-gutter-xl">
        <div className="max-w-6xl mx-auto px-gutter-md md:px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
          <div className="lg:col-span-7 flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs max-w-2xl">
              <span className="inline-flex items-center gap-1.5 font-label text-label-md text-on-primary-container tracking-wider uppercase">
                <DoctorEmblem variant="dark" className="w-6 h-6 shrink-0" />
                <span>
                  {CLINIC_INFO.clinicName} · {CLINIC_INFO.doctorFull}
                </span>
              </span>
              <h1 className="font-display text-display-lg-mobile md:text-display-lg text-on-primary-container text-balance">
                Schedule your visit
              </h1>
              <p className="font-body text-body-md text-on-primary-container text-pretty">
                Choose your preferred date and time below. No advance payment required—pay at the
                clinic after your consultation.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                bookingFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                window.setTimeout(() => {
                  patientNameInputRef.current?.focus({ preventScroll: true });
                }, 350);
              }}
              className="self-start border border-on-primary/40 bg-primary hover:border-on-primary/80 hover:bg-surface-container-lowest hover:text-primary text-on-primary rounded-lg px-gutter-md md:px-gutter-lg py-gutter-sm md:py-gutter-md flex md:inline-flex items-center justify-between text-center shrink-0 cursor-pointer transition-colors duration-state-change"
            >
              <span className="font-label text-label-md block">
                <span className="md:hidden">APPOINTMENT DETAILS</span>
                <span className="hidden md:inline">CONSULTATION</span>
              </span>
            </button>
          </div>
          <div className="lg:col-span-5">
            <ClinicImage
              src={CLINIC_IMAGES.doctorReadyToServe}
              alt={`${CLINIC_INFO.doctorFull} welcoming patients at ${CLINIC_INFO.clinicName}`}
              width={1100}
              height={821}
              loading="eager"
              fallbackLabel={CLINIC_INFO.doctorFull}
              className="w-full rounded-xl border border-on-primary/30 object-cover aspect-[4/3]"
            />
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto w-full px-gutter-md md:px-page-margin py-gutter-lg md:py-section grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg md:gap-gutter-xl items-start">
        {/* Booking Form (8 cols) */}
        <section
          id="booking-form-section"
          ref={bookingFormRef}
          className="lg:col-span-8 bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md md:p-gutter-xl"
        >
          <AppointmentBookingForm
            variant="page"
            initialReason={initialReason}
            savedBookings={savedBookings}
            onSubmitBooking={onSubmitBooking}
            nameInputRef={patientNameInputRef}
          />
        </section>

        {/* Clinic Summary Sidebar (4 cols) */}
        <aside className="lg:col-span-4 flex flex-col gap-gutter-md md:gap-gutter-lg">
          <div className="bg-surface-container-low border border-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center gap-gutter-md pb-gutter-md border-b border-outline-variant">
              <ClinicImage
                src={CLINIC_IMAGES.doctorPortrait}
                alt={CLINIC_INFO.doctorFull}
                width={191}
                height={256}
                fallbackLabel="Dr. Saravan"
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover object-top border border-outline-variant shrink-0"
              />
              <div className="flex flex-col">
                <span className="inline-flex items-center gap-1.5 font-title text-title-md text-on-surface">
                  <DoctorEmblem variant="light" className="w-6 h-6 shrink-0" />
                  <span>{CLINIC_INFO.doctorName}</span>
                </span>
                <span className="font-body text-body-sm text-on-surface-variant">
                  {CLINIC_INFO.doctorRole}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-start gap-gutter-sm">
                <MapPin className="w-5 h-5 text-primary mt-0.5 shrink-0" aria-hidden="true" />
                <span className="font-body text-body-sm text-on-surface-variant">
                  {CLINIC_INFO.address}
                </span>
              </div>
              <div className="flex items-start gap-gutter-sm">
                <Clock className="w-5 h-5 text-primary mt-0.5 shrink-0" aria-hidden="true" />
                <div className="flex flex-col font-mono text-body-sm text-on-surface-variant tabular-nums">
                  <span>Mon – Sat: {CLINIC_INFO.hoursWeekday}</span>
                  <span>Sun: {CLINIC_INFO.hoursSunday}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-secondary-container border border-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <AlertCircle className="w-5 h-5 text-secondary shrink-0" aria-hidden="true" />
              <h2 className="font-title text-title-md text-on-secondary-container">
                Severe toothache or swelling?
              </h2>
            </div>
            <p className="font-body text-body-sm text-on-secondary-container">
              Call the clinic desk directly for same-day urgent pain relief during morning or
              evening hours.
            </p>
            <div className="flex flex-wrap items-center gap-x-gutter-md gap-y-1">
              <a
                href={CLINIC_INFO.phoneHref}
                className="inline-flex items-center gap-gutter-xs font-mono text-mono-md text-on-secondary-container underline tabular-nums"
              >
                <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{CLINIC_INFO.phoneDisplay}</span>
              </a>
              <a
                href={CLINIC_INFO.alternatePhoneHref}
                className="inline-flex items-center gap-gutter-xs font-mono text-mono-md text-on-secondary-container underline tabular-nums"
              >
                <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Alt: {CLINIC_INFO.alternatePhoneDisplay}</span>
              </a>
            </div>
          </div>

          {savedBookings.length > 0 && (
            <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-sm">
              <h2 className="font-title text-title-md text-on-surface">
                Your appointment requests ({savedBookings.length})
              </h2>
              <div className="flex flex-col gap-gutter-sm">
                {savedBookings.map((booking) => (
                  <div
                    key={booking.id}
                    className="pt-gutter-sm border-t border-outline-variant flex items-start justify-between gap-gutter-sm"
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-label text-label-md text-on-surface truncate">
                        {booking.patientName}
                        {(booking.patientAge || booking.patientGender) && (
                          <span className="font-body text-body-sm text-on-surface-variant font-normal">
                            {' '}
                            ·{' '}
                            {[
                              booking.patientAge ? `${booking.patientAge} yrs` : '',
                              booking.patientGender,
                            ]
                              .filter(Boolean)
                              .join(', ')}
                          </span>
                        )}
                      </span>
                      {(booking.patientCity || booking.patientState) && (
                        <span className="font-body text-body-sm text-on-surface-variant truncate">
                          {[booking.patientCity, booking.patientState].filter(Boolean).join(', ')}
                        </span>
                      )}
                      <span className="font-body text-body-sm text-on-surface-variant">
                        {booking.visitReason}
                      </span>
                      <span className="font-mono text-label-md text-primary tabular-nums">
                        {formatIsoToDisplay(booking.visitDate)} · {booking.timeSlot}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onCancelBooking(booking.id)}
                      aria-label={`Remove appointment request for ${booking.patientName}`}
                      className="inline-flex items-center justify-center w-11 h-11 rounded text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Interactive Directions Map */}
      <section className="max-w-6xl mx-auto w-full px-gutter-md md:px-page-margin pb-gutter-xl md:pb-section flex flex-col gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs max-w-prose">
          <h2 className="font-headline text-headline-md md:text-headline-lg text-on-surface text-balance">
            Plan your route to the clinic
          </h2>
          <p className="font-body text-body-md text-on-surface-variant text-pretty">
            Enter your starting landmark or use your location to check distance and travel time to{' '}
            {CLINIC_INFO.clinicName}.
          </p>
        </div>
        <Suspense
          fallback={
            <div
              aria-label="Loading directions map"
              className="w-full h-[280px] sm:h-[340px] lg:h-[380px] rounded-lg border border-outline-variant bg-surface-container-low flex items-center justify-center font-body text-body-sm text-on-surface-variant"
            >
              Loading clinic map…
            </div>
          }
        >
          <ClinicDirectionsMap compact />
        </Suspense>
      </section>
    </>
  );
}
