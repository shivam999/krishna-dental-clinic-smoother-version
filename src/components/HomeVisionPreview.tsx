import { ArrowRight } from 'lucide-react';
import { VISION_PILLARS, VISION_POSITIONING } from '../data/vision';

interface HomeVisionPreviewProps {
  onReadFullVision: () => void;
}

export function HomeVisionPreview({ onReadFullVision }: HomeVisionPreviewProps) {
  return (
    <section
      aria-labelledby="home-vision-heading"
      className="bg-surface border-t border-outline-variant/80 py-gutter-xl md:py-section"
    >
      <div className="max-w-6xl mx-auto px-gutter-md md:px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-start">
        {/* Left Column: Positioning & Concise Mission */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-md vision-reveal">
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-label text-label-md text-primary tracking-wide">
              {VISION_POSITIONING.brand}
              <span aria-hidden="true" className="mx-2 text-outline">
                ·
              </span>
              {VISION_POSITIONING.tagline}
            </p>
            <h2
              id="home-vision-heading"
              className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance"
            >
              {VISION_POSITIONING.conciseTitle}
            </h2>
            <p className="font-title text-title-md text-on-surface-variant">
              {VISION_POSITIONING.subtagline}
            </p>
          </div>

          <p className="font-body text-body-md text-on-surface-variant leading-relaxed text-pretty">
            {VISION_POSITIONING.conciseLead}
          </p>

          <p className="font-body text-body-md font-medium text-on-surface text-pretty">
            {VISION_POSITIONING.conciseClosing}
          </p>

          <div className="pt-gutter-xs">
            <button
              type="button"
              onClick={onReadFullVision}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-2.5 rounded-full border border-outline-variant bg-surface-container-lowest text-primary hover:border-primary transition-colors duration-state-change font-label text-label-lg cursor-pointer whitespace-nowrap"
            >
              <span>Our Vision &amp; Clinical Philosophy</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Right Column: Four Core Pillars */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          {VISION_PILLARS.map((pillar) => (
            <article
              key={pillar.title}
              className="vision-reveal bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-sm transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-primary/45 motion-reduce:transition-none motion-reduce:hover:transform-none"
            >
              <span className="font-mono text-label-md text-primary tabular-nums">
                {pillar.index}
              </span>
              <div className="flex flex-col gap-gutter-xs">
                <h3 className="font-title text-title-lg text-on-surface">{pillar.title}</h3>
                <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
                  {pillar.description}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
