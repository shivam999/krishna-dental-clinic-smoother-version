import { useState } from 'react';
import { MapPin, Navigation, Phone } from 'lucide-react';
import {
  CLINIC_IMAGES,
  CLINIC_INFO,
  HOMEPAGE_TREATMENTS,
  type BookingRequest,
  type PageRoute,
} from '../data/clinic';
import { ClinicImage } from '../components/ClinicImage';
import { ClinicDirectionsMap } from '../components/ClinicDirectionsMap';
import { DoctorEmblem } from '../components/DoctorEmblem';
import { QuickBookingModal } from '../components/QuickBookingModal';

interface HomePageProps {
  onNavigate: (
    page: PageRoute,
    options?: { reason?: string; scrollToForm?: boolean },
  ) => void;
  onSubmitBooking: (booking: Omit<BookingRequest, 'id' | 'createdAt'>) => BookingRequest;
}

export function HomePage({ onNavigate, onSubmitBooking }: HomePageProps) {
  const [quickBookOpen, setQuickBookOpen] = useState(false);

  return (
    <>
      {/* Full-Width Hero Banner with Seamless Full-Height Doctor Portrait */}
      <section className="bg-primary-container text-on-primary-container relative overflow-hidden pt-gutter-lg lg:py-0">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-center lg:min-h-[500px] xl:min-h-[540px]">
          {/* Left: Bold Headline + Dual White Pill CTAs */}
          <div className="lg:col-span-4 flex flex-col gap-gutter-lg lg:py-gutter-xl z-10">
            <div className="flex flex-col gap-gutter-xs">
              <h1 className="font-display text-[22px] leading-[28px] sm:text-[24px] sm:leading-[30px] md:text-[26px] md:leading-[32px] tracking-[-0.3px] font-semibold text-on-primary-container text-balance">
                <span className="sm:hidden">Gentle dental care for every smile</span>
                <span className="hidden sm:inline">
                  Pain-free care and lasting results—your smile upgrade starts here.
                </span>
              </h1>
              <p className="inline-flex items-center gap-gutter-sm font-body text-body-md text-on-primary-container text-pretty">
                <DoctorEmblem variant="dark" className="w-8 h-8 shrink-0" />
                <span>Led by {CLINIC_INFO.doctorFull}</span>
              </p>
            </div>

            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap items-center gap-gutter-sm sm:gap-gutter-md">
              <button
                type="button"
                onClick={() => setQuickBookOpen(true)}
                className="inline-flex items-center justify-center gap-gutter-xs sm:gap-gutter-sm px-gutter-md sm:px-gutter-lg py-3 rounded-full bg-surface-container-lowest text-primary hover:bg-surface-variant transition-colors duration-state-change cursor-pointer whitespace-nowrap"
              >
                <span className="font-label text-label-lg">Book online</span>
              </button>
              <a
                href={CLINIC_INFO.phoneHref}
                className="inline-flex items-center justify-center gap-gutter-xs sm:gap-gutter-sm px-gutter-md sm:px-gutter-lg py-3 rounded-full bg-surface-container-lowest text-primary hover:bg-surface-variant transition-colors duration-state-change whitespace-nowrap"
              >
                <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-label text-label-lg">Call to book</span>
              </a>
            </div>

            <span className="hidden sm:inline font-body text-body-sm text-on-primary-container">
              Open Mon–Sat: {CLINIC_INFO.hoursWeekday} · Sun: {CLINIC_INFO.hoursSunday}
            </span>
          </div>

          {/* Center: Full-Height Seamless Hero Portrait of Dr. Saravan Kumar Vemula, BDS */}
          <div className="lg:col-span-4 self-end flex justify-center items-end relative">
            <div className="w-full max-w-[380px] sm:max-w-[420px] lg:max-w-none lg:w-[440px] xl:w-[480px] lg:-mx-8 flex items-end justify-center [-webkit-mask-image:linear-gradient(to_right,transparent_0%,black_12%,black_88%,transparent_100%)] [mask-image:linear-gradient(to_right,transparent_0%,black_12%,black_88%,transparent_100%)]">
              <ClinicImage
                src={CLINIC_IMAGES.doctorHeroTeal}
                alt={`${CLINIC_INFO.doctorFull} at ${CLINIC_INFO.clinicName}`}
                fallbackLabel={CLINIC_INFO.doctorFull}
                className="w-full h-[360px] sm:h-[440px] lg:h-[500px] xl:h-[540px] object-cover object-top block [-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,black_3%,black_100%)] [mask-image:linear-gradient(to_bottom,transparent_0%,black_3%,black_100%)]"
              />
            </div>
          </div>

          {/* Right / Under Photo: Lead Dentist Profile & Credentials */}
          <div className="lg:col-span-4 flex flex-col items-stretch pb-gutter-lg lg:py-gutter-xl z-10">
            <div className="w-full border border-on-primary/40 bg-primary/85 rounded-lg p-gutter-md md:p-gutter-lg text-left flex flex-col gap-gutter-sm">
              <span className="font-label text-label-md text-secondary-container uppercase tracking-wider">
                Meet your dentist
              </span>

              <div className="flex items-start gap-gutter-sm">
                <DoctorEmblem variant="dark" className="w-9 h-9 shrink-0 mt-0.5" />
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-display text-title-lg text-on-primary leading-snug">
                    {CLINIC_INFO.doctorFull}
                  </h2>
                  <p className="font-label text-label-lg text-secondary-container">
                    Lead General Dentist and Bio Clear Specialist — {CLINIC_INFO.clinicName}
                  </p>
                </div>
              </div>

              <p className="font-body text-body-sm text-on-primary/95 leading-relaxed">
                Over a decade of experience in treating dental conditions and performing dental
                procedures, caring for approximately 22,000 patients to date.
              </p>

              <p className="font-body text-body-sm text-on-primary/90 leading-snug pt-gutter-xs border-t border-on-primary/20">
                <span className="font-label text-secondary-container">Education:</span>{' '}
                {CLINIC_INFO.dentalEducation}
              </p>

              <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-on-primary/25">
                <div className="bg-primary-container/60 rounded-md p-gutter-sm flex flex-col gap-0.5">
                  <span className="font-display text-headline-md text-on-primary tabular-nums">
                    10+
                  </span>
                  <span className="font-body text-body-sm text-on-primary/90">
                    Years of experience
                  </span>
                </div>
                <div className="bg-primary-container/60 rounded-md p-gutter-sm flex flex-col gap-0.5">
                  <span className="font-display text-headline-md text-on-primary tabular-nums">
                    22,000
                  </span>
                  <span className="font-body text-body-sm text-on-primary/90">
                    Approximate patients treated
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>


      {/* Popular Treatments & Starting Fees */}
      <section className="max-w-6xl mx-auto px-gutter-md md:px-page-margin py-gutter-xl md:py-section">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-gutter-lg md:mb-gutter-xl">
          <div className="flex flex-col gap-gutter-xs max-w-prose">
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
              Treatments &amp; services
            </h2>
            <p className="font-body text-body-md text-on-surface-variant text-pretty">
              Explore general, restorative, implant, orthodontic and specialist dental services available at our clinic.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md md:gap-gutter-lg items-stretch">
          {HOMEPAGE_TREATMENTS.map((item) => (
            <article
              key={item.id}
              className="h-full bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-sm md:gap-gutter-md"
            >
              <div className="flex flex-col gap-gutter-xs sm:gap-gutter-sm">
                <header className="flex flex-col gap-gutter-xs">
                  <h3 className="font-title text-title-lg text-on-surface">{item.title}</h3>
                  <p className="font-body text-body-sm text-on-surface-variant">{item.subtitle}</p>
                </header>
                <p className="font-body text-body-md text-on-surface-variant">{item.description}</p>
              </div>
              <div className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between">
                <span className="font-body text-body-sm text-on-surface-variant">
                  {item.durationOrVisits}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(item.targetPage, {
                      reason: item.bookingReason,
                      scrollToForm: item.targetPage === 'booking',
                    })
                  }
                  className="font-label text-label-lg text-primary hover:underline cursor-pointer"
                >
                  {item.actionLabel}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Clinic Hours & Directions in Chilakaluripet */}
      <section
        id="clinic-directions"
        className="bg-surface-variant border-t border-outline-variant py-gutter-xl md:py-section"
      >
        <div className="max-w-6xl mx-auto px-gutter-md md:px-page-margin flex flex-col gap-gutter-xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-center">
          <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
                Visit us in Chilakaluripet
              </h2>
              <p className="font-body text-body-md text-on-surface-variant text-pretty">
                Located opposite Sri Venkateswara Arya Vysya Kalyana Mandapam in Chilakaluripet,
                with ground-floor access and convenient parking.
              </p>
            </div>

            <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-start justify-between gap-gutter-sm md:gap-gutter-md pb-gutter-sm md:pb-gutter-md border-b border-outline-variant">
                <span className="font-title text-title-md text-on-surface">
                  <span className="sm:hidden">Mon – Sat</span>
                  <span className="hidden sm:inline">Monday – Saturday</span>
                </span>
                <span className="font-mono text-mono-md text-on-surface tabular-nums">
                  {CLINIC_INFO.hoursWeekday}
                </span>
              </div>
              <div className="flex items-start justify-between gap-gutter-sm md:gap-gutter-md pb-gutter-sm md:pb-gutter-md border-b border-outline-variant">
                <span className="font-title text-title-md text-on-surface">Sunday</span>
                <span className="font-mono text-mono-md text-on-surface-variant tabular-nums">
                  {CLINIC_INFO.hoursSunday}
                </span>
              </div>
              <div className="flex items-start gap-gutter-sm">
                <MapPin className="w-5 h-5 text-primary mt-0.5 shrink-0" aria-hidden="true" />
                <div className="flex flex-col">
                  <span className="font-title text-title-md text-on-surface">
                    {CLINIC_INFO.clinicName}
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    {CLINIC_INFO.address}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-gutter-sm sm:gap-gutter-md">
              <a
                href={CLINIC_INFO.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-primary text-on-primary hover:bg-primary-container transition-colors duration-state-change whitespace-nowrap"
              >
                <Navigation className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-label text-label-lg">Open Google Maps</span>
              </a>
              <a
                href={CLINIC_INFO.phoneHref}
                className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-3 rounded-full border border-outline-variant bg-surface-container-lowest font-mono text-mono-md text-primary hover:border-primary tabular-nums transition-colors duration-state-change whitespace-nowrap"
              >
                <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{CLINIC_INFO.phoneDisplay}</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <ClinicImage
              src={CLINIC_IMAGES.consultationPhoto}
              alt="Dental consultation at Krishna Dental Clinic in Chilakaluripet"
              fallbackLabel="Dental Consultation · Chilakaluripet"
              className="w-full rounded-lg border border-outline-variant object-cover aspect-[4/3]"
            />
          </div>
          </div>

          <ClinicDirectionsMap />
        </div>
      </section>

      <QuickBookingModal
        isOpen={quickBookOpen}
        onClose={() => setQuickBookOpen(false)}
        onSubmitBooking={onSubmitBooking}
      />
    </>
  );
}
