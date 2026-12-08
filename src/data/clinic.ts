import signboardBanner from '../assets/krishna-dental-logo.svg';
import advancedMicroestheticsImg from '../assets/certificates/advanced-microesthetics.webp';
import aiimsSleepApneaImg from '../assets/certificates/aiims-sleep-apnea-cme.webp';
import bioclearConceptImg from '../assets/certificates/bioclear-concept.webp';
import bredentFastFixedImg from '../assets/certificates/bredent-fast-fixed.webp';
import idaLifeMembershipImg from '../assets/certificates/ida-life-membership.webp';
import indirectBondedRestorationsImg from '../assets/certificates/indirect-bonded-restorations.webp';
import modernEndodonticsImg from '../assets/certificates/modern-endodontics.webp';
import occlusionEverydayDentistryImg from '../assets/certificates/occlusion-everyday-dentistry.webp';
import treatRetreatProtocolsImg from '../assets/certificates/treat-retreat-clinical-protocols.webp';
import visionPosterImg from '../assets/images/vision_trusted_care_1796659615150.webp';

export type PageRoute =
  | 'home'
  | 'treatments'
  | 'awards'
  | 'vision'
  | 'shoutout'
  | 'booking'
  | 'desk';

export type AwardCategory = 'all' | 'clinical' | 'accreditation';
export type ShoutOutCategory = 'all' | 'pain-relief' | 'preventive' | 'restorative';

export interface BookingRequest {
  id: string;
  createdAt: string;
  patientName: string;
  patientAge?: string;
  patientGender?: string;
  patientPhone: string;
  patientCity?: string;
  patientState?: string;
  visitReason: string;
  visitDate: string;
  timeSlot: string;
  notes: string;
}

export interface HomepageTreatmentItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  durationOrVisits: string;
  actionLabel: string;
  targetPage: PageRoute;
  bookingReason: string;
}

export interface AwardItem {
  id: string;
  category: Exclude<AwardCategory, 'all'>;
  categoryLabel: string;
  title: string;
  organization: string;
  year: string;
  location: string;
  description: string;
  citation: string;
  recipient: string;
  image: string;
  imageWidth: number;
  imageHeight: number;
}

export interface ClinicCredential {
  label: string;
  title: string;
  detail: string;
}

export interface ShoutOutItem {
  id: string;
  authorName: string;
  location: string;
  category: Exclude<ShoutOutCategory, 'all'>;
  treatment: string;
  rating: number;
  message: string;
  dateLabel: string;
  appreciations: number;
}

export const PATIENT_GENDERS: string[] = ['Male', 'Female', 'Other', 'Prefer not to say'];

export const INDIAN_STATES: string[] = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

export const CLINIC_IMAGES = {
  logo: '/assets/clinic-logo-light.webp',
  logoPdf: '/assets/clinic-logo-light.jpg',
  logoLight: '/assets/clinic-logo-light.webp',
  logoDark: '/assets/clinic-logo-dark.webp',
  doctorPortrait: '/src/assets/images/dr_sarvan_portrait_1796551883178.webp',
  doctorHeroTeal: '/src/assets/images/dr_sarvan_hero_teal_1796552787942.webp',
  doctorTreatingPatient: '/src/assets/images/dr_sarvan_treating_patient_1796559222705.webp',
  doctorCompassionPatients: '/src/assets/images/dr_sarvan_talking_patients_1796559828132.webp',
  doctorSculptingLab: '/src/assets/images/dr_sarvan_sculpting_lab_1796560149650.webp',
  doctorReadyToServe: '/src/assets/images/dr_sarvan_pockets_ready_1796560571087.webp',
  visionPoster: visionPosterImg,
  signboardBanner,
} as const;

