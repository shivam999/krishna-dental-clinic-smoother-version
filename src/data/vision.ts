export interface VisionPillar {
  index: string;
  title: string;
  description: string;
}

export const VISION_POSITIONING = {
  brand: 'Krishna Dental Clinic',
  tagline: 'Metropolitan Standards. Local Commitment.',
  subtagline: 'Modern dentistry, accessible to Chilakaluripet.',
  conciseTitle: 'A Metropolitan Vision for Chilakaluripet',
  conciseLead:
    'Our mission is to bring modern, metropolitan-standard dental care to Chilakaluripet at affordable treatment charges. Led by Dr. Saravan Kumar Vemula, Krishna Dental Clinic combines continuous professional learning, contemporary dental techniques and patient-focused care to make advanced dentistry more accessible to our community.',
  conciseClosing: 'We believe that exceptional dental care should not be limited by geography.',
} as const;

export const VISION_PILLARS: readonly VisionPillar[] = [
  {
    index: '01',
    title: 'Clinical Excellence',
    description: 'Modern techniques and continuous clinical development.',
  },
  {
    index: '02',
    title: 'Accessible Dentistry',
    description: 'Affordable treatment with clinical responsibility.',
  },
  {
    index: '03',
    title: 'Lifelong Learning',
    description: 'Staying informed about evolving dental practices.',
  },
  {
    index: '04',
    title: 'Knowledge Sharing',
    description: 'Supporting and mentoring aspiring dentists.',
  },
] as const;

export const CLINICAL_APPROACH_POINTS: readonly string[] = [
  'Providing appropriate, evidence-informed treatment options.',
  'Using modern techniques and quality dental materials.',
  'Explaining treatment plans clearly so patients can make informed decisions.',
  'Maintaining a patient-first approach with attention to comfort, safety and long-term oral health.',
  'Offering affordable treatment charges without compromising essential clinical standards.',
] as const;

export const PROFESSIONAL_INTERESTS: readonly string[] = [
  'Biomimetic dentistry',
  'Bioclear techniques',
  'Implant dentistry',
  'Laser dentistry',
  'Full-mouth rehabilitation',
  'Modern endodontics',
  'Contemporary orthodontic approaches',
] as const;

export const VISION_CLOSING = {
  statement:
    'The vision is simple: Metropolitan standards, accessible dentistry and a commitment to lifelong learning — right here in Chilakaluripet.',
  signature: 'Krishna Dental Clinic — Advancing Dentistry. Caring for People. Growing Together.',
} as const;
