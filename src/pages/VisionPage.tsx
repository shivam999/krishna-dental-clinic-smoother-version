import { Calendar, Phone } from 'lucide-react';
import { CLINIC_INFO, type PageRoute } from '../data/clinic';
import { VISION_PILLARS, VISION_POSITIONING } from '../data/vision';
import { DoctorEmblem } from '../components/DoctorEmblem';
import { VisionPhilosophySection } from '../components/VisionPhilosophySection';

interface VisionPageProps {
  onNavigate: (page: PageRoute, options?: { reason?: string; scrollToForm?: boolean }) => void;
}

export function VisionPage({ onNavigate }: VisionPageProps) {
  return (
    <>
      {/* Teal Hero Banner */}
      <section className="bg-primary-container text-on-primary-container py-gutter-lg md:py-gutter-xl">
        <div className="max-w-6xl mx-auto px-gutter-md md:px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-center">
          {/* Left: Vision Headline, Mission Summary & CTAs */}
          <div className="lg:col-span-6 flex flex-col gap-gutter-lg vision-reveal">
            <div className="flex flex-col gap-gutter-xs">
              <span className="inline-flex items-center gap-gutter-xs font-label text-label-md text-secondary-container tracking-wider uppercase">
                <DoctorEmblem variant="dark" className="w-6 h-6 shrink-0" />
                <span>
                  {VISION_POSITIONING.brand} · {VISION_POSITIONING.tagline}
                </span>
              </span>
              <h1 className="font-display text-[22px] leading-[28px] sm:text-[26px] sm:leading-[32px] md:text-headline-lg tracking-[-0.4px] font-semibold text-on-primary-container text-balance">
                Our Vision &amp; Clinical Philosophy
              </h1>
              <p className="font-title text-title-md text-secondary-container/95">
                Bringing Metropolitan-Standard Dentistry to Chilakaluripet
              </p>
              <p className="font-body text-body-md text-on-primary-container/95 leading-relaxed text-pretty pt-gutter-xs">
                {VISION_POSITIONING.conciseLead}
              </p>
              <p className="font-body text-body-md font-medium text-on-primary-container text-pretty">
                {VISION_POSITIONING.conciseClosing}
              </p>
            </div>

            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap items-center gap-gutter-sm sm:gap-gutter-md">
              <button
                type="button"
                onClick={() => onNavigate('booking', { scrollToForm: true })}
                className="inline-flex items-center justify-center gap-gutter-xs sm:gap-gutter-sm px-gutter-md sm:px-gutter-lg py-3 rounded-full bg-surface-container-lowest text-primary hover:bg-surface-variant transition-colors duration-state-change cursor-pointer whitespace-nowrap"
              >
                <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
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

          {/* Right: Four Core Pillars Grid */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm md:gap-gutter-md">
            {VISION_PILLARS.map((pillar) => (
              <div
                key={pillar.title}
                tabIndex={0}
                className="vision-pillar-aura border border-on-primary/25 bg-primary/75 rounded-lg p-gutter-md flex flex-col gap-gutter-xs select-none"
              >
                <span className="font-mono text-label-md text-secondary-container tabular-nums">
                  {pillar.index}
                </span>
                <h2 className="font-title text-title-md text-on-primary-container">
                  {pillar.title}
                </h2>
                <p className="font-body text-body-sm text-on-primary-container/90 leading-relaxed">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Complete Five-Chapter Editorial Vision & Clinical Philosophy */}
      <VisionPhilosophySection showHeader={false} />
    </>
  );
}