export const CLINIC_INFO = {
  brandShort: 'Krishna Dental',
  clinicName: 'Krishna Dental Clinic',
  doctorName: 'Dr. Saravan Kumar Vemula',
  doctorFull: 'Dr. Saravan Kumar Vemula, BDS',
  doctorRole: 'BDS · Lead General Dentist and Bio Clear Specialist',
  doctorExperience: '10+ years',
  patientsTreated: 'Approximately 22,000',
  dentalEducation: 'BDS · Narayana Dental College and Hospital, Nellore',
  doctorBio:
    'Dr. Saravan Kumar Vemula is a BDS-qualified Lead General Dentist and Bio Clear Specialist with a decade of experience in treating dental conditions and performing dental procedures. He completed his Bachelor of Dental Surgery at Narayana Dental College and Hospital, Nellore, and has treated approximately 22,000 patients to date.',
  locationShort: 'Chilakaluripet, AP',
  locationRegion: 'Chilakaluripet · Palnadu 522616',
  address:
    'Opposite Sri Venkateswara Arya Vysya Kalyana Mandapam, Chilakaluripet, Andhra Pradesh 522616',
  phoneDisplay: '099486 04141',
  phoneHref: 'tel:+919948604141',
  alternatePhoneDisplay: '93939 88929',
  alternatePhoneHref: 'tel:+919393988929',
  whatsappHref:
    'https://wa.me/919948604141?text=Hello%20Krishna%20Dental%20Clinic%2C%20I%20would%20like%20to%20book%20an%20appointment.',
  hoursWeekday: '9:00 AM – 8:00 PM',
  hoursSunday: '10:30 AM – 3:00 PM',
  consultationFee: '₹300',
  mapsUrl:
    'https://maps.google.com/?q=Opposite+Sri+Venkateswara+Arya+Vysya+Kalyana+Mandapam+Chilakaluripet+522616',
} as const;

export interface SocialLink {
  id: 'facebook' | 'instagram' | 'youtube';
  label: string;
  url: string;
}

export const SOCIAL_LINKS: SocialLink[] = [
  {
    id: 'facebook',
    label: 'Facebook',
    url: 'https://www.facebook.com/people/Krishna-Dental-Clinic/61592190778105/',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    url: 'https://www.instagram.com/krishnadentalclinic91/',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    url: 'https://www.youtube.com/@KrishnaDentalClinic-CPT',
  },
];

export function isValidHttpsUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('https://')) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export function getValidSocialLinks(links: SocialLink[] = SOCIAL_LINKS): SocialLink[] {
  return links.filter((link) => isValidHttpsUrl(link.url));
}

export const OTHER_VISIT_REASON = 'Others';

export const VISIT_REASONS: string[] = [
  'General Checkup & Cleaning',
  'Toothache / Root Canal Consultation',
  'Crowns, Bridges, or Dentures',
  'Tooth Extraction / Wisdom Tooth',
  'Dental Implants Consultation',
  'Braces & Aligners',
  'Teeth Whitening & Veneers',
  'Bioclear treatment consultation',
  'Biomimetic dentistry consultation',
  'Bredent dental implant consultation',
  'Full mouth rehabilitation',
  'Laser dentistry consultation',
  'TMD / jaw joint treatment',
  'Deprogrammers / sports splints',
  'Orthodontics (MBT / self-ligating / PITS)',
  'Myofunctional appliances',
  'Invisalign / clear aligner treatment',
  'Periodontal flap surgery',
  OTHER_VISIT_REASON,
];

export const HEADER_QUICK_REASONS: { label: string; bookingReason: string }[] = [
  { label: 'General Checkup & Cleaning', bookingReason: 'General Checkup & Cleaning' },
  { label: 'Root Canal / Toothache', bookingReason: 'Toothache / Root Canal Consultation' },
  { label: 'Crowns & Implants', bookingReason: 'Crowns, Bridges, or Dentures' },
];

