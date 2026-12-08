import { Check } from 'lucide-react';
import { CLINIC_IMAGES, CLINIC_INFO } from '../data/clinic';
import { VISION_PAGE } from '../data/vision';
import { ClinicImage } from './ClinicImage';

export function VisionPhilosophySection() {
  return (
    <section
      id="vision-philosophy"
      aria-label="Our approach"
      className="bg-surface border-t border-outline-variant py-gutter-xl md:py-16"
    >
      <div className="max-w-6xl mx-auto px-gutter-md md:px-page-margin">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl xl:gap-12 items-start">
          {/* Left Rail: Sticky Poster on Desktop, Smaller Centred Card on Mobile */}
          <aside className="lg:col-span-4 lg:sticky lg:top-28 flex justify-center lg:block">
            <figure className="w-full max-w-[260px] mx-auto lg:max-w-none lg:mx-0 rounded-xl overflow-hidden border border-primary/25 bg-surface-container-lowest shadow-[0_18px_42px_-16px_rgba(7,94,99,0.28)]">
              <div className="bg-primary-container">
                <ClinicImage
                  src={CLINIC_IMAGES.visionPoster}
                  alt={`Trusted Care, Close to Home — ${CLINIC_INFO.doctorFull} at ${CLINIC_INFO.clinicName}`}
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

          {/* Right Column: Data-Driven Philosophy Sections */}
          <div className="lg:col-span-8 flex flex-col divide-y divide-outline-variant border-t border-outline-variant lg:border-t-0">
            {VISION_PAGE.sections.map((section, sectionIdx) => (
              <article
                key={section.id}
                id={section.id}
                className={`vision-reveal flex flex-col gap-gutter-md ${
                  sectionIdx === 0
                    ? 'pt-gutter-lg pb-gutter-lg lg:pt-0 md:pb-10'
                    : sectionIdx === VISION_PAGE.sections.length - 1
                      ? 'pt-gutter-lg md:pt-10'
                      : 'py-gutter-lg md:py-10'
                }`}
              >
                <div className="flex flex-col gap-gutter-xs">
                  <p className="font-label text-label-md text-primary uppercase tracking-wider">
                    {section.kicker}
                  </p>
                  <h2 className="font-serif font-semibold text-[1.625rem] sm:text-[1.875rem] leading-[1.2] tracking-tight text-on-surface text-balance">
                    {section.title}
                  </h2>
                </div>

                <div className="flex flex-col gap-gutter-md max-w-prose">
                  {section.paragraphs.map((paragraph, pIdx) => (
                    <p
                      key={paragraph}
                      className={
                        pIdx === 0
                          ? 'font-body text-body-lg text-on-surface leading-relaxed text-pretty'
                          : 'font-body text-body-md text-on-surface-variant leading-relaxed text-pretty'
                      }
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>

                {section.points && section.points.length > 0 && (
                  <div className="flex flex-col gap-gutter-sm max-w-prose">
                    {section.pointsIntro && (
                      <p className="font-body text-body-md font-medium text-on-surface">
                        {section.pointsIntro}
                      </p>
                    )}
                    <ul className="flex flex-col gap-3">
                      {section.points.map((point) => (
                        <li
                          key={point}
                          className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface leading-relaxed"
                        >
                          <Check
                            className="w-5 h-5 text-primary shrink-0 mt-0.5"
                            strokeWidth={2.25}
                            aria-hidden="true"
                          />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {section.chips && section.chips.length > 0 && (
                  <div className="flex flex-col gap-gutter-sm max-w-prose pt-gutter-xs">
                    {section.chipsLabel && (
                      <p className="font-label text-label-md text-primary-container uppercase tracking-wider">
                        {section.chipsLabel}
                      </p>
                    )}
                    <ul className="flex flex-wrap gap-2">
                      {section.chips.map((chip) => (
                        <li
                          key={chip}
                          className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant font-label text-label-lg text-primary-container"
                        >
                          {chip}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {section.quote && (
                  <blockquote className="border-l-4 border-primary pl-5 py-1 my-1 max-w-prose">
                    <p className="font-serif font-medium text-[1.375rem] sm:text-[1.625rem] leading-[1.35] text-primary-container text-pretty">
                      “{section.quote}”
                    </p>
                  </blockquote>
                )}

                {section.outro && (
                  <p className="font-body text-body-md font-medium text-on-surface leading-relaxed max-w-prose text-pretty">
                    {section.outro}
                  </p>
                )}
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
