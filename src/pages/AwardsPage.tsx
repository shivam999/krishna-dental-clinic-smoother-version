import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Phone, ShieldCheck, X } from 'lucide-react';
import {
  CLINIC_AWARDS,
  CLINIC_CREDENTIALS,
  CLINIC_IMAGES,
  CLINIC_INFO,
  type AwardCategory,
  type AwardItem,
  type PageRoute,
} from '../data/clinic';
import { ClinicImage } from '../components/ClinicImage';

interface AwardsPageProps {
  onNavigate: (page: PageRoute, options?: { reason?: string; scrollToForm?: boolean }) => void;
}

const AWARD_TABS: {
  id: AwardCategory;
  desktopLabel: string;
  mobileLabel: string;
}[] = [
  { id: 'all', desktopLabel: 'All recognitions', mobileLabel: 'All' },
  { id: 'clinical', desktopLabel: 'Training & Education', mobileLabel: 'Training' },
  
  { id: 'accreditation', desktopLabel: 'Memberships', mobileLabel: 'Membership' },
];

export function AwardsPage({ onNavigate }: AwardsPageProps) {
  const [activeCategory, setActiveCategory] = useState<AwardCategory>('all');
  const [selectedAward, setSelectedAward] = useState<AwardItem | null>(null);

  useEffect(() => {
    if (!selectedAward) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedAward(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedAward]);

  const visibleAwards =
    activeCategory === 'all'
      ? CLINIC_AWARDS
      : CLINIC_AWARDS.filter((award) => award.category === activeCategory);

  return (
    <>
      {/* Violet Hero Banner */}
      <section className="bg-primary-container text-on-primary-container py-gutter-lg md:py-gutter-xl">
        <div className="max-w-6xl mx-auto px-gutter-md md:px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-center">
          {/* Left: Headline + Dual White Pill CTAs */}
          <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-primary-container tracking-wider uppercase">
                {CLINIC_INFO.doctorFull}
              </span>
              <h1 className="font-display text-[22px] leading-[28px] sm:text-[24px] sm:leading-[30px] md:text-[26px] md:leading-[32px] tracking-[-0.3px] font-semibold text-on-primary-container text-balance">
                Awards &amp; certifications
              </h1>
              <p className="font-body text-body-md text-on-primary-container text-pretty">
                Explore Dr. Saravan Kumar Vemula’s professional training, continuing dental education, clinical masterclasses and membership certificates.
              </p>
            </div>

            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap items-center gap-gutter-sm sm:gap-gutter-md">
              <button
                type="button"
                onClick={() => onNavigate('booking', { scrollToForm: true })}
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
          </div>

          {/* Center: Doctor Treating Patient */}
          <div className="lg:col-span-3 flex justify-center">
            <ClinicImage
              src={CLINIC_IMAGES.doctorTreatingPatient}
              alt={`${CLINIC_INFO.doctorFull} treating a patient at ${CLINIC_INFO.clinicName}`}
              width={821}
              height={1100}
              loading="eager"
              fallbackLabel={CLINIC_INFO.doctorFull}
              className="w-44 lg:w-full max-w-xs rounded-lg border border-on-primary/30 object-cover aspect-[3/4]"
            />
          </div>

          {/* Right: Recognition Summary Callout Box */}
          <div className="lg:col-span-4 flex flex-col items-center gap-gutter-sm md:gap-gutter-md">
            <div className="w-full border border-on-primary/40 bg-primary rounded-lg p-gutter-md md:p-gutter-lg text-center flex flex-col items-center gap-gutter-xs">
              <span className="font-label text-label-lg text-on-primary tracking-wide">
                CREDENTIALS & RECOGNITION
              </span>
              <div className="flex items-baseline justify-center gap-gutter-xs">
                <span className="font-display text-display-lg-mobile md:text-display-lg text-on-primary tabular-nums">
                  9 certificates
                </span>
              </div>
              <p className="font-body text-body-sm text-on-primary">
                Training, education & membership
              </p>
            </div>
            <p className="font-body text-body-sm md:text-body-md text-on-primary-container text-center">
              Certificates supplied by the clinic
            </p>
          </div>
        </div>
      </section>

      {/* Filter Tabs & Awards Grid */}
      <section className="max-w-6xl mx-auto px-gutter-md md:px-page-margin py-gutter-xl md:py-section">
        {CLINIC_AWARDS.length > 0 && (
          <div
            className="flex flex-wrap items-center gap-gutter-xs sm:gap-gutter-sm mb-gutter-lg md:mb-gutter-xl"
            role="tablist"
            aria-label="Award categories"
          >
            {AWARD_TABS.map((tab) => {
              const isActive = activeCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveCategory(tab.id)}
                  className={`px-gutter-md py-2 rounded-full font-label text-label-md sm:text-label-lg transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-primary text-on-primary'
                      : 'border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-primary hover:text-primary'
                  }`}
                >
                  <span className="sm:hidden">{tab.mobileLabel}</span>
                  <span className="hidden sm:inline">{tab.desktopLabel}</span>
                </button>
              );
            })}
          </div>

        )}

        {visibleAwards.length === 0 && (
          <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-lowest p-8 md:p-12 text-center">
            <h2 className="font-title text-title-lg text-on-surface">Awards & certifications</h2>
            <p className="mt-2 max-w-2xl mx-auto font-body text-body-md text-on-surface-variant">
              The certificates below document continuing education, hands-on clinical training, professional development and membership. Select any certificate to view its details.
            </p>
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md md:gap-gutter-lg items-stretch">
          {visibleAwards.map((award) => (
            <article
              key={award.id}
              className="h-full bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-md md:gap-gutter-lg"
            >
              <button
                type="button"
                onClick={() => setSelectedAward(award)}
                className="block w-full overflow-hidden rounded-lg border border-outline-variant bg-surface-variant cursor-zoom-in"
                aria-label={`View ${award.title} certificate`}
              >
                <img
                  src={award.image}
                  alt={`${award.title} certificate`}
                  width={award.imageWidth}
                  height={award.imageHeight}
                  className="w-full aspect-[4/3] object-contain bg-surface"
                  loading="lazy"
                  decoding="async"
                />
              </button>
              <div className="flex flex-col gap-gutter-xs sm:gap-gutter-sm">
                <header className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-label text-label-md text-on-surface-variant">
                      {award.categoryLabel} · {award.location}
                    </span>
                    <span className="font-mono text-mono-md text-primary bg-surface-variant px-gutter-sm py-0.5 rounded-full tabular-nums shrink-0 whitespace-nowrap">
                      {award.year}
                    </span>
                  </div>
                  <h2 className="font-title text-title-lg text-on-surface">{award.title}</h2>
                  <p className="font-body text-body-sm text-primary">{award.organization}</p>
                </header>
                <p className="font-body text-body-md text-on-surface-variant">
                  {award.description}
                </p>
              </div>
              <footer className="pt-gutter-sm md:pt-gutter-md border-t border-outline-variant flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-on-surface-variant truncate">
                  {award.recipient}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedAward(award)}
                  className="font-label text-label-lg text-primary hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                >
                  Certificate details
                </button>
              </footer>
            </article>
          ))}
        </div>

        {/* Clinical Standards & Registrations Strip */}
        <div className="mt-gutter-xl md:mt-section bg-surface-variant border border-outline-variant rounded-lg p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs max-w-2xl">
              <h2 className="font-headline text-headline-md text-on-surface">
                Professional development
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                These certificates reflect ongoing learning across restorative dentistry, implant protocols, orthodontic-related care and endodontics.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('booking', { scrollToForm: true })}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-primary text-on-primary hover:bg-primary-container transition-colors duration-state-change shrink-0 cursor-pointer whitespace-nowrap self-start md:self-auto"
            >
              <span className="font-label text-label-lg">
                Book a consultation
              </span>
            </button>
          </div>

          {CLINIC_CREDENTIALS.length === 0 && (
            <p className="rounded-xl bg-surface-container-lowest border border-outline-variant p-5 font-body text-body-sm text-on-surface-variant">
              Additional statutory registrations and clinic compliance documents are not represented by this certificate gallery.
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
            {CLINIC_CREDENTIALS.map((cred) => (
              <div
                key={cred.title}
                className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-xs"
              >
                <div className="flex items-center gap-gutter-xs text-primary">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="font-label text-label-md">{cred.label}</span>
                </div>
                <h3 className="font-title text-title-md text-on-surface">{cred.title}</h3>
                <p className="font-body text-body-sm text-on-surface-variant">{cred.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Citation Detail Modal */}
      {selectedAward && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="award-modal-title"
          className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-xs flex items-center justify-center p-gutter-sm sm:p-gutter-md pb-[max(0.75rem,env(safe-area-inset-bottom))] overflow-y-auto"
          onClick={() => setSelectedAward(null)}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] max-h-[90dvh] overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg md:p-gutter-xl my-auto flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-sm text-primary">
                <Award className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span className="font-label text-label-md">
                  {selectedAward.categoryLabel} · {selectedAward.year}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAward(null)}
                aria-label="Close certificate details"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full border border-outline-variant text-on-surface-variant hover:border-primary hover:text-primary transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <img
              src={selectedAward.image}
              alt={`${selectedAward.title} certificate`}
              width={selectedAward.imageWidth}
              height={selectedAward.imageHeight}
              decoding="async"
              className="w-full max-h-64 object-contain rounded-lg border border-outline-variant bg-surface"
            />
            <div className="flex flex-col gap-gutter-xs">
              <h2 id="award-modal-title" className="font-headline text-headline-md text-on-surface">
                {selectedAward.title}
              </h2>
              <p className="font-title text-title-md text-primary">{selectedAward.organization}</p>
            </div>

            <p className="font-body text-body-md text-on-surface-variant">
              {selectedAward.citation}
            </p>

            <div className="bg-surface-container-low border border-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-body text-body-sm text-on-surface-variant">Recipient</span>
                <span className="font-label text-label-md text-on-surface">
                  {selectedAward.recipient}
                </span>
              </div>
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-body text-body-sm text-on-surface-variant">Location</span>
                <span className="font-label text-label-md text-on-surface">
                  {selectedAward.location}
                </span>
              </div>
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-body text-body-sm text-on-surface-variant">Year awarded</span>
                <span className="font-mono text-mono-md text-primary tabular-nums">
                  {selectedAward.year}
                </span>
              </div>
            </div>

            <div className="pt-gutter-xs flex flex-wrap items-center justify-between gap-gutter-sm md:gap-gutter-md">
              <span className="inline-flex items-center gap-gutter-xs font-body text-body-sm text-on-surface-variant">
                <CheckCircle2 className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
                <span>Certificate supplied by the clinic</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedAward(null);
                  onNavigate('booking', { scrollToForm: true });
                }}
                className="inline-flex items-center justify-center px-gutter-lg py-2.5 rounded-full bg-primary text-on-primary hover:bg-primary-container font-label text-label-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Book visit
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
