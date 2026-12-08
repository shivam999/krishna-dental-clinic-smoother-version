import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Heart, MessageSquarePlus, Star } from 'lucide-react';
import {
  CLINIC_IMAGES,
  CLINIC_INFO,
  type PageRoute,
  type ShoutOutCategory,
  type ShoutOutItem,
} from '../data/clinic';
import { ClinicImage } from '../components/ClinicImage';
import { DoctorEmblem } from '../components/DoctorEmblem';
import { UpwardSelect } from '../components/UpwardSelect';

interface ShoutOutPageProps {
  shoutouts: ShoutOutItem[];
  appreciatedIds: string[];
  onToggleAppreciate: (id: string) => void;
  onAddShoutOut: (input: {
    authorName: string;
    location: string;
    category: Exclude<ShoutOutCategory, 'all'>;
    treatment: string;
    rating: number;
    message: string;
  }) => void;
  onNavigate: (page: PageRoute, options?: { reason?: string; scrollToForm?: boolean }) => void;
}

const SHOUTOUT_TABS: {
  id: ShoutOutCategory;
  desktopLabel: string;
  mobileLabel: string;
}[] = [
  { id: 'all', desktopLabel: 'All shoutouts', mobileLabel: 'All' },
  { id: 'pain-relief', desktopLabel: 'Pain Relief & Root Canal', mobileLabel: 'Pain Relief' },
  { id: 'preventive', desktopLabel: 'Checkup & Preventive', mobileLabel: 'Preventive' },
  { id: 'restorative', desktopLabel: 'Crowns, Implants & Braces', mobileLabel: 'Restorative' },
];

const TREATMENT_OPTIONS: {
  label: string;
  category: Exclude<ShoutOutCategory, 'all'>;
}[] = [
  { label: 'Root canal & pain relief', category: 'pain-relief' },
  { label: 'Wisdom tooth extraction', category: 'pain-relief' },
  { label: 'Checkup & scaling', category: 'preventive' },
  { label: 'Tooth-colored fillings', category: 'preventive' },
  { label: 'Crowns, dentures & implants', category: 'restorative' },
  { label: 'Braces & aligners', category: 'restorative' },
];

