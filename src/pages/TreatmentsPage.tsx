import { useState } from 'react';
import { CLINIC_IMAGES, CLINIC_INFO, HOMEPAGE_TREATMENTS, type PageRoute } from '../data/clinic';
import { ClinicImage } from '../components/ClinicImage';

const SERVICES: readonly [title: string, description: string, bookingReason: string][] = [
  ['Bioclear specialist treatment', 'Advanced restorative technique for selected cases.', 'Bioclear treatment consultation'],
  ['Biomimetic dentistry', 'Conservative restorative care focused on preserving natural tooth structure.', 'Biomimetic dentistry consultation'],
  ['Bredent implant system', 'Dental implant consultation and implant services using the Bredent system.', 'Bredent dental implant consultation'],
  ['Full mouth rehabilitation', 'Comprehensive planning to restore oral function, bite and appearance.', 'Full mouth rehabilitation'],
  ['Laser dentistry', 'Laser-assisted dental procedures where clinically appropriate.', 'Laser dentistry consultation'],
  ['TMD treatment', 'Assessment and management planning for temporomandibular disorders.', 'TMD / jaw joint treatment'],
  ['Deprogrammers & sports splints', 'Oral appliances selected and fitted according to individual needs.', 'Deprogrammers / sports splints'],
  ['Orthodontics – MBT, self-ligating & PITS', 'Orthodontic treatment options based on individual assessment.', 'Orthodontics (MBT / self-ligating / PITS)'],
  ['Myofunctional appliances', 'Appliance options following orthodontic and functional assessment.', 'Myofunctional appliances'],
  ['Invisalign & clear aligners', 'Aligner-based orthodontic correction for suitable cases.', 'Invisalign / clear aligner treatment'],
  ['Crowns & bridges', 'Fixed restorative solutions to protect or replace teeth.', 'Crowns, Bridges, or Dentures'],
  ['Root canal treatment', 'Endodontic care to manage infection and preserve natural teeth where possible.', 'Toothache / Root Canal Consultation'],
  ['Periodontal flap surgery', 'Gum surgery with laser-assisted or non-laser approaches as clinically indicated.', 'Periodontal flap surgery'],
  ['General dental checkups & cleaning', 'Routine oral health examination and preventive care.', 'General Checkup & Cleaning'],
  ['Tooth extraction & wisdom tooth care', 'Assessment and treatment planning for teeth requiring removal.', 'Tooth Extraction / Wisdom Tooth'],
  ['Teeth whitening & veneers', 'Cosmetic options based on tooth condition and patient goals.', 'Teeth Whitening & Veneers'],
];

export function TreatmentsPage({ onNavigate }: { onNavigate: (page: PageRoute, options?: { reason?: string; scrollToForm?: boolean }) => void }) {
  const [filter, setFilter] = useState('All');
  const groups = ['All', 'Restorative', 'Implants', 'Orthodontics', 'Laser & Gum', 'TMD & Appliances', 'General & Cosmetic'];
  const classify = (title: string) =>
    title.toLowerCase().includes('implant')
      ? 'Implants'
      : title.toLowerCase().includes('orthodont') || title.toLowerCase().includes('aligner') || title.toLowerCase().includes('myofunctional')
        ? 'Orthodontics'
        : title.toLowerCase().includes('laser') || title.toLowerCase().includes('periodontal')
          ? 'Laser & Gum'
          : title.toLowerCase().includes('tmd') || title.toLowerCase().includes('splint') || title.toLowerCase().includes('deprogrammer')
            ? 'TMD & Appliances'
            : title.toLowerCase().includes('bioclear') || title.toLowerCase().includes('biomimetic') || title.toLowerCase().includes('crown') || title.toLowerCase().includes('root canal') || title.toLowerCase().includes('rehabilitation')
              ? 'Restorative'
              : 'General & Cosmetic';
  const shown = SERVICES.filter(([title]) => filter === 'All' || classify(title) === filter);
  return (
    <main className="max-w-6xl mx-auto px-gutter-md md:px-page-margin py-gutter-xl md:py-section">
      <header className="bg-primary-container text-on-primary-container rounded-2xl p-gutter-lg md:p-gutter-xl mb-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
        <div className="lg:col-span-7">
          <p className="font-label uppercase tracking-wider">{CLINIC_INFO.clinicName}</p>
          <h1 className="font-headline text-headline-lg md:text-display-md mt-2">Treatments &amp; Services</h1>
          <p className="mt-3 max-w-3xl">Explore general, restorative, implant, orthodontic, laser-assisted and specialist dental services. Treatment recommendations are made after clinical examination.</p>
        </div>
        <div className="lg:col-span-5">
          <ClinicImage
            src={CLINIC_IMAGES.doctorSculptingLab}
            alt={`${CLINIC_INFO.doctorFull} sculpting a dental model in the laboratory at ${CLINIC_INFO.clinicName}`}
            width={1100}
            height={821}
            loading="eager"
            fallbackLabel={CLINIC_INFO.doctorFull}
            className="w-full rounded-xl border border-on-primary/30 object-cover aspect-[4/3]"
          />
        </div>
      </header>

      {/* Popular Everyday Treatments & Visit Durations */}
      <section className="mb-gutter-xl pb-gutter-xl border-b border-outline-variant">
        <div className="flex flex-col gap-gutter-xs max-w-prose mb-gutter-lg">
          <h2 className="font-headline text-headline-md md:text-headline-lg text-on-surface text-balance">
            Popular treatments &amp; visit times
          </h2>
          <p className="font-body text-body-md text-on-surface-variant text-pretty">
            Common preventive, pain-relief, restorative and tooth-replacement appointments with typical visit durations.
          </p>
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

      <div className="flex flex-col gap-gutter-xs max-w-prose mb-gutter-md">
        <h2 className="font-headline text-headline-md md:text-headline-lg text-on-surface text-balance">
          All specialist &amp; general services
        </h2>
      </div>

      <div className="flex flex-wrap gap-2 mb-gutter-lg">
        {groups.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setFilter(g)}
            className={`rounded-full px-4 py-2 min-h-[40px] border font-label text-label-md sm:text-label-lg cursor-pointer transition-colors ${filter === g ? 'bg-primary text-on-primary border-primary' : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-primary hover:text-primary'}`}
          >
            {g}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
        {shown.map(([title, desc, bookingReason]) => (
          <article key={title} className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md flex flex-col gap-3">
            <h2 className="font-title text-title-lg">{title}</h2>
            <p className="text-body-sm text-on-surface-variant flex-1">{desc}</p>
            <button
              type="button"
              onClick={() => onNavigate('booking', { reason: bookingReason, scrollToForm: true })}
              className="self-start rounded-full bg-primary text-on-primary hover:bg-primary-container px-4 py-2.5 font-label text-label-lg cursor-pointer transition-colors"
            >
              Book consultation
            </button>
          </article>
        ))}
      </div>
      <p className="mt-gutter-xl text-body-sm text-on-surface-variant">Availability and suitability vary by individual diagnosis. Please contact the clinic for an assessment.</p>
    </main>
  );
}