export const HOMEPAGE_TREATMENTS: HomepageTreatmentItem[] = [
  {
    id: 'home-checkup-scaling',
    title: 'Checkup & scaling',
    subtitle: 'Preventive cleaning',
    description: 'Ultrasonic plaque removal, gentle polishing, and full oral exam.',
    durationOrVisits: '30 min visit',
    actionLabel: 'Schedule',
    targetPage: 'booking',
    bookingReason: 'General Checkup & Cleaning',
  },
  {
    id: 'home-root-canal',
    title: 'Root canal treatment',
    subtitle: 'Pain relief',
    description: 'Rotary endodontic care under local anesthesia in one or two sittings.',
    durationOrVisits: '45–60 min visit',
    actionLabel: 'Schedule',
    targetPage: 'booking',
    bookingReason: 'Toothache / Root Canal Consultation',
  },
  {
    id: 'home-crowns-bridges',
    title: 'Ceramic crowns & bridges',
    subtitle: 'Restorative',
    description: 'Natural-shade zirconia and PFM crowns custom-fitted for lasting protection.',
    durationOrVisits: '2 visits',
    actionLabel: 'Schedule',
    targetPage: 'booking',
    bookingReason: 'Crowns, Bridges, or Dentures',
  },
  {
    id: 'home-fillings',
    title: 'Tooth-colored fillings',
    subtitle: 'Cavity repair',
    description: 'Mercury-free composite fillings matched to your natural enamel shade.',
    durationOrVisits: '30 min visit',
    actionLabel: 'Schedule',
    targetPage: 'booking',
    bookingReason: 'General Checkup & Cleaning',
  },
  {
    id: 'home-extractions',
    title: 'Extractions & wisdom teeth',
    subtitle: 'Surgical care',
    description: 'Atraumatic extractions and wisdom tooth removal with guided recovery.',
    durationOrVisits: 'Same-day urgent care',
    actionLabel: 'Schedule',
    targetPage: 'booking',
    bookingReason: 'Tooth Extraction / Wisdom Tooth',
  },
  {
    id: 'home-implants-dentures',
    title: 'Dental implants & dentures',
    subtitle: 'Tooth replacement',
    description: 'Custom dentures and biocompatible titanium implants for lasting comfort.',
    durationOrVisits: 'Consultation required',
    actionLabel: 'Schedule',
    targetPage: 'booking',
    bookingReason: 'Dental Implants Consultation',
  },
];