export function ShoutOutPage({
  shoutouts,
  appreciatedIds,
  onToggleAppreciate,
  onAddShoutOut,
  onNavigate,
}: ShoutOutPageProps) {
  const [activeCategory, setActiveCategory] = useState<ShoutOutCategory>('all');
  const [authorName, setAuthorName] = useState('');
  const [location, setLocation] = useState('Chilakaluripet');
  const [treatmentIndex, setTreatmentIndex] = useState(0);
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const visibleShoutouts =
    activeCategory === 'all'
      ? shoutouts
      : shoutouts.filter((item) => item.category === activeCategory);

  const averageRating =
    shoutouts.length > 0
      ? (shoutouts.reduce((sum, item) => sum + item.rating, 0) / shoutouts.length).toFixed(1)
      : '5.0';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmittedSuccess(false);

    const trimmedName = authorName.trim();
    const trimmedLocation = location.trim() || 'Chilakaluripet';
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2) {
      setFormError('Please enter your name to post a shoutout.');
      return;
    }

    if (trimmedMessage.length < 15) {
      setFormError('Please share a brief note (at least 15 characters) about your visit.');
      return;
    }

    const chosen = TREATMENT_OPTIONS[treatmentIndex] ?? TREATMENT_OPTIONS[0];

    onAddShoutOut({
      authorName: trimmedName,
      location: trimmedLocation,
      category: chosen.category,
      treatment: chosen.label,
      rating,
      message: trimmedMessage,
    });

    setAuthorName('');
    setMessage('');
    setRating(5);
    setActiveCategory('all');
    setSubmittedSuccess(true);
  };

  return (
    <>
      {/* Violet Hero Banner */}
      <section className="bg-primary-container text-on-primary-container py-gutter-lg md:py-gutter-xl">
        <div className="max-w-6xl mx-auto px-gutter-md md:px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-center">
          {/* Left: Headline + Dual White Pill CTAs */}
          <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-primary-container tracking-wider uppercase">
                Patient Stories · Palnadu
              </span>
              <h1 className="font-display text-[22px] leading-[28px] sm:text-[24px] sm:leading-[30px] md:text-[26px] md:leading-[32px] tracking-[-0.3px] font-semibold text-on-primary-container text-balance">
                Patient shoutouts &amp; kind words
              </h1>
              <p className="font-body text-body-md text-on-primary-container text-pretty">
                Read what families and neighbors say about their visits with{' '}
                <span className="inline-flex items-center gap-1 align-middle font-medium">
                  <DoctorEmblem variant="dark" className="w-6 h-6 shrink-0" />
                  <span>{CLINIC_INFO.doctorFull.replace('Vemula,', 'Vemula.')}</span>
                </span>
                , or leave a shoutout after your appointment.
              </p>
            </div>

            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap items-center gap-gutter-sm sm:gap-gutter-md">
              <a
                href="#share-shoutout"
                className="inline-flex items-center justify-center gap-gutter-xs sm:gap-gutter-sm px-gutter-md sm:px-gutter-lg py-3 rounded-full bg-surface-container-lowest text-primary hover:bg-surface-variant transition-colors duration-state-change whitespace-nowrap"
              >
                <MessageSquarePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-label text-label-lg">Leave shoutout</span>
              </a>
              <button
                type="button"
                onClick={() => onNavigate('booking', { scrollToForm: true })}
                className="inline-flex items-center justify-center gap-gutter-xs sm:gap-gutter-sm px-gutter-md sm:px-gutter-lg py-3 rounded-full bg-surface-container-lowest text-primary hover:bg-surface-variant transition-colors duration-state-change cursor-pointer whitespace-nowrap"
              >
                <span className="font-label text-label-lg">Book online</span>
              </button>
            </div>
          </div>

          {/* Center: Doctor Portrait with Medical Emblem Crest */}
          <div className="lg:col-span-3 flex justify-center">
            <div className="relative w-44 lg:w-full max-w-xs">
              <ClinicImage
                src={CLINIC_IMAGES.doctorCompassionPatients}
                alt={`${CLINIC_INFO.doctorFull} talking happily with laughing patients at ${CLINIC_INFO.clinicName}`}
                width={821}
                height={1100}
                loading="eager"
                fallbackLabel={CLINIC_INFO.doctorFull}
                className="w-full rounded-lg border border-on-primary/30 object-cover aspect-[3/4]"
              />
              <div
                title="Lead General Dentist and Bio Clear Specialist · BDS"
                className="absolute -bottom-3 -right-3 w-11 h-11 rounded-full bg-surface-container-lowest border-2 border-primary-container text-primary flex items-center justify-center shadow-md"
              >
                <DoctorEmblem variant="light" className="w-8 h-8" />
              </div>
            </div>
          </div>

          {/* Right: Community Rating Summary Callout Box */}
          <div className="lg:col-span-4 flex flex-col items-center gap-gutter-sm md:gap-gutter-md">
            <div className="w-full border border-on-primary/40 bg-primary rounded-lg p-gutter-md md:p-gutter-lg text-center flex flex-col items-center gap-gutter-xs">
              <span className="font-label text-label-lg text-on-primary tracking-wide">
                PATIENT SHOUTOUTS
              </span>
              <div className="flex items-baseline justify-center gap-gutter-xs">
                <span className="font-display text-display-lg-mobile md:text-display-lg text-on-primary tabular-nums">
                  {averageRating} / 5
                </span>
              </div>
              <p className="font-body text-body-sm text-on-primary tabular-nums">
                Based on {shoutouts.length} patient shoutouts from Chilakaluripet &amp; Palnadu
              </p>
            </div>
            <p className="font-body text-body-sm md:text-body-md text-on-primary-container text-center">
              Telugu, English &amp; Hindi care · Transparent fees every visit
            </p>
          </div>
        </div>
      </section>

      {/* Filter Tabs & ShoutOuts Feed */}
      <section className="max-w-6xl mx-auto px-gutter-md md:px-page-margin py-gutter-xl md:py-section">
        <div
          className="flex flex-wrap items-center gap-gutter-xs sm:gap-gutter-sm mb-gutter-lg md:mb-gutter-xl"
          role="tablist"
          aria-label="ShoutOut categories"
        >
          {SHOUTOUT_TABS.map((tab) => {
            const isActive = activeCategory === tab.id;
            const countSuffix = tab.id === 'all' ? ` (${shoutouts.length})` : '';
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
                <span className="sm:hidden">
                  {tab.mobileLabel}
                  {countSuffix}
                </span>
                <span className="hidden sm:inline">
                  {tab.desktopLabel}
                  {countSuffix}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md md:gap-gutter-lg items-stretch">
          {visibleShoutouts.map((item) => {
            const isAppreciated = appreciatedIds.includes(item.id);
            return (
              <article
                key={item.id}
                className="h-full bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-md md:gap-gutter-lg"
              >
                <div className="flex flex-col gap-gutter-sm">
                  <header className="flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-body text-body-sm text-on-surface-variant truncate">
                        {item.treatment} · {item.dateLabel}
                      </span>
                      <span
                        aria-label={`${item.rating} out of 5 stars`}
                        className="inline-flex items-center gap-1 font-mono text-mono-md text-primary bg-surface-variant px-gutter-sm py-0.5 rounded-full tabular-nums shrink-0 whitespace-nowrap"
                      >
                        <Star className="w-3.5 h-3.5 fill-primary text-primary" aria-hidden="true" />
                        <span>{item.rating}.0</span>
                      </span>
                    </div>
                    <h2 className="font-title text-title-lg text-on-surface">{item.authorName}</h2>
                    <p className="font-label text-label-md text-on-surface-variant">
                      {item.location}
                    </p>
                  </header>
                  <p className="font-body text-body-md text-on-surface-variant">
                    &ldquo;{item.message}&rdquo;
                  </p>
                </div>

                <footer className="pt-gutter-sm md:pt-gutter-md border-t border-outline-variant flex items-center justify-between gap-gutter-sm">
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Verified clinic visit
                  </span>
                  <button
                    type="button"
                    aria-pressed={isAppreciated}
                    onClick={() => onToggleAppreciate(item.id)}
                    className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-1 rounded-full border font-mono text-label-md tabular-nums transition-colors duration-state-change cursor-pointer whitespace-nowrap ${
                      isAppreciated
                        ? 'border-primary bg-surface-variant text-primary'
                        : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-primary hover:text-primary'
                    }`}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${isAppreciated ? 'fill-primary text-primary' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{item.appreciations}</span>
                  </button>
                </footer>
              </article>
            );
          })}
        </div>

        {/* Share a ShoutOut Composer */}
        <section
          id="share-shoutout"
          className="mt-gutter-xl md:mt-section bg-surface-variant border border-outline-variant rounded-lg p-gutter-md md:p-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start"
        >
          <div className="lg:col-span-5 flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-headline-md text-on-surface">
              Share your own shoutout
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Visited {CLINIC_INFO.clinicName} recently? Your note helps neighbors in
              Chilakaluripet know what to expect before booking their dental checkup or treatment.
            </p>
            <div className="pt-gutter-xs flex flex-col gap-gutter-xs font-body text-body-sm text-on-surface-variant">
              <span>· Share your experience in English, Telugu, or Hindi</span>
              <span>· Mention the procedure so other patients can find it easily</span>
              <span>· Appears immediately in the shoutouts wall above</span>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Your name</span>
                <input
                  type="text"
                  required
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="e.g. Ramesh Babu"
                  className="w-full rounded border border-outline bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Town / Locality</span>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Chilakaluripet"
                  className="w-full rounded border border-outline bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="shoutout-treatment"
                  className="self-start font-label text-label-md text-on-surface"
                >
                  Treatment received
                </label>
                <UpwardSelect
                  id="shoutout-treatment"
                  ariaLabel="Select treatment received"
                  searchPlaceholder="Type to filter treatment..."
                  value={String(treatmentIndex)}
                  options={TREATMENT_OPTIONS.map((opt, idx) => ({
                    value: String(idx),
                    label: opt.label,
                  }))}
                  onChange={(val) => setTreatmentIndex(Number(val))}
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Experience rating</span>
                <div className="flex flex-wrap items-center gap-gutter-xs pt-1" role="radiogroup" aria-label="Experience rating">
                  {[1, 2, 3, 4, 5].map((starValue) => {
                    const active = starValue <= rating;
                    return (
                      <button
                        key={starValue}
                        type="button"
                        role="radio"
                        aria-checked={rating === starValue}
                        aria-label={`${starValue} star${starValue > 1 ? 's' : ''}`}
                        onClick={() => setRating(starValue)}
                        className={`inline-flex items-center justify-center w-11 h-11 rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'border-primary bg-surface-variant text-primary'
                            : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-primary'
                        }`}
                      >
                        <Star
                          className={`w-4 h-4 ${active ? 'fill-primary text-primary' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Your shoutout</span>
              <textarea
                rows={3}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell others how your consultation or treatment went with Dr. Saravan Kumar Vemula..."
                className="w-full rounded border border-outline bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </label>

            {formError && (
              <div
                role="alert"
                className="bg-error-container border border-error rounded-lg p-gutter-sm flex items-start gap-gutter-sm text-on-error-container"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="font-body text-body-sm">{formError}</span>
              </div>
            )}

            {submittedSuccess && (
              <div
                role="status"
                className="bg-surface-variant border border-primary rounded-lg p-gutter-sm flex items-start gap-gutter-sm text-on-surface"
              >
                <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                <span className="font-body text-body-sm">
                  Thank you for your shoutout! It is now live on the wall above.
                </span>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-primary text-on-primary hover:bg-primary-container transition-colors duration-state-change cursor-pointer whitespace-nowrap"
              >
                <MessageSquarePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-label text-label-lg">Post shoutout</span>
              </button>
            </div>
          </form>
        </section>
      </section>
    </>
  );
}
