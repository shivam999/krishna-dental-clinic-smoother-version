export interface VisionPillar {
  index: string;
  title: string;
  description: string;
  icon?: 'explain' | 'price' | 'modern' | 'safety';
}

export interface VisionSection {
  id: string;
  kicker: string;
  title: string;
  paragraphs: string[];
  pointsIntro?: string;
  points?: string[];
  chipsLabel?: string;
  chips?: string[];
  quote?: string;
  outro?: string;
}

export const VISION_POSITIONING = {
  brand: 'Krishna Dental Clinic',
  tagline: 'Metropolitan Standards. Local Commitment.',
  subtagline: 'Modern dentistry, accessible to Chilakaluripet.',
  conciseTitle: 'Good dental care shouldn’t depend on where you live',
  conciseLead:
    'We bring modern, carefully planned dentistry to Chilakaluripet at fair prices. Led by Dr. Saravan Kumar Vemula, Krishna Dental Clinic combines current techniques, continuous learning and plain-spoken care, so you don’t have to travel to a big city for treatment you can trust.',
  conciseClosing:
    'Exceptional dental care should not be limited by geography.',
} as const;

export const VISION_PILLARS: VisionPillar[] = [
  {
    index: '01',
    title: 'Clear explanations',
    description:
      'You’ll understand your diagnosis, your options and what to expect before treatment begins.',
    icon: 'explain',
  },
  {
    index: '02',
    title: 'Fair prices',
    description:
      'Affordable treatment charges, without compromising essential clinical standards.',
    icon: 'price',
  },
  {
    index: '03',
    title: 'Modern, careful dentistry',
    description:
      'Contemporary techniques and quality materials, chosen to suit your case.',
    icon: 'modern',
  },
  {
    index: '04',
    title: 'Comfort and safety',
    description:
      'Care that puts your comfort, safety and long-term oral health first.',
    icon: 'safety',
  },
];

export const CLINICAL_APPROACH_POINTS: string[] = [
  'We suggest appropriate, evidence-informed treatment options.',
  'We use modern techniques and quality dental materials.',
  'We explain your treatment plan clearly, so you can decide with confidence.',
  'We put comfort, safety and long-term oral health first.',
  'We keep charges affordable without compromising essential clinical standards.',
];

export const PROFESSIONAL_INTERESTS: string[] = [
  'Biomimetic dentistry',
  'Bioclear techniques',
  'Implant dentistry',
  'Laser dentistry',
  'Full-mouth rehabilitation',
  'Modern endodontics',
  'Contemporary orthodontic approaches',
];

export const VISION_CLOSING = {
  statement:
    'Metropolitan standards, accessible dentistry and a commitment to lifelong learning, right here in Chilakaluripet.',
  signature: 'Advancing Dentistry. Caring for People. Growing Together.',
} as const;

export const VISION_PAGE = {
  eyebrow: 'Our philosophy',
  headline: {
    before: 'Good dental care shouldn’t depend on ',
    accent: 'which town you live in',
    after: '.',
  },
  lead: VISION_POSITIONING.conciseLead,
  sections: [
    {
      id: 'why-we-are-here',
      kicker: 'Our vision',
      title: 'Why we’re here',
      paragraphs: [
        'Advanced dental care shouldn’t depend on the city you live in, or on your ability to travel to a metropolitan hospital.',
        'Dr. Saravan’s aim is to offer the same careful treatment planning, modern techniques and quality of care you’d expect from a leading dental centre, here in Chilakaluripet, at a price local families can manage.',
        'We see this clinic as a long-term commitment to Chilakaluripet and the communities around it: honest guidance, care built around your needs, and trust earned over time.',
      ],
      quote: 'Exceptional dental care should not be limited by geography.',
    },
    {
      id: 'honest-care',
      kicker: 'How we treat',
      title: 'Honest care, fairly priced',
      paragraphs: [
        'Our goal isn’t only to treat your teeth. It’s to help you understand what is happening and feel in control of the decision.',
      ],
      pointsIntro: 'What that means in practice:',
      points: CLINICAL_APPROACH_POINTS,
      outro:
        'Every patient deserves to understand their condition, their options and the expected outcome.',
    },
    {
      id: 'always-learning',
      kicker: 'Our growth',
      title: 'Always learning',
      paragraphs: [
        'Dentistry keeps changing through research, new materials and better techniques.',
        'Dr. Saravan treats learning as part of the job: he explores modern concepts, attends professional learning opportunities and brings relevant advances into everyday practice.',
      ],
      chipsLabel: 'Areas of professional interest',
      chips: PROFESSIONAL_INTERESTS,
      outro:
        'For him, learning isn’t a destination. It’s a responsibility to every patient who trusts him with their care.',
    },
    {
      id: 'sharing-knowledge',
      kicker: 'Teaching and mentoring',
      title: 'Sharing what we learn',
      paragraphs: [
        'Dr. Saravan also enjoys teaching and mentoring dental students. He believes the future of dentistry depends on skilled, ethical, confident and compassionate professionals.',
        'By sharing clinical knowledge and discussing treatment approaches, he hopes to help aspiring dentists grow.',
      ],
      quote: 'Knowledge becomes more valuable when it is shared.',
    },
  ] as VisionSection[],
  closing: VISION_CLOSING,
};