export const CLINIC_AWARDS: AwardItem[] = [
  {
    id: 'advanced-microesthetics-2025',
    category: 'clinical',
    categoryLabel: 'Advanced training',
    title: 'Advanced Microesthetics Masterclass',
    organization: 'Esthetrix Training Academy, Hyderabad',
    year: '2025',
    location: 'Hyderabad',
    description:
      'Completed a two-day masterclass in Advanced Microesthetics on 22–23 November 2025, led by Dr. Jose Thomas.',
    citation:
      'Certificate of participation in the two-day Advanced Microesthetics masterclass, held at Esthetrix Training Academy, Hyderabad, on 22–23 November 2025.',
    recipient: 'Dr. Saravan Kumar Vemula',
    image: advancedMicroestheticsImg,
    imageWidth: 406,
    imageHeight: 277,
  },
  {
    id: 'bredent-fast-fixed-2025',
    category: 'clinical',
    categoryLabel: 'Implant training',
    title: 'Bredent Fast & Fixed Protocol',
    organization: 'Bredent',
    year: '2025',
    location: 'Hyderabad',
    description:
      'Completed two days of intensive training and hands-on sessions covering surgical and restorative aspects, from diagnosis to immediate loading with the Fast & Fixed protocol, on 7–8 November 2025.',
    citation:
      'Certificate of accomplishment for the Bredent Fast & Fixed protocol training, 7–8 November 2025, Hyderabad.',
    recipient: 'Dr. Saravan Kumar Vemula',
    image: bredentFastFixedImg,
    imageWidth: 440,
    imageHeight: 277,
  },
  {
    id: 'bioclear-concept-2025',
    category: 'clinical',
    categoryLabel: 'Restorative dentistry',
    title: 'The Bioclear Concept Masterclass',
    organization: 'Bioclear · Dr. Pratiek Gupta',
    year: '2025',
    location: 'India',
    description:
      'Attended a three-day masterclass on the Bioclear Concept from 28–30 August 2025, conducted by Dr. Pratiek Gupta.',
    citation:
      'Certificate recognising participation in the three-day Bioclear Concept masterclass, 28–30 August 2025. The supplied collage contains this certificate twice; it is listed once.',
    recipient: 'Dr. Saravan Kumar Vemula',
    image: bioclearConceptImg,
    imageWidth: 394,
    imageHeight: 277,
  },
  {
    id: 'aiims-sleep-apnea-cme-2025',
    category: 'clinical',
    categoryLabel: 'CME participation',
    title: 'CME & Workshop on Obstructive Sleep Apnea',
    organization: 'AIIMS Mangalagiri · Department of Dentistry',
    year: '2025',
    location: 'Mangalagiri, Andhra Pradesh',
    description:
      'Participated in the interdisciplinary CME and workshop on Obstructive Sleep Apnea, organised on 22 March 2025 in collaboration with the listed medical departments and endorsed by the Indian Society of Pedodontics & Preventive Dentistry.',
    citation:
      'Certificate of participation in the “CME & Workshop on Obstructive Sleep Apnea: An Interdisciplinary conundrum”, 22 March 2025, AIIMS Mangalagiri.',
    recipient: 'Dr. Saravan Kumar Vemula',
    image: aiimsSleepApneaImg,
    imageWidth: 440,
    imageHeight: 278,
  },
  {
    id: 'treat-retreat-protocols-2023',
    category: 'clinical',
    categoryLabel: 'Clinical protocols',
    title: 'Treat & Re-Treat: Clinical Protocols',
    organization: 'Dentsply Sirona',
    year: '2023',
    location: 'Vijayawada, Andhra Pradesh',
    description:
      'Completed hands-on training in Treat & Re-Treat clinical protocols under the guidance of Dr. Narasimhan Bhardwaj on 26 March 2023.',
    citation:
      'Certificate of participation in Treat & Re-Treat: Clinical Protocols, Vijayawada, 26 March 2023.',
    recipient: 'Dr. Saravan Kumar Vemula',
    image: treatRetreatProtocolsImg,
    imageWidth: 394,
    imageHeight: 278,
  },
  {
    id: 'indirect-bonded-restorations-2025',
    category: 'clinical',
    categoryLabel: 'Restorative dentistry',
    title: 'Indirect-Bonded Restorations · One-to-One Masterclass',
    organization: 'Dr. Vasanth Dental Academy & Esthetrix Training Academy',
    year: '2025',
    location: 'Hyderabad',
    description:
      'Attended a three-day hands-on masterclass on indirect restorations, veneers and smile designing on 18–20 September 2025, led by Dr. Pratiek Gupta.',
    citation:
      'Certificate for the Indirect-Bonded Restorations one-to-one masterclass, 18, 19 and 20 September 2025, Hyderabad.',
    recipient: 'Dr. Saravan Kumar Vemula',
    image: indirectBondedRestorationsImg,
    imageWidth: 406,
    imageHeight: 263,
  },
  {
    id: 'occlusion-everyday-dentistry-2026',
    category: 'clinical',
    categoryLabel: 'Continuing dental education',
    title: 'Occlusion in Everyday Dentistry',
    organization: 'Esthetrix Training Academy',
    year: '2026',
    location: 'Not specified',
    description:
      'Completed a Continuing Dental Education hands-on skill enhancement training programme in Occlusion in Everyday Dentistry in March 2026.',
    citation:
      'Certificate for successfully completing the CDE hands-on skill enhancement training programme in Occlusion in Everyday Dentistry, March 2026.',
    recipient: 'Dr. Saravan Kumar Vemula',
    image: occlusionEverydayDentistryImg,
    imageWidth: 386,
    imageHeight: 263,
  },
  {
    id: 'ida-life-membership',
    category: 'accreditation',
    categoryLabel: 'Professional membership',
    title: 'Life Membership',
    organization: 'Indian Dental Association',
    year: 'Not specified',
    location: 'India',
    description:
      'The supplied certificate identifies Dr. Saravan Kumar as an IDA Life Member and Proud Member.',
    citation:
      'Indian Dental Association Life Membership Certificate. No issue date is visible in the supplied image.',
    recipient: 'Dr. Saravan Kumar',
    image: idaLifeMembershipImg,
    imageWidth: 200,
    imageHeight: 263,
  },
  {
    id: 'modern-endodontics-2017',
    category: 'clinical',
    categoryLabel: 'Endodontic training',
    title: 'Comprehensive Course in Modern Endodontics · Module 1',
    organization: 'Rootcanal Foundation',
    year: '2017',
    location: 'Not specified',
    description: 'Completed Module 1 — Essential Endodontics in March 2017.',
    citation:
      'Certificate of appreciation for completing the Comprehensive Course in Modern Endodontics, Module 1 — Essential Endodontics, March 2017.',
    recipient: 'Dr. Vemula Saravan Kumar',
    image: modernEndodonticsImg,
    imageWidth: 238,
    imageHeight: 263,
  },
];

