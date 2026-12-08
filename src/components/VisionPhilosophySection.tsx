import { Check } from 'lucide-react';
import { CLINIC_IMAGES, CLINIC_INFO } from '../data/clinic';
import {
  CLINICAL_APPROACH_POINTS,
  PROFESSIONAL_INTERESTS,
} from '../data/vision';
import { ClinicImage } from './ClinicImage';

interface VisionPhilosophySectionProps {
  showHeader?: boolean;
}

export function VisionPhilosophySection({ showHeader = true }: VisionPhilosophySectionProps) {
  return (
    <section
      id="vision-philosophy"
      aria-labelledby={showHeader ? 'vision-philosophy-heading' : undefined}
      aria-label={showHeader ? undefined : 'Clinical philosophy chapters'}
      className="bg-surface border-t border-outline-variant py-gutter-xl md:py-16"
    >
      <div className="max-w-6xl mx-auto px-gutter-md md:px-page-margin flex flex-col gap-gutter-xl md:gap-12">
        {/* Optional Section Header */}
        {showHeader && (
          <header className="flex flex-col gap-gutter-sm max-w-3xl vision-reveal">
            <p className="font-label text-label-md text-primary tracking-wide">
              {CLINIC_INFO.clinicName}
              <span aria-hidden="true" className="mx-2 text-outline">
                ·
              </span>
              {CLINIC_INFO.doctorFull}
            </p>
            <h2
              id="vision-philosophy-heading"
              className="font-display text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance"
            >
              Our Vision &amp; Clinical Philosophy
            </h2>
            <p className="font-title text-title-lg text-on-surface-variant text-pretty">
              Bringing Metropolitan-Standard Dentistry to Chilakaluripet
            </p>
          </header>
        )}

        {/* Editorial Two-Column Layout: Sticky Teal-Harmonized Poster + Five Chapters */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl xl:gap-12 items-start">
          {/* Left Rail: Trusted Care, Close to Home Poster */}
          <aside className="lg:col-span-4 lg:sticky lg:top-28 flex flex-col items-center lg:items-stretch">
            <figure className="w-full max-w-[380px] lg:max-w-none rounded-xl overflow-hidden border border-primary/25 bg-surface-container-lowest shadow-[0_18px_42px_-16px_rgba(7,94,99,0.28)]">
              <div className="bg-primary-container">
                <ClinicImage
                  src={CLINIC_IMAGES.visionPoster}
                  alt="Trusted Care, Close to Home — Compassionate care for your health, featuring Dr. Saravan Kumar Vemula at Krishna Dental Clinic"
                  width={896}
                  height={1200}
                  fallbackLabel={CLINIC_INFO.doctorFull}
                  className="w-full h-auto block object-cover"
                />
              </div>
              <figcaption className="px-gutter-md py-3 bg-surface-container-lowest border-t border-outline-variant/80 flex flex-col gap-0.5">
                <span className="font-title text-title-md text-on-surface leading-snug">
                  {CLINIC_INFO.doctorFull}
                </span>
                <span className="font-body text-body-sm text-on-surface-variant">
                  {CLINIC_INFO.clinicName} · {CLINIC_INFO.locationShort}
                </span>
              </figcaption>
            </figure>
          </aside>

          {/* Right Rail: Five Editorial Philosophy Chapters */}
          <div className="lg:col-span-8 flex flex-col divide-y divide-outline-variant border-t border-outline-variant lg:border-t-0">
            {/* 01. A Vision Beyond Conventional Dentistry */}
            <article className="vision-reveal pt-gutter-lg pb-gutter-lg lg:pt-0 md:pb-10 flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-mono text-label-md text-primary tabular-nums">01</span>
                <h3 className="font-headline text-headline-md text-on-surface text-balance">
                  A Vision Beyond Conventional Dentistry
                </h3>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Metropolitan standards in a Tier-2 town
                </p>
              </div>
              <div className="flex flex-col gap-gutter-md max-w-prose">
                <p className="font-body text-body-md text-on-surface leading-relaxed text-pretty">
                  Dr. Saravan Kumar Vemula believes that access to advanced dental care should not
                  depend on the city a person lives in or their ability to travel to a metropolitan
                  hospital.
                </p>
                <p className="font-body text-body-md text-on-surface-variant leading-relaxed text-pretty">
                  His vision is to bring metropolitan-standard dental treatment, modern clinical
                  techniques, advanced dental technologies and patient-focused care to
                  Chilakaluripet — while keeping treatment affordable and accessible to the local
                  community.
                </p>
                <p className="font-body text-body-md text-on-surface-variant leading-relaxed text-pretty">
                  He believes that people living in smaller towns deserve the same commitment to
                  clinical excellence, treatment planning, technology and quality of care that
                  patients expect from leading metropolitan dental centres.
                </p>
              </div>
            </article>

            {/* 02. Excellence Without Unnecessary Expense */}
            <article className="vision-reveal py-gutter-lg md:py-10 flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-mono text-label-md text-primary tabular-nums">02</span>
                <h3 className="font-headline text-headline-md text-on-surface text-balance">
                  Excellence Without Unnecessary Expense
                </h3>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Affordable care with clinical responsibility
                </p>
              </div>
              <div className="flex flex-col gap-gutter-md">
                <div className="flex flex-col gap-gutter-sm max-w-prose">
                  <p className="font-body text-body-md text-on-surface leading-relaxed text-pretty">
                    At Krishna Dental Clinic, the goal is not simply to provide dental treatment. It
                    is to make quality dentistry accessible.
                  </p>
                  <p className="font-body text-body-md text-on-surface-variant leading-relaxed text-pretty">
                    Dr. Saravan believes that advanced dental care and affordability should go hand
                    in hand. His approach focuses on:
                  </p>
                </div>

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm md:gap-gutter-md">
                  {CLINICAL_APPROACH_POINTS.map((point) => (
                    <li
                      key={point}
                      className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md flex items-start gap-gutter-sm transition-colors duration-200 hover:border-primary/45"
                    >
                      <Check
                        className="w-4 h-4 text-primary shrink-0 mt-1"
                        strokeWidth={2.25}
                        aria-hidden="true"
                      />
                      <span className="font-body text-body-sm md:text-body-md text-on-surface leading-relaxed">
                        {point}
                      </span>
                    </li>
                  ))}
                </ul>

                <p className="font-body text-body-md font-medium text-on-surface max-w-prose text-pretty">
                  Every patient deserves to understand their dental condition, available treatment
                  options and expected outcomes.
                </p>
              </div>
            </article>

            {/* 03. A Continuous Learner, Always Advancing */}
            <article className="vision-reveal py-gutter-lg md:py-10 flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-mono text-label-md text-primary tabular-nums">03</span>
                <h3 className="font-headline text-headline-md text-on-surface text-balance">
                  A Continuous Learner, Always Advancing
                </h3>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Ongoing professional development
                </p>
              </div>
              <div className="flex flex-col gap-gutter-md max-w-prose">
                <p className="font-body text-body-md text-on-surface leading-relaxed text-pretty">
                  Dentistry continues to evolve through research, technology, materials and clinical
                  innovation.
                </p>
                <p className="font-body text-body-md text-on-surface-variant leading-relaxed text-pretty">
                  Dr. Saravan is committed to continuous learning and professional development. He
                  actively explores modern dental concepts, attends professional learning
                  opportunities and works to incorporate relevant advancements into clinical
                  practice.
                </p>

                <div className="bg-surface-container-low border border-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-primary">
                    Areas of professional interest
                  </span>
                  <p className="font-body text-body-md text-on-surface leading-relaxed">
                    {PROFESSIONAL_INTERESTS.map((interest, idx) => (
                      <span key={interest}>
                        {interest}
                        {idx < PROFESSIONAL_INTERESTS.length - 1 && (
                          <span aria-hidden="true" className="mx-2 text-outline">
                            ·
                          </span>
                        )}
                      </span>
                    ))}
                  </p>
                </div>

                <p className="font-body text-body-md font-medium text-on-surface leading-relaxed text-pretty">
                  For him, learning is not a destination. It is an ongoing responsibility towards
                  every patient who places their trust in his care.
                </p>
              </div>
            </article>

            {/* 04. Mentoring the Next Generation of Dentists */}
            <article className="vision-reveal py-gutter-lg md:py-10 flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-mono text-label-md text-primary tabular-nums">04</span>
                <h3 className="font-headline text-headline-md text-on-surface text-balance">
                  Mentoring the Next Generation of Dentists
                </h3>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Teaching and clinical knowledge sharing
                </p>
              </div>
              <div className="flex flex-col gap-gutter-md max-w-prose">
                <p className="font-body text-body-md text-on-surface leading-relaxed text-pretty">
                  Beyond clinical practice, Dr. Saravan values teaching, knowledge sharing and
                  mentoring dental students.
                </p>
                <p className="font-body text-body-md text-on-surface-variant leading-relaxed text-pretty">
                  He believes that the future of dentistry depends on developing skilled, ethical,
                  confident and compassionate dental professionals. By sharing clinical knowledge,
                  discussing treatment approaches and encouraging continuous learning, he hopes to
                  contribute to the professional development of aspiring dentists.
                </p>
                <blockquote className="py-gutter-md border-y border-outline-variant">
                  <p className="font-title text-title-lg text-primary text-pretty">
                    &ldquo;Knowledge becomes more valuable when it is shared.&rdquo;
                  </p>
                </blockquote>
              </div>
            </article>

            {/* 05. A Commitment to Chilakaluripet and Its Community */}
            <article className="vision-reveal pt-gutter-lg md:pt-10 flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-mono text-label-md text-primary tabular-nums">05</span>
                <h3 className="font-headline text-headline-md text-on-surface text-balance">
                  A Commitment to Chilakaluripet and Its Community
                </h3>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Long-term trust through ethical, transparent care
                </p>
              </div>
              <div className="flex flex-col gap-gutter-md max-w-prose">
                <p className="font-body text-body-md text-on-surface leading-relaxed text-pretty">
                  Krishna Dental Clinic represents a long-term commitment to bringing modern dental
                  care closer to the people of Chilakaluripet and surrounding communities.
                </p>
                <p className="font-body text-body-md text-on-surface-variant leading-relaxed text-pretty">
                  The ambition is to build a clinic where patients can access contemporary dental
                  treatment, receive honest guidance and experience care built around clinical
                  responsibility and individual needs.
                </p>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