export const CLINIC_CREDENTIALS: ClinicCredential[] = [
  {
    label: 'Statutory Registration',
    title: 'Dental Council of India (DCI) Registered',
    detail: 'Licensed clinical practice led by Dr. Saravan Kumar Vemula, BDS.',
  },
  {
    label: 'Infection Safety',
    title: '4-Stage Class-B Autoclave Protocol',
    detail: 'Individually pouched, sterilized instruments for every single patient.',
  },
  {
    label: 'Diagnostic Precision',
    title: 'Low-Dose Digital RVG X-Rays',
    detail: 'Instant chairside imaging with written treatment and fee plans.',
  },
];

export const INITIAL_SHOUTOUTS: ShoutOutItem[] = [
  {
    id: 'so-1',
    authorName: 'Venkata Rao Muppalla',
    location: 'Chilakaluripet',
    category: 'pain-relief',
    treatment: 'Root canal & zirconia crown',
    rating: 5,
    message:
      'I walked in with severe molar pain and expected multiple painful visits. Dr. Saravan explained the digital X-ray clearly in Telugu, completed the root canal comfortably, and gave the exact fee upfront.',
    dateLabel: 'Nov 2026',
    appreciations: 14,
  },
  {
    id: 'so-2',
    authorName: 'Padmavathi Konduru',
    location: 'Subbaiah Thota, Chilakaluripet',
    category: 'restorative',
    treatment: 'Complete dentures',
    rating: 5,
    message:
      'Booked for my mother who is 68. The ground-floor clinic entry made it effortless for her, and the follow-up fit adjustment ensured she can eat and speak comfortably without sore spots.',
    dateLabel: 'Oct 2026',
    appreciations: 11,
  },
  {
    id: 'so-3',
    authorName: 'Srinivasulu Reddy K.',
    location: 'Narasaraopet Road',
    category: 'preventive',
    treatment: 'Checkup & scaling',
    rating: 5,
    message:
      'Spotless clinic and zero waiting hassle when booked online. Ultrasonic scaling took less than 30 minutes and solved my gum bleeding without sensitivity.',
    dateLabel: 'Oct 2026',
    appreciations: 9,
  },
  {
    id: 'so-4',
    authorName: 'Anusha & Karthik Yarlagadda',
    location: 'Chilakaluripet',
    category: 'restorative',
    treatment: 'Ceramic braces',
    rating: 5,
    message:
      'Started orthodontic treatment for our daughter here. The monthly installment plan and transparent written estimate made planning easy for our family.',
    dateLabel: 'Sep 2026',
    appreciations: 12,
  },
  {
    id: 'so-5',
    authorName: 'Shaik Mastan Vali',
    location: 'Purushothapatnam',
    category: 'pain-relief',
    treatment: 'Wisdom tooth extraction',
    rating: 5,
    message:
      'Got a same-day evening slot for an impacted wisdom tooth. Local anesthesia worked smoothly, recovery instructions were simple, and swelling settled within two days.',
    dateLabel: 'Aug 2026',
    appreciations: 8,
  },
  {
    id: 'so-6',
    authorName: 'Lakshmi Prasanna G.',
    location: 'Chilakaluripet',
    category: 'preventive',
    treatment: 'Tooth-colored fillings',
    rating: 5,
    message:
      'Had two front cavities repaired in a single morning visit. The composite shade matches my natural enamel so closely that you cannot tell there was ever a filling.',
    dateLabel: 'Jul 2026',
    appreciations: 10,
  },
];
