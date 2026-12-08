import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Copy,
  Download,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  X,
} from 'lucide-react';
import {
  CLINIC_IMAGES,
  CLINIC_INFO,
  INDIAN_STATES,
  OTHER_VISIT_REASON,
  PATIENT_GENDERS,
  VISIT_REASONS,
  type BookingRequest,
} from '../data/clinic';
import { downloadAppointmentPdf } from '../utils/appointmentPdf';
import { detectIndianStateLocal, resolveIndianState } from '../utils/indianPlaceState';
import {
  sendBookingWhatsAppConfirmation,
  type WhatsAppBookingResult,
} from '../utils/whatsappBooking';
import { DoctorEmblem } from './DoctorEmblem';
import { DropdownSearchBar } from './DropdownSearchBar';
import { UpwardPopover } from './UpwardPopover';
import { UpwardSelect } from './UpwardSelect';

interface QuickBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  savedBookings: BookingRequest[];
  onSubmitBooking: (booking: Omit<BookingRequest, 'id' | 'createdAt'>) => BookingRequest;
}

const WEEKDAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

function getLocalTodayIso(referenceDate = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(referenceDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getMaxBookingDateIso(referenceDate = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();
  const day = referenceDate.getDate();
  const targetMonthIndex = month + 1;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = targetMonthIndex % 12;
  const maxDayInTargetMonth = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  const clampedDay = Math.min(day, maxDayInTargetMonth);
  return `${String(targetYear).padStart(4, '0')}-${String(normalizedMonth + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

function isDateSunday(dateStr: string): boolean {
  if (!dateStr) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return false;
  return new Date(y, m - 1, d).getDay() === 0;
}

interface SessionSlot {
  id: string;
  startMinutes: number;
  endMinutes: number;
  startLabel: string;
  endLabel: string;
  rangeLabel: string;
}

interface SessionGroup {
  id: 'morning' | 'afternoon' | 'evening';
  title: string;
  hoursLabel: string;
  slots: SessionSlot[];
}

function formatMinutesTo12(totalMinutes: number): string {
  const hours24 = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  return `${hours12}:${String(minutes).padStart(2, '0')} ${period}`;
}

function buildHalfHourSlots(startMinutes: number, endMinutes: number): SessionSlot[] {
  const slots: SessionSlot[] = [];
  for (let m = startMinutes; m + 30 <= endMinutes; m += 30) {
    const startLabel = formatMinutesTo12(m);
    const endLabel = formatMinutesTo12(m + 30);
    const rangeLabel = `${startLabel} – ${endLabel}`;
    slots.push({
      id: rangeLabel,
      startMinutes: m,
      endMinutes: m + 30,
      startLabel,
      endLabel,
      rangeLabel,
    });
  }
  return slots;
}

function getSessionGroupsForDate(isSunday: boolean): SessionGroup[] {
  if (isSunday) {
    return [
      {
        id: 'morning',
        title: 'Morning Session',
        hoursLabel: '10:30 AM – 1:00 PM',
        slots: buildHalfHourSlots(10 * 60 + 30, 13 * 60),
      },
      {
        id: 'afternoon',
        title: 'Afternoon Session',
        hoursLabel: '2:00 PM – 3:00 PM',
        slots: buildHalfHourSlots(14 * 60, 15 * 60),
      },
    ];
  }

  return [
    {
      id: 'morning',
      title: 'Morning Session',
      hoursLabel: '9:00 AM – 1:00 PM',
      slots: buildHalfHourSlots(9 * 60, 13 * 60),
    },
    {
      id: 'afternoon',
      title: 'Afternoon Session',
      hoursLabel: '2:00 PM – 5:00 PM',
      slots: buildHalfHourSlots(14 * 60, 17 * 60),
    },
    {
      id: 'evening',
      title: 'Evening Session',
      hoursLabel: '5:00 PM – 8:00 PM',
      slots: buildHalfHourSlots(17 * 60, 20 * 60),
    },
  ];
}

function parseSlotStartMinutes(timeSlot: string): number | null {
  const match = timeSlot.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const period = match[3].toUpperCase();
  if (period === 'PM' && hours !== 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

function formatIsoToDisplay(iso: string): string {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return iso;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function parseFlexibleDateToIso(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let year: number;
  let month: number;
  let day: number;

  const isoMatch = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  const dmyMatch = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  const compactMatch = trimmed.match(/^(\d{2})(\d{2})(\d{4})$/);

  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else if (dmyMatch) {
    day = Number(dmyMatch[1]);
    month = Number(dmyMatch[2]);
    year = Number(dmyMatch[3]);
  } else if (compactMatch) {
    day = Number(compactMatch[1]);
    month = Number(compactMatch[2]);
    year = Number(compactMatch[3]);
  } else {
    return null;
  }

  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const candidate = new Date(year, month - 1, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return null;
  }

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getMaxDaysInMonth(month: number, year?: number): number {
  if (month === 2) {
    if (!year) return 29;
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return isLeap ? 29 : 28;
  }
  if (month === 4 || month === 6 || month === 9 || month === 11) {
    return 30;
  }
  return 31;
}

function validatePartialDateInput(raw: string): { allowed: boolean; error?: string } {
  if (!raw) return { allowed: true };
  if (!/^[\d/.-]*$/.test(raw)) {
    return { allowed: false, error: 'Use numbers and / or - only (DD/MM/YYYY).' };
  }
  if (raw.length > 10) return { allowed: false };

  const hasSeparator = /[/.-]/.test(raw);
  if (!hasSeparator) {
    if (raw.length > 8) return { allowed: false };
    const isYearPrefix = raw.length >= 3 && (raw.startsWith('19') || raw.startsWith('20'));
    if (raw.length === 2) {
      const val = Number(raw);
      if (val === 0 || val > 31) {
        return { allowed: false, error: 'Day must be between 01 and 31.' };
      }
    } else if (!isYearPrefix && raw.length >= 4) {
      const day = Number(raw.slice(0, 2));
      const month = Number(raw.slice(2, 4));
      if (day < 1 || day > 31) {
        return { allowed: false, error: 'Day must be between 01 and 31.' };
      }
      if (month < 1 || month > 12) {
        return { allowed: false, error: 'Month must be between 01 and 12.' };
      }
      const year = raw.length === 8 ? Number(raw.slice(4, 8)) : undefined;
      const maxDay = getMaxDaysInMonth(month, year);
      if (day > maxDay) {
        return { allowed: false, error: `That month only has ${maxDay} days.` };
      }
    }
    return { allowed: true };
  }

  const parts = raw.split(/[/.-]/);
  if (parts.length > 3) return { allowed: false };

  const isIsoOrder = parts[0].length > 2;
  if (isIsoOrder) {
    const [yearPart = '', monthPart = '', dayPart = ''] = parts;
    if (yearPart.length > 4 || monthPart.length > 2 || dayPart.length > 2) {
      return { allowed: false };
    }
    if (monthPart.length === 2) {
      const m = Number(monthPart);
      if (m < 1 || m > 12) {
        return { allowed: false, error: 'Month must be between 01 and 12.' };
      }
    } else if (parts.length === 3 && monthPart.length === 1 && Number(monthPart) === 0) {
      return { allowed: false, error: 'Month must be between 01 and 12.' };
    }
    if (dayPart.length === 2) {
      const d = Number(dayPart);
      const m = monthPart ? Number(monthPart) : undefined;
      const y = yearPart.length === 4 ? Number(yearPart) : undefined;
      const maxDay = m && m >= 1 && m <= 12 ? getMaxDaysInMonth(m, y) : 31;
      if (d < 1 || d > maxDay) {
        return { allowed: false, error: `Day must be between 01 and ${maxDay}.` };
      }
    }
    return { allowed: true };
  }

  const [dayPart = '', monthPart = '', yearPart = ''] = parts;
  if (dayPart.length > 2 || monthPart.length > 2 || yearPart.length > 4) {
    return { allowed: false };
  }
  if (dayPart.length === 2) {
    const d = Number(dayPart);
    if (d < 1 || d > 31) {
      return { allowed: false, error: 'Day must be between 01 and 31.' };
    }
  } else if (parts.length >= 2 && dayPart.length === 1 && Number(dayPart) === 0) {
    return { allowed: false, error: 'Day must be between 01 and 31.' };
  }
  if (monthPart.length === 2) {
    const m = Number(monthPart);
    if (m < 1 || m > 12) {
      return { allowed: false, error: 'Month must be between 01 and 12.' };
    }
  } else if (parts.length === 3 && monthPart.length === 1 && Number(monthPart) === 0) {
    return { allowed: false, error: 'Month must be between 01 and 12.' };
  }

  const parsedDay = dayPart ? Number(dayPart) : undefined;
  const parsedMonth =
    monthPart && (monthPart.length === 2 || parts.length === 3) ? Number(monthPart) : undefined;
  const parsedYear = yearPart.length === 4 ? Number(yearPart) : undefined;

  if (parsedDay && parsedMonth && parsedMonth >= 1 && parsedMonth <= 12) {
    const maxDay = getMaxDaysInMonth(parsedMonth, parsedYear);
    if (parsedDay > maxDay) {
      return { allowed: false, error: `That month only has ${maxDay} days.` };
    }
  }

  return { allowed: true };
}


export function QuickBookingModal({
  isOpen,
  onClose,
  savedBookings,
  onSubmitBooking,
}: QuickBookingModalProps) {
  const [now, setNow] = useState(() => new Date());
  const todayStr = getLocalTodayIso(now);
  const maxDateStr = getMaxBookingDateIso(now);
  const maxDateDisplay = formatIsoToDisplay(maxDateStr);

  const [patientName, setPatientName] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [ageInputError, setAgeInputError] = useState<string | null>(null);
  const [patientGender, setPatientGender] = useState('');
  const [genderInputError, setGenderInputError] = useState<string | null>(null);
  const [patientPhone, setPatientPhone] = useState('');
  const [phoneInputError, setPhoneInputError] = useState<string | null>(null);
  const [patientCity, setPatientCity] = useState('');
  const [patientState, setPatientState] = useState('Andhra Pradesh');

  useEffect(() => {
    const trimmed = patientCity.trim();
    if (trimmed.length < 2) return;

    const localMatch = detectIndianStateLocal(trimmed);
    if (localMatch) {
      setPatientState(localMatch);
      return;
    }

    if (trimmed.length < 3) return;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void resolveIndianState(trimmed, controller.signal).then((resolved) => {
        if (resolved && !controller.signal.aborted) {
          setPatientState(resolved);
        }
      });
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [patientCity]);
  const [visitReason, setVisitReason] = useState(VISIT_REASONS[0]);
  const [customReason, setCustomReason] = useState('');
  const [reasonMenuOpen, setReasonMenuOpen] = useState(false);
  const [visitDate, setVisitDate] = useState(() => getLocalTodayIso());
  const [dateText, setDateText] = useState(() => formatIsoToDisplay(getLocalTodayIso()));
  const [dateInputError, setDateInputError] = useState<string | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [selectedSessionId, setSelectedSessionId] = useState<'morning' | 'afternoon' | 'evening'>('morning');
  const [sessionMenuOpen, setSessionMenuOpen] = useState(false);
  const [slotMenuOpen, setSlotMenuOpen] = useState(false);
  const [reasonSearch, setReasonSearch] = useState('');
  const [sessionSearch, setSessionSearch] = useState('');
  const [slotSearch, setSlotSearch] = useState('');
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [slotInputError, setSlotInputError] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRequest | null>(null);
  const [whatsappResult, setWhatsappResult] = useState<WhatsAppBookingResult | null>(null);
  const [copiedPdfLink, setCopiedPdfLink] = useState(false);
  const whatsappRequestSeqRef = useRef(0);

  useEffect(() => {
    if (!reasonMenuOpen) setReasonSearch('');
  }, [reasonMenuOpen]);

  useEffect(() => {
    if (!sessionMenuOpen) setSessionSearch('');
  }, [sessionMenuOpen]);

  useEffect(() => {
    if (!slotMenuOpen) setSlotSearch('');
  }, [slotMenuOpen]);

  const dateFieldRef = useRef<HTMLDivElement>(null);
  const reasonFieldRef = useRef<HTMLDivElement>(null);
  const reasonLabelRef = useRef<HTMLLabelElement>(null);
  const reasonListRef = useRef<HTMLDivElement>(null);
  const selectedReasonOptionRef = useRef<HTMLButtonElement>(null);
  const sessionFieldRef = useRef<HTMLDivElement>(null);
  const slotFieldRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const submenuDismissedRef = useRef(false);

  const resetForm = () => {
    const freshNow = new Date();
    const freshToday = getLocalTodayIso(freshNow);
    const freshGroups = getSessionGroupsForDate(isDateSunday(freshToday));
    const freshNowMins = freshNow.getHours() * 60 + freshNow.getMinutes();
    const freshBookedMins = savedBookings
      .filter((booking) => booking.visitDate === freshToday)
      .map((booking) => parseSlotStartMinutes(booking.timeSlot))
      .filter((mins): mins is number => mins !== null);
    const firstOpenGroup =
      freshGroups.find((group) =>
        group.slots.some(
          (slot) =>
            !freshBookedMins.some((m) => m >= slot.startMinutes && m < slot.endMinutes) &&
            slot.startMinutes > freshNowMins,
        ),
      ) || freshGroups[0];

    setNow(freshNow);
    setPatientName('');
    setPatientAge('');
    setAgeInputError(null);
    setPatientGender('');
    setGenderInputError(null);
    setPatientPhone('');
    setPhoneInputError(null);
    setPatientCity('');
    setPatientState('Andhra Pradesh');
    setVisitReason(VISIT_REASONS[0]);
    setCustomReason('');
    setReasonMenuOpen(false);
    setVisitDate(freshToday);
    setDateText(formatIsoToDisplay(freshToday));
    setDateInputError(null);
    setCalendarOpen(false);
    setCalendarMonth({ year: freshNow.getFullYear(), month: freshNow.getMonth() });
    setSelectedSessionId(firstOpenGroup.id);
    setSessionMenuOpen(false);
    setSlotMenuOpen(false);
    setSelectedSlotId('');
    setSlotInputError(null);
    setNotes('');
    setFormError(null);
    setConfirmedBooking(null);
    whatsappRequestSeqRef.current += 1;
    setWhatsappResult(null);
    setCopiedPdfLink(false);
  };

  useEffect(() => {
    if (!isOpen) return;
    resetForm();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const isFinePointer = window.matchMedia?.('(pointer: fine)').matches ?? true;
    const focusTimer = isFinePointer
      ? window.setTimeout(() => {
          nameInputRef.current?.focus();
        }, 60)
      : undefined;
    return () => {
      document.body.style.overflow = prevOverflow;
      if (focusTimer !== undefined) {
        window.clearTimeout(focusTimer);
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (reasonMenuOpen) {
          setReasonMenuOpen(false);
        } else if (sessionMenuOpen) {
          setSessionMenuOpen(false);
        } else if (slotMenuOpen) {
          setSlotMenuOpen(false);
        } else if (calendarOpen) {
          setCalendarOpen(false);
        } else {
          onClose();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, reasonMenuOpen, sessionMenuOpen, slotMenuOpen, calendarOpen, onClose]);

  useEffect(() => {
    if (!calendarOpen) return;
    const isInside = (el: HTMLElement | null, event: Event) => {
      if (!el) return false;
      const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
      if (path.length > 0) return path.includes(el);
      return event.target instanceof Node ? el.contains(event.target) : false;
    };
    const isInsidePopover = (popoverId: string, event: Event) => {
      const popoverEl = document.querySelector(`[data-upward-popover="${popoverId}"]`);
      if (!popoverEl) return false;
      const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
      if (path.length > 0) return path.includes(popoverEl);
      return event.target instanceof Node ? popoverEl.contains(event.target) : false;
    };
    const handleOutsideEvent = (event: Event) => {
      if (
        !isInside(dateFieldRef.current, event) &&
        !isInsidePopover('quick-visit-date-calendar', event)
      ) {
        submenuDismissedRef.current = true;
        window.setTimeout(() => {
          submenuDismissedRef.current = false;
        }, 0);
        setCalendarOpen(false);
      }
    };
    const handleWindowBlur = () => setCalendarOpen(false);
    const handleVisibilityChange = () => {
      if (document.hidden) setCalendarOpen(false);
    };
    window.addEventListener('pointerdown', handleOutsideEvent, true);
    window.addEventListener('mousedown', handleOutsideEvent, true);
    window.addEventListener('touchstart', handleOutsideEvent, true);
    window.addEventListener('focusin', handleOutsideEvent, true);
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pointerdown', handleOutsideEvent, true);
      window.removeEventListener('mousedown', handleOutsideEvent, true);
      window.removeEventListener('touchstart', handleOutsideEvent, true);
      window.removeEventListener('focusin', handleOutsideEvent, true);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [calendarOpen]);

  useEffect(() => {
    if (!reasonMenuOpen) return;
    const rafId = window.requestAnimationFrame(() => {
      const listEl = reasonListRef.current;
      const itemEl = selectedReasonOptionRef.current;
      if (listEl && itemEl) {
        const itemTop = itemEl.offsetTop;
        const itemBottom = itemTop + itemEl.offsetHeight;
        if (itemTop < listEl.scrollTop || itemBottom > listEl.scrollTop + listEl.clientHeight) {
          listEl.scrollTop = Math.max(0, itemTop - (listEl.clientHeight - itemEl.offsetHeight) / 2);
        }
      }
    });
    const isInside = (el: HTMLElement | null, event: Event) => {
      if (!el) return false;
      const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
      if (path.length > 0) return path.includes(el);
      return event.target instanceof Node ? el.contains(event.target) : false;
    };
    const isInsidePopover = (popoverId: string, event: Event) => {
      const popoverEl = document.querySelector(`[data-upward-popover="${popoverId}"]`);
      if (!popoverEl) return false;
      const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
      if (path.length > 0) return path.includes(popoverEl);
      return event.target instanceof Node ? popoverEl.contains(event.target) : false;
    };
    const handleOutsideEvent = (event: Event) => {
      if (
        !isInside(reasonFieldRef.current, event) &&
        !isInside(reasonLabelRef.current, event) &&
        !isInsidePopover('quick-visit-reason-listbox', event)
      ) {
        submenuDismissedRef.current = true;
        window.setTimeout(() => {
          submenuDismissedRef.current = false;
        }, 0);
        setReasonMenuOpen(false);
      }
    };
    const handleWindowBlur = () => setReasonMenuOpen(false);
    const handleVisibilityChange = () => {
      if (document.hidden) setReasonMenuOpen(false);
    };
    window.addEventListener('pointerdown', handleOutsideEvent, true);
    window.addEventListener('mousedown', handleOutsideEvent, true);
    window.addEventListener('touchstart', handleOutsideEvent, true);
    window.addEventListener('focusin', handleOutsideEvent, true);
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointerdown', handleOutsideEvent, true);
      window.removeEventListener('mousedown', handleOutsideEvent, true);
      window.removeEventListener('touchstart', handleOutsideEvent, true);
      window.removeEventListener('focusin', handleOutsideEvent, true);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [reasonMenuOpen]);

  useEffect(() => {
    if (!sessionMenuOpen && !slotMenuOpen) return;
    const isInside = (el: HTMLElement | null, event: Event) => {
      if (!el) return false;
      const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
      if (path.length > 0) return path.includes(el);
      return event.target instanceof Node ? el.contains(event.target) : false;
    };
    const isInsidePopover = (popoverId: string, event: Event) => {
      const popoverEl = document.querySelector(`[data-upward-popover="${popoverId}"]`);
      if (!popoverEl) return false;
      const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
      if (path.length > 0) return path.includes(popoverEl);
      return event.target instanceof Node ? popoverEl.contains(event.target) : false;
    };
    const handleOutsideEvent = (event: Event) => {
      if (
        sessionMenuOpen &&
        !isInside(sessionFieldRef.current, event) &&
        !isInsidePopover('quick-visit-session-listbox', event)
      ) {
        submenuDismissedRef.current = true;
        window.setTimeout(() => {
          submenuDismissedRef.current = false;
        }, 0);
        setSessionMenuOpen(false);
      }
      if (
        slotMenuOpen &&
        !isInside(slotFieldRef.current, event) &&
        !isInsidePopover('quick-visit-time-listbox', event)
      ) {
        submenuDismissedRef.current = true;
        window.setTimeout(() => {
          submenuDismissedRef.current = false;
        }, 0);
        setSlotMenuOpen(false);
      }
    };
    const handleWindowBlur = () => {
      setSessionMenuOpen(false);
      setSlotMenuOpen(false);
    };
    const handleVisibilityChange = () => {
      if (document.hidden) {
        setSessionMenuOpen(false);
        setSlotMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutsideEvent, true);
    window.addEventListener('mousedown', handleOutsideEvent, true);
    window.addEventListener('touchstart', handleOutsideEvent, true);
    window.addEventListener('focusin', handleOutsideEvent, true);
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pointerdown', handleOutsideEvent, true);
      window.removeEventListener('mousedown', handleOutsideEvent, true);
      window.removeEventListener('touchstart', handleOutsideEvent, true);
      window.removeEventListener('focusin', handleOutsideEvent, true);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [sessionMenuOpen, slotMenuOpen]);

  const isSundaySelected = isDateSunday(visitDate);
  const isPastDateSelected = Boolean(visitDate && visitDate < todayStr);
  const isBeyondBookingWindow = Boolean(visitDate && visitDate > maxDateStr);
  const isInvalidDateWindow = !visitDate || isPastDateSelected || isBeyondBookingWindow;
  const sessionGroups = getSessionGroupsForDate(isSundaySelected);
  const allSlotsForDate = sessionGroups.flatMap((group) => group.slots);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const bookedMinutesForDate = savedBookings
    .filter((booking) => booking.visitDate === visitDate)
    .map((booking) => parseSlotStartMinutes(booking.timeSlot))
    .filter((mins): mins is number => mins !== null);

  const isSlotBooked = (slot: SessionSlot): boolean =>
    bookedMinutesForDate.some((mins) => mins >= slot.startMinutes && mins < slot.endMinutes);

  const isSlotPassed = (slot: SessionSlot): boolean =>
    visitDate === todayStr && slot.startMinutes <= currentMinutes;

  const availableSlotCount = isInvalidDateWindow
    ? 0
    : allSlotsForDate.filter((slot) => !isSlotBooked(slot) && !isSlotPassed(slot)).length;

  const activeSessionGroup =
    sessionGroups.find((group) => group.id === selectedSessionId) || sessionGroups[0];

  const activeSessionAvailableCount = isInvalidDateWindow
    ? 0
    : activeSessionGroup.slots.filter((slot) => !isSlotBooked(slot) && !isSlotPassed(slot)).length;

  const isSessionPassed = (group: SessionGroup): boolean =>
    !isInvalidDateWindow &&
    group.slots.length > 0 &&
    group.slots.every((slot) => isSlotPassed(slot));

  const activeSessionPassed = isSessionPassed(activeSessionGroup);

  useEffect(() => {
    const groups = getSessionGroupsForDate(isDateSunday(visitDate));
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const bookedMins = savedBookings
      .filter((booking) => booking.visitDate === visitDate)
      .map((booking) => parseSlotStartMinutes(booking.timeSlot))
      .filter((mins): mins is number => mins !== null);

    const hasOpenSlot = (group: SessionGroup) =>
      group.slots.some(
        (slot) =>
          !bookedMins.some((m) => m >= slot.startMinutes && m < slot.endMinutes) &&
          !(visitDate === todayStr && slot.startMinutes <= nowMins),
      );

    const currentGroup = groups.find((group) => group.id === selectedSessionId);
    if (!currentGroup || !hasOpenSlot(currentGroup)) {
      const firstOpen = groups.find(hasOpenSlot) || groups[0];
      if (firstOpen && firstOpen.id !== selectedSessionId) {
        setSelectedSessionId(firstOpen.id);
      }
    }
  }, [visitDate]);

  useEffect(() => {
    if (!selectedSlotId) return;
    if (isInvalidDateWindow) {
      setSelectedSlotId('');
      return;
    }
    const matching = activeSessionGroup.slots.find((slot) => slot.id === selectedSlotId);
    if (!matching || isSlotBooked(matching) || isSlotPassed(matching)) {
      setSelectedSlotId('');
    }
  }, [visitDate, selectedSessionId, savedBookings, now, selectedSlotId, isInvalidDateWindow]);

  const timeValidationError = (() => {
    if (isBeyondBookingWindow) {
      return `Appointments can only be booked up to 1 month in advance (through ${maxDateDisplay}).`;
    }
    if (isPastDateSelected) {
      return 'Please choose today or an upcoming date to view available sessions.';
    }
    if (!visitDate) {
      return 'Select a valid appointment date to view available sessions.';
    }
    if (availableSlotCount === 0) {
      return `No available sessions remain for ${formatIsoToDisplay(visitDate)}. Please select another date through ${maxDateDisplay}.`;
    }
    if (slotInputError) {
      return slotInputError;
    }
    return null;
  })();

  if (!isOpen) return null;

  const handleDateTextChange = (raw: string) => {
    const isSingleCharDelete = raw.length === dateText.length - 1;
    if (raw !== '' && !isSingleCharDelete) {
      const check = validatePartialDateInput(raw);
      if (!check.allowed) {
        if (check.error) setDateInputError(check.error);
        return;
      }
    }

    setDateText(raw);
    setDateInputError(null);
    const trimmed = raw.trim();
    if (!trimmed) {
      setVisitDate('');
      return;
    }

    const parsedIso = parseFlexibleDateToIso(trimmed);
    if (parsedIso) {
      setVisitDate(parsedIso);
      if (parsedIso < todayStr) {
        setDateInputError('Please choose today or an upcoming date.');
      } else if (parsedIso > maxDateStr) {
        setDateInputError(
          `Appointments can only be booked up to 1 month in advance (through ${maxDateDisplay}).`,
        );
      } else {
        const [y, m] = parsedIso.split('-').map(Number);
        setCalendarMonth({ year: y, month: m - 1 });
      }
    }
  };

  const handleDateTextBlur = () => {
    const trimmed = dateText.trim();
    if (!trimmed) {
      setDateInputError(null);
      return;
    }
    const parsedIso = parseFlexibleDateToIso(trimmed);
    if (parsedIso) {
      setVisitDate(parsedIso);
      setDateText(formatIsoToDisplay(parsedIso));
      if (parsedIso < todayStr) {
        setDateInputError('Please choose today or an upcoming date.');
      } else if (parsedIso > maxDateStr) {
        setDateInputError(
          `Appointments can only be booked up to 1 month in advance (through ${maxDateDisplay}).`,
        );
      } else {
        const [y, m] = parsedIso.split('-').map(Number);
        setCalendarMonth({ year: y, month: m - 1 });
        setDateInputError(null);
      }
    } else {
      setDateInputError('Enter a valid date (DD/MM/YYYY) or select from the calendar.');
    }
  };

  const handleSelectCalendarDate = (iso: string) => {
    if (iso < todayStr || iso > maxDateStr) return;
    setVisitDate(iso);
    setDateText(formatIsoToDisplay(iso));
    const [y, m] = iso.split('-').map(Number);
    setCalendarMonth({ year: y, month: m - 1 });
    setDateInputError(null);
    setCalendarOpen(false);
  };

  const handleToggleCalendar = () => {
    setReasonMenuOpen(false);
    setSessionMenuOpen(false);
    setSlotMenuOpen(false);
    setCalendarOpen((prev) => {
      const next = !prev;
      if (next) {
        const candidate = parseFlexibleDateToIso(dateText) || visitDate || todayStr;
        const baseIso =
          candidate < todayStr ? todayStr : candidate > maxDateStr ? maxDateStr : candidate;
        const [y, m] = baseIso.split('-').map(Number);
        if (y && m) {
          setCalendarMonth({ year: y, month: m - 1 });
        }
      }
      return next;
    });
  };

  const firstDayOfMonth = new Date(calendarMonth.year, calendarMonth.month, 1).getDay();
  const daysInMonth = new Date(calendarMonth.year, calendarMonth.month + 1, 0).getDate();
  const calendarMonthLabel = new Date(calendarMonth.year, calendarMonth.month, 1).toLocaleDateString(
    'en-US',
    { month: 'long', year: 'numeric' },
  );
  const [maxYear, maxMonth] = maxDateStr.split('-').map(Number);
  const canGoPrevMonth =
    calendarMonth.year > now.getFullYear() ||
    (calendarMonth.year === now.getFullYear() && calendarMonth.month > now.getMonth());
  const canGoNextMonth =
    calendarMonth.year < maxYear ||
    (calendarMonth.year === maxYear && calendarMonth.month < maxMonth - 1);

  const shiftCalendarMonth = (delta: number) => {
    setCalendarMonth((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const handlePhoneChange = (raw: string) => {
    const hasInvalidChars = /\D/.test(raw);
    const digitsOnly = raw.replace(/\D/g, '');
    const exceedsMax = digitsOnly.length > 10;
    const sanitized = digitsOnly.slice(0, 10);

    setPatientPhone(sanitized);

    if (hasInvalidChars) {
      setPhoneInputError('Enter numbers only (no letters or special characters).');
    } else if (exceedsMax) {
      setPhoneInputError('Mobile number cannot exceed 10 digits.');
    } else {
      setPhoneInputError(null);
    }
  };

  const handlePhoneBlur = () => {
    if (patientPhone.length > 0 && patientPhone.length < 10) {
      setPhoneInputError('Please enter a valid 10-digit mobile number.');
    } else {
      setPhoneInputError(null);
    }
  };

  const handleAgeChange = (raw: string) => {
    const hasInvalidChars = /\D/.test(raw);
    const digitsOnly = raw.replace(/\D/g, '').slice(0, 3);
    setPatientAge(digitsOnly);

    if (hasInvalidChars) {
      setAgeInputError('Enter numbers only.');
    } else if (digitsOnly && (Number(digitsOnly) < 1 || Number(digitsOnly) > 120)) {
      setAgeInputError('Enter a valid age between 1 and 120.');
    } else {
      setAgeInputError(null);
    }
  };

  const handleAgeBlur = () => {
    if (!patientAge) {
      setAgeInputError(null);
      return;
    }
    const ageNum = Number(patientAge);
    if (!Number.isInteger(ageNum) || ageNum < 1 || ageNum > 120) {
      setAgeInputError('Enter a valid age between 1 and 120.');
    } else {
      setPatientAge(String(ageNum));
      setAgeInputError(null);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = patientName.trim();
    const ageDigits = patientAge.replace(/\D/g, '');
    const ageNum = Number(ageDigits);
    const trimmedGender = patientGender.trim();
    const digitsOnly = patientPhone.replace(/\D/g, '');
    const trimmedCity = patientCity.trim();
    const trimmedState = patientState.trim();
    const submitNow = new Date();

    if (trimmedName.length < 2) {
      setFormError('Please enter the patient full name.');
      return;
    }

    if (digitsOnly.length !== 10) {
      setPhoneInputError('Please enter a valid 10-digit mobile number.');
      setFormError('Please enter a valid 10-digit mobile number so our desk can confirm.');
      return;
    }

    if (!ageDigits || !Number.isInteger(ageNum) || ageNum < 1 || ageNum > 120) {
      setAgeInputError('Enter a valid age between 1 and 120.');
      setFormError('Please enter a valid patient age (1–120).');
      return;
    }

    if (!trimmedGender) {
      setGenderInputError('Please select a gender.');
      setFormError('Please select the patient gender.');
      return;
    }

    if (trimmedCity.length < 2) {
      setFormError('Please enter the patient village, town, or city.');
      return;
    }

    if (!trimmedState) {
      setFormError('Please select a state.');
      return;
    }

    const trimmedCustomReason = customReason.trim();
    if (visitReason === OTHER_VISIT_REASON && trimmedCustomReason.length < 2) {
      setFormError('Please specify your reason for visit.');
      return;
    }

    const resolvedVisitReason =
      visitReason === OTHER_VISIT_REASON ? `Others - ${trimmedCustomReason}` : visitReason;

    const resolvedVisitDate = parseFlexibleDateToIso(dateText);
    if (!resolvedVisitDate) {
      setDateInputError('Enter a valid date (DD/MM/YYYY) or select from the calendar.');
      setFormError('Please enter a valid appointment date (DD/MM/YYYY) or select one from the calendar.');
      return;
    }

    const submitTodayIso = getLocalTodayIso(submitNow);
    const submitMaxIso = getMaxBookingDateIso(submitNow);

    if (resolvedVisitDate < submitTodayIso) {
      setDateInputError('Please choose today or an upcoming date.');
      setFormError('Please choose today or a future date for your appointment.');
      return;
    }

    if (resolvedVisitDate > submitMaxIso) {
      const maxLabel = formatIsoToDisplay(submitMaxIso);
      setDateInputError(
        `Appointments can only be booked up to 1 month in advance (through ${maxLabel}).`,
      );
      setFormError(
        `Appointments can only be booked up to 1 month in advance (through ${maxLabel}).`,
      );
      return;
    }

    const submitSunday = isDateSunday(resolvedVisitDate);
    const submitSlots = getSessionGroupsForDate(submitSunday).flatMap((group) => group.slots);
    const chosenSlot = submitSlots.find((slot) => slot.id === selectedSlotId);

    if (!chosenSlot) {
      setSlotInputError('Please select an available 30-minute session time.');
      setFormError('Please select an available 30-minute session time.');
      return;
    }

    const alreadyBookedOnDate = savedBookings
      .filter((booking) => booking.visitDate === resolvedVisitDate)
      .map((booking) => parseSlotStartMinutes(booking.timeSlot))
      .filter((mins): mins is number => mins !== null)
      .some((mins) => mins >= chosenSlot.startMinutes && mins < chosenSlot.endMinutes);

    if (alreadyBookedOnDate) {
      setSelectedSlotId('');
      setSlotInputError('This session is already confirmed. Please pick another available slot.');
      setFormError('This session already has a confirmed appointment. Please choose an available session.');
      return;
    }

    if (
      resolvedVisitDate === submitTodayIso &&
      chosenSlot.startMinutes <= submitNow.getHours() * 60 + submitNow.getMinutes()
    ) {
      setSelectedSlotId('');
      setSlotInputError('That session time has already passed today. Please pick an upcoming slot.');
      setFormError('Selected session has already passed. Please choose an available upcoming session.');
      return;
    }

    setAgeInputError(null);
    setGenderInputError(null);
    setPhoneInputError(null);
    setSlotInputError(null);

    const created = onSubmitBooking({
      patientName: trimmedName,
      patientAge: String(ageNum),
      patientGender: trimmedGender,
      patientPhone: digitsOnly,
      patientCity: trimmedCity,
      patientState: trimmedState,
      visitReason: resolvedVisitReason,
      visitDate: resolvedVisitDate,
      timeSlot: chosenSlot.rangeLabel,
      notes: notes.trim(),
    });

    setSelectedSlotId('');
    setConfirmedBooking(created);

    const reqSeq = ++whatsappRequestSeqRef.current;
    setWhatsappResult(null);
    setCopiedPdfLink(false);
    void sendBookingWhatsAppConfirmation(created).then((result) => {
      if (whatsappRequestSeqRef.current !== reqSeq) return;
      setWhatsappResult(result);
    });
  };

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-booking-modal-title"
      className="fixed inset-0 z-[100] bg-primary-container flex items-start justify-center px-2.5 sm:px-5 md:px-6 pt-[max(0.625rem,env(safe-area-inset-top))] sm:pt-4 md:pt-5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:pb-4 md:pb-5 overflow-hidden"
      onClick={() => {
        if (submenuDismissedRef.current) {
          submenuDismissedRef.current = false;
          return;
        }
        onClose();
      }}
    >
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <img
          src={CLINIC_IMAGES.doctorTreatingPatient}
          alt=""
          className="w-full h-full object-cover object-center scale-110 blur-md"
        />
        <div className="absolute inset-0 bg-primary-container/50" />
      </div>

      <div
        className="relative z-10 w-full max-w-[min(100%,46rem)] max-h-full overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="shrink-0 bg-primary-container text-on-primary-container px-3.5 sm:px-6 py-3 sm:py-3.5 flex items-start justify-between gap-gutter-sm sm:gap-gutter-md z-10">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 font-label text-label-sm uppercase tracking-wider text-on-primary-container/90 truncate">
              <DoctorEmblem variant="dark" className="w-5 h-5 shrink-0" />
              <span className="truncate">{CLINIC_INFO.clinicName} · {CLINIC_INFO.doctorFull}</span>
            </span>
            <h2
              id="quick-booking-modal-title"
              className="font-headline text-title-lg sm:text-headline-md text-on-primary-container leading-snug"
            >
              {confirmedBooking ? 'Appointment Submitted Successfully' : 'Book Your Appointment'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close appointment popup"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-on-primary/35 text-on-primary-container hover:bg-on-primary/15 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Content */}
        {confirmedBooking ? (
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] p-gutter-md sm:p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
            <div className="w-14 h-14 rounded-full bg-surface-variant text-primary flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-gutter-xs max-w-md">
              <h3 className="font-headline text-headline-md text-on-surface">
                Submitted successfully!
              </h3>
              <p className="font-body text-body-md text-on-surface-variant">
                Thank you, <strong className="text-on-surface font-medium">{confirmedBooking.patientName}</strong>. Your appointment request has been received and our Chilakaluripet clinic desk will confirm shortly on{' '}
                <span className="font-mono text-on-surface tabular-nums">{confirmedBooking.patientPhone}</span>.
              </p>
            </div>

            <div className="w-full rounded-xl border border-outline-variant bg-surface-container-low p-gutter-md text-left grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                  Treatment / Reason
                </span>
                <span className="font-title text-title-md text-on-surface">
                  {confirmedBooking.visitReason}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                  Date &amp; Preferred Time
                </span>
                <span className="font-mono text-mono-md text-primary tabular-nums">
                  {formatIsoToDisplay(confirmedBooking.visitDate)} · {confirmedBooking.timeSlot}
                </span>
              </div>
              {(confirmedBooking.patientAge || confirmedBooking.patientGender) && (
                <div className="flex flex-col gap-0.5 pt-gutter-xs border-t border-outline-variant/60">
                  <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                    Age &amp; Gender
                  </span>
                  <span className="font-body text-body-md text-on-surface">
                    {[
                      confirmedBooking.patientAge ? `${confirmedBooking.patientAge} yrs` : '',
                      confirmedBooking.patientGender,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
              )}
              {(confirmedBooking.patientCity || confirmedBooking.patientState) && (
                <div
                  className={`flex flex-col gap-0.5 pt-gutter-xs border-t border-outline-variant/60 ${
                    confirmedBooking.patientAge || confirmedBooking.patientGender
                      ? ''
                      : 'sm:col-span-2'
                  }`}
                >
                  <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                    Village / Town / City &amp; State
                  </span>
                  <span className="font-body text-body-md text-on-surface">
                    {[confirmedBooking.patientCity, confirmedBooking.patientState]
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                </div>
              )}
            </div>

            <div className="pt-gutter-xs flex flex-wrap items-center justify-center gap-gutter-sm w-full">
              <button
                type="button"
                onClick={() => downloadAppointmentPdf(confirmedBooking)}
                className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-2.5 rounded-full border border-primary bg-surface-variant text-primary hover:bg-primary hover:text-on-primary font-label text-label-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Download PDF</span>
              </button>
              {whatsappResult && (
                <a
                  href={whatsappResult.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={
                    whatsappResult.sent
                      ? 'inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-2.5 rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface hover:border-primary hover:text-primary font-label text-label-lg transition-colors whitespace-nowrap'
                      : 'inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-2.5 rounded-full bg-[#128C7E] hover:bg-[#0F766A] text-white font-label text-label-lg transition-colors whitespace-nowrap'
                  }
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{whatsappResult.sent ? 'Open in WhatsApp' : 'Send on WhatsApp'}</span>
                </a>
              )}
              {whatsappResult?.pdfDownloadUrl && (
                <button
                  type="button"
                  onClick={() => {
                    if (!whatsappResult.pdfDownloadUrl || !navigator.clipboard) return;
                    void navigator.clipboard.writeText(whatsappResult.pdfDownloadUrl).then(() => {
                      setCopiedPdfLink(true);
                      window.setTimeout(() => setCopiedPdfLink(false), 2500);
                    });
                  }}
                  className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2.5 rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-primary hover:text-primary font-label text-label-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedPdfLink ? (
                    <>
                      <Check className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                      <span>PDF Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Copy PDF Link</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={resetForm}
                className="px-gutter-lg py-2.5 rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface hover:border-primary hover:text-primary font-label text-label-lg transition-colors cursor-pointer"
              >
                Book another
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-gutter-xl py-2.5 rounded-full bg-primary text-on-primary hover:bg-primary-container font-label text-label-lg transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] px-3.5 py-3 sm:px-6 sm:py-4 flex flex-col gap-3 sm:gap-3.5">
            {/* Patient Name & Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Patient full name</span>
                <input
                  ref={nameInputRef}
                  type="text"
                  required
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="e.g. Lakshmi Narayana"
                  className="w-full rounded border border-outline bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Mobile number</span>
                <div className="relative flex items-center">
                  <Phone
                    className="w-4 h-4 absolute left-3 text-on-surface-variant pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]{10}"
                    maxLength={10}
                    autoComplete="tel-national"
                    required
                    value={patientPhone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    onBlur={handlePhoneBlur}
                    placeholder="9848012345"
                    aria-invalid={phoneInputError ? true : undefined}
                    className={`w-full rounded border bg-surface-container-lowest pl-10 pr-gutter-md py-2.5 font-mono text-mono-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 ${
                      phoneInputError
                        ? 'border-error focus:border-error focus:ring-error'
                        : 'border-outline focus:border-primary focus:ring-primary'
                    }`}
                  />
                </div>
                {phoneInputError && (
                  <span className="font-body text-body-sm text-error">{phoneInputError}</span>
                )}
              </label>
            </div>

            {/* Patient Age & Gender */}
            <div className="grid grid-cols-2 gap-3 sm:gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Age</span>
                <input
                  id="quick-patient-age"
                  type="text"
                  inputMode="numeric"
                  maxLength={3}
                  required
                  value={patientAge}
                  onChange={(e) => handleAgeChange(e.target.value)}
                  onBlur={handleAgeBlur}
                  placeholder="e.g. 32"
                  aria-invalid={ageInputError ? true : undefined}
                  className={`w-full rounded border bg-surface-container-lowest px-gutter-md py-2.5 font-mono text-mono-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 ${
                    ageInputError
                      ? 'border-error focus:border-error focus:ring-error'
                      : 'border-outline focus:border-primary focus:ring-primary'
                  }`}
                />
                {ageInputError && (
                  <span className="font-body text-body-sm text-error">{ageInputError}</span>
                )}
              </label>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="quick-patient-gender"
                  className="self-start font-label text-label-md text-on-surface"
                >
                  Gender
                </label>
                <UpwardSelect
                  id="quick-patient-gender"
                  ariaLabel="Select gender"
                  placeholder="Select gender"
                  invalid={Boolean(genderInputError)}
                  value={patientGender}
                  options={PATIENT_GENDERS}
                  onChange={(nextGender) => {
                    setPatientGender(nextGender);
                    setGenderInputError(null);
                  }}
                  onDismissOutside={() => {
                    submenuDismissedRef.current = true;
                    window.setTimeout(() => {
                      submenuDismissedRef.current = false;
                    }, 0);
                  }}
                />
                {genderInputError && (
                  <span className="font-body text-body-sm text-error">{genderInputError}</span>
                )}
              </div>
            </div>

            {/* Patient Village / Town / City & State */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Village / Town / City
                </span>
                <div className="relative flex items-center">
                  <MapPin
                    className="w-4 h-4 absolute left-3 text-on-surface-variant pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="quick-patient-city"
                    type="text"
                    required
                    value={patientCity}
                    onChange={(e) => setPatientCity(e.target.value)}
                    placeholder="e.g. Chilakaluripet"
                    className="w-full rounded border border-outline bg-surface-container-lowest pl-10 pr-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </div>
              </label>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="quick-patient-state"
                  className="self-start font-label text-label-md text-on-surface"
                >
                  State
                </label>
                <UpwardSelect
                  id="quick-patient-state"
                  ariaLabel="Select state"
                  searchable
                  searchPlaceholder="Type to filter state..."
                  value={patientState}
                  options={INDIAN_STATES}
                  onChange={setPatientState}
                  onDismissOutside={() => {
                    submenuDismissedRef.current = true;
                    window.setTimeout(() => {
                      submenuDismissedRef.current = false;
                    }, 0);
                  }}
                />
              </div>
            </div>

            {/* Reason & Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-start">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  ref={reasonLabelRef}
                  htmlFor="quick-visit-reason"
                  className="self-start font-label text-label-md text-on-surface"
                >
                  Reason for visit
                </label>
                <div ref={reasonFieldRef} className="relative">
                  <button
                    id="quick-visit-reason"
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={reasonMenuOpen}
                    aria-controls="quick-visit-reason-listbox"
                    onClick={() => {
                      setCalendarOpen(false);
                      setReasonMenuOpen((prev) => !prev);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                        e.preventDefault();
                        const currentIdx = VISIT_REASONS.indexOf(visitReason);
                        const delta = e.key === 'ArrowDown' ? 1 : -1;
                        const nextIdx =
                          (currentIdx + delta + VISIT_REASONS.length) % VISIT_REASONS.length;
                        setVisitReason(VISIT_REASONS[nextIdx]);
                        if (!reasonMenuOpen) setReasonMenuOpen(true);
                      }
                    }}
                    className={`ios-picker-trigger w-full rounded-2xl border bg-surface-container-lowest px-gutter-md py-3 font-body text-body-md text-on-surface flex items-center justify-between gap-gutter-sm text-left transition-colors duration-150 cursor-pointer focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary ${
                      reasonMenuOpen ? 'border-primary ring-1 ring-primary' : 'border-outline'
                    }`}
                  >
                    <span className="truncate">{visitReason}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-on-surface-variant shrink-0 transition-transform duration-150 ease-out ${
                        reasonMenuOpen ? 'rotate-180 text-primary' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  <UpwardPopover
                    open={reasonMenuOpen}
                    anchorRef={reasonFieldRef}
                    id="quick-visit-reason-listbox"
                    role="listbox"
                    ariaLabel="Select reason for visit"
                    maxHeight={290}
                  >
                    {(() => {
                      const q = reasonSearch.trim().toLowerCase();
                      const filteredReasons = q
                        ? [
                            ...VISIT_REASONS.filter((r) => r.toLowerCase().startsWith(q)),
                            ...VISIT_REASONS.filter(
                              (r) => !r.toLowerCase().startsWith(q) && r.toLowerCase().includes(q),
                            ),
                          ]
                        : VISIT_REASONS;

                      return (
                        <>
                          <DropdownSearchBar
                            open={reasonMenuOpen}
                            value={reasonSearch}
                            onChange={setReasonSearch}
                            placeholder="Type to filter reason..."
                            onEnter={() => {
                              if (filteredReasons.length === 0) return;
                              const first = filteredReasons[0];
                              setVisitReason(first);
                              if (first !== OTHER_VISIT_REASON) setCustomReason('');
                              setReasonMenuOpen(false);
                            }}
                          />
                          <div
                            ref={reasonListRef}
                            className="flex-1 min-h-0 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-outline-variant hover:[&::-webkit-scrollbar-thumb]:bg-outline p-1.5 flex flex-col gap-0.5"
                          >
                            {filteredReasons.length === 0 ? (
                              <div className="px-3.5 py-3 text-center font-body text-body-sm text-on-surface-variant">
                                No matching reasons
                              </div>
                            ) : (
                              filteredReasons.map((reason) => {
                                const isSelected = visitReason === reason;
                                return (
                                  <button
                                    key={reason}
                                    ref={isSelected ? selectedReasonOptionRef : undefined}
                                    type="button"
                                    role="option"
                                    aria-selected={isSelected}
                                    onClick={() => {
                                      setVisitReason(reason);
                                      if (reason !== OTHER_VISIT_REASON) setCustomReason('');
                                      setReasonMenuOpen(false);
                                    }}
                                    className={`ios-picker-option w-full rounded-xl px-3.5 py-2.5 text-left font-body text-body-md flex items-center justify-between gap-gutter-sm transition-colors duration-150 cursor-pointer ${
                                      isSelected
                                        ? 'bg-surface-variant text-primary font-medium'
                                        : 'text-on-surface hover:bg-surface-variant/70'
                                    }`}
                                  >
                                    <span className="leading-snug">{reason}</span>
                                    {isSelected && (
                                      <Check
                                        className="w-4 h-4 text-primary shrink-0"
                                        strokeWidth={2.5}
                                        aria-hidden="true"
                                      />
                                    )}
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </>
                      );
                    })()}
                  </UpwardPopover>
                </div>
                {visitReason === OTHER_VISIT_REASON && (
                  <input
                    id="quick-visit-reason-other"
                    type="text"
                    required
                    value={customReason}
                    onChange={(e) => setCustomReason(e.target.value)}
                    placeholder="Please specify your reason for visit"
                    aria-label="Specify your reason for visit"
                    className="mt-1 w-full rounded border border-outline bg-surface-container-lowest px-gutter-md py-2 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                )}
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="quick-visit-date"
                  className="self-start font-label text-label-md text-on-surface"
                >
                  Preferred date
                </label>
                <div ref={dateFieldRef} className="relative">
                  <div className="relative flex items-center">
                    <input
                      id="quick-visit-date"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      required
                      value={dateText}
                      onChange={(e) => handleDateTextChange(e.target.value)}
                      onBlur={handleDateTextBlur}
                      placeholder="DD/MM/YYYY"
                      className={`w-full rounded border bg-surface-container-lowest pl-gutter-md pr-11 py-2.5 font-mono text-mono-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 ${
                        dateInputError
                          ? 'border-error focus:border-error focus:ring-error'
                          : 'border-outline focus:border-primary focus:ring-primary'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={handleToggleCalendar}
                      aria-label={calendarOpen ? 'Close calendar' : 'Open calendar'}
                      aria-expanded={calendarOpen}
                      aria-haspopup="dialog"
                      className="absolute right-1.5 inline-flex items-center justify-center w-9 h-9 rounded text-primary hover:bg-surface-variant transition-colors cursor-pointer"
                    >
                      <Calendar className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <UpwardPopover
                    open={calendarOpen}
                    anchorRef={dateFieldRef}
                    id="quick-visit-date-calendar"
                    role="dialog"
                    ariaLabel="Choose appointment date"
                    alignRight
                    minWidth={288}
                    maxHeight={360}
                  >
                    <div className="p-gutter-sm sm:p-gutter-md flex flex-col gap-gutter-sm overflow-y-auto">
                      <div className="flex items-center justify-between gap-gutter-xs">
                        <button
                          type="button"
                          disabled={!canGoPrevMonth}
                          onClick={() => shiftCalendarMonth(-1)}
                          aria-label="Previous month"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-outline-variant text-on-surface hover:border-primary hover:text-primary disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <span className="font-title text-title-md text-on-surface">
                          {calendarMonthLabel}
                        </span>
                        <button
                          type="button"
                          disabled={!canGoNextMonth}
                          onClick={() => shiftCalendarMonth(1)}
                          aria-label="Next month"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-outline-variant text-on-surface hover:border-primary hover:text-primary disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center">
                        {WEEKDAY_LABELS.map((dayName) => (
                          <span
                            key={dayName}
                            className="font-label text-label-sm text-on-surface-variant py-1"
                          >
                            {dayName}
                          </span>
                        ))}
                        {Array.from({ length: firstDayOfMonth }).map((_, idx) => (
                          <span key={`empty-${idx}`} aria-hidden="true" />
                        ))}
                        {Array.from({ length: daysInMonth }, (_, idx) => {
                          const dayNum = idx + 1;
                          const iso = `${String(calendarMonth.year).padStart(4, '0')}-${String(
                            calendarMonth.month + 1,
                          ).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                          const isOutOfRange = iso < todayStr || iso > maxDateStr;
                          const isSelected = iso === visitDate && !isOutOfRange;
                          const isToday = iso === todayStr;
                          return (
                            <button
                              key={iso}
                              type="button"
                              disabled={isOutOfRange}
                              aria-pressed={isSelected}
                              onClick={() => handleSelectCalendarDate(iso)}
                              className={`h-9 w-full rounded-lg font-mono text-body-sm tabular-nums transition-colors ${
                                isOutOfRange
                                  ? 'text-outline opacity-40 cursor-not-allowed'
                                  : isSelected
                                    ? 'bg-primary text-on-primary font-semibold cursor-pointer'
                                    : isToday
                                      ? 'border border-primary text-primary font-semibold hover:bg-surface-variant cursor-pointer'
                                      : 'text-on-surface hover:bg-surface-variant cursor-pointer'
                              }`}
                            >
                              {dayNum}
                            </button>
                          );
                        })}
                      </div>

                      <div className="pt-gutter-xs border-t border-outline-variant flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => handleSelectCalendarDate(todayStr)}
                          className="font-label text-label-md text-primary hover:underline cursor-pointer"
                        >
                          Today
                        </button>
                        <button
                          type="button"
                          onClick={() => setCalendarOpen(false)}
                          className="font-label text-label-md text-on-surface-variant hover:text-on-surface cursor-pointer"
                        >
                          Close
                        </button>
                      </div>
                    </div>
                  </UpwardPopover>
                </div>

                {dateInputError ? (
                  <span className="font-body text-body-sm text-error">{dateInputError}</span>
                ) : (
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Type DD/MM/YYYY or tap calendar · up to {maxDateDisplay}
                  </span>
                )}

                {isSundaySelected && !isBeyondBookingWindow && (
                  <span className="font-body text-body-sm text-tertiary">
                    Sunday hours: 10:30 AM – 3:00 PM (1:00 PM – 2:00 PM lunch break).
                  </span>
                )}
              </div>
            </div>

            {/* Session & 30-Minute Time Slot Dropdowns */}
            <div className="flex flex-col gap-gutter-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-start">
                {/* Session Dropdown: Morning / Afternoon / Evening */}
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="quick-visit-session"
                    className="self-start font-label text-label-md text-on-surface"
                  >
                    Session
                  </label>
                  <div ref={sessionFieldRef} className="relative">
                    <button
                      id="quick-visit-session"
                      type="button"
                      disabled={isInvalidDateWindow}
                      aria-haspopup="listbox"
                      aria-expanded={sessionMenuOpen}
                      aria-controls="quick-visit-session-listbox"
                      onClick={() => {
                        if (isInvalidDateWindow) return;
                        setCalendarOpen(false);
                        setReasonMenuOpen(false);
                        setSlotMenuOpen(false);
                        setSessionMenuOpen((prev) => !prev);
                      }}
                      className={`ios-picker-trigger w-full rounded-2xl border bg-surface-container-lowest px-gutter-md py-3 font-body text-body-md text-on-surface flex items-center justify-between gap-gutter-sm text-left transition-colors duration-150 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed ${
                        sessionMenuOpen
                          ? 'border-primary ring-1 ring-primary cursor-pointer'
                          : 'border-outline cursor-pointer'
                      }`}
                    >
                      <span className="truncate flex items-center gap-2 min-w-0">
                        <span className="font-medium truncate">{activeSessionGroup.title}</span>
                        <span className="font-mono text-label-sm text-on-surface-variant tabular-nums shrink-0">
                          {activeSessionGroup.hoursLabel}
                        </span>
                        {activeSessionPassed && (
                          <span className="font-label text-label-sm text-outline shrink-0">
                            Passed
                          </span>
                        )}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-on-surface-variant shrink-0 transition-transform duration-150 ease-out ${
                          sessionMenuOpen ? 'rotate-180 text-primary' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    <UpwardPopover
                      open={sessionMenuOpen}
                      anchorRef={sessionFieldRef}
                      id="quick-visit-session-listbox"
                      role="listbox"
                      ariaLabel="Select appointment session"
                      maxHeight={340}
                    >
                      {(() => {
                        const q = sessionSearch.trim().toLowerCase();
                        const allSessionKeys = ['morning', 'afternoon', 'evening'] as const;
                        const filteredSessions = q
                          ? allSessionKeys.filter((sessionKey) => {
                              const group = sessionGroups.find((g) => g.id === sessionKey);
                              const labelTitle =
                                sessionKey === 'morning'
                                  ? 'Morning'
                                  : sessionKey === 'afternoon'
                                    ? 'Afternoon'
                                    : 'Evening';
                              const hours = group ? group.hoursLabel : 'Closed on Sundays';
                              return `${labelTitle} ${hours}`.toLowerCase().includes(q);
                            })
                          : allSessionKeys;

                        return (
                          <>
                            <DropdownSearchBar
                              open={sessionMenuOpen}
                              value={sessionSearch}
                              onChange={setSessionSearch}
                              placeholder="Type to filter session..."
                              onEnter={() => {
                                const firstEnabled = filteredSessions.find((sessionKey) => {
                                  const group = sessionGroups.find((g) => g.id === sessionKey);
                                  return !(!group && sessionKey === 'evening');
                                });
                                if (!firstEnabled) return;
                                setSelectedSessionId(firstEnabled);
                                setSelectedSlotId('');
                                setSlotInputError(null);
                                setFormError(null);
                                setSessionMenuOpen(false);
                              }}
                            />
                            <div className="flex-1 min-h-0 p-1.5 flex flex-col gap-0.5 overflow-y-auto">
                              {filteredSessions.length === 0 ? (
                                <div className="px-3.5 py-3 text-center font-body text-body-sm text-on-surface-variant">
                                  No matching sessions
                                </div>
                              ) : (
                                filteredSessions.map((sessionKey) => {
                                  const group = sessionGroups.find((g) => g.id === sessionKey);
                                  const isSundayClosedEvening = !group && sessionKey === 'evening';
                                  const openCount = group
                                    ? group.slots.filter((slot) => !isSlotBooked(slot) && !isSlotPassed(slot))
                                        .length
                                    : 0;
                                  const allPassed = Boolean(group && isSessionPassed(group));
                                  const isSelected = activeSessionGroup.id === sessionKey;
                                  const labelTitle =
                                    sessionKey === 'morning'
                                      ? 'Morning'
                                      : sessionKey === 'afternoon'
                                        ? 'Afternoon'
                                        : 'Evening';

                                  return (
                                    <div key={sessionKey} className="flex flex-col gap-0.5">
                                      <button
                                        type="button"
                                        role="option"
                                        disabled={isSundayClosedEvening}
                                        aria-selected={isSelected}
                                        onClick={() => {
                                          if (isSundayClosedEvening) return;
                                          setSelectedSessionId(sessionKey);
                                          setSelectedSlotId('');
                                          setSlotInputError(null);
                                          setFormError(null);
                                          setSessionMenuOpen(false);
                                        }}
                                        className={`ios-picker-option w-full rounded-xl px-3.5 py-2.5 text-left flex items-center justify-between gap-gutter-sm transition-colors duration-150 ${
                                          isSundayClosedEvening
                                            ? 'text-outline opacity-60 cursor-not-allowed'
                                            : isSelected
                                              ? 'bg-surface-variant text-primary font-medium cursor-pointer'
                                              : allPassed
                                                ? 'text-on-surface-variant opacity-75 hover:bg-surface-variant/50 cursor-pointer'
                                                : 'text-on-surface hover:bg-surface-variant/70 cursor-pointer'
                                        }`}
                                      >
                                        <span className="flex flex-col gap-0.5 min-w-0">
                                          <span className="font-body text-body-md leading-snug">
                                            {labelTitle}
                                          </span>
                                          <span className="font-mono text-label-sm text-on-surface-variant tabular-nums">
                                            {group ? group.hoursLabel : 'Closed on Sundays'}
                                          </span>
                                        </span>
                                        <span className="inline-flex items-center gap-1.5 shrink-0">
                                          {group && (
                                            <span
                                              className={`font-label text-label-sm tabular-nums ${
                                                openCount > 0
                                                  ? 'text-primary'
                                                  : allPassed
                                                    ? 'text-outline'
                                                    : 'text-error'
                                              }`}
                                            >
                                              {openCount > 0
                                                ? `${openCount} open`
                                                : allPassed
                                                  ? 'Passed'
                                                  : 'Full'}
                                            </span>
                                          )}
                                          {isSelected && (
                                            <Check
                                              className="w-4 h-4 text-primary shrink-0"
                                              strokeWidth={2.5}
                                              aria-hidden="true"
                                            />
                                          )}
                                        </span>
                                      </button>

                                      {!q && sessionKey === 'morning' && (
                                        <div className="mx-1.5 my-0.5 rounded-lg border border-dashed border-secondary/40 bg-secondary-container/60 px-2.5 py-1.5 flex items-center justify-between gap-2 text-on-secondary-container">
                                          <span className="inline-flex items-center gap-1.5 font-label text-label-sm">
                                            <Coffee className="w-3.5 h-3.5 text-secondary shrink-0" aria-hidden="true" />
                                            <span>Lunch Break</span>
                                          </span>
                                          <span className="font-mono text-label-sm tabular-nums">
                                            1:00 PM – 2:00 PM
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          </>
                        );
                      })()}
                    </UpwardPopover>
                  </div>
                </div>

                {/* 30-Minute Time Slot Dropdown */}
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="quick-visit-time"
                    className="self-start font-label text-label-md text-on-surface"
                  >
                    Available time (30-min intervals)
                  </label>
                  <div ref={slotFieldRef} className="relative">
                    <button
                      id="quick-visit-time"
                      type="button"
                      disabled={isInvalidDateWindow}
                      aria-haspopup="listbox"
                      aria-expanded={slotMenuOpen}
                      aria-controls="quick-visit-time-listbox"
                      aria-invalid={timeValidationError ? true : undefined}
                      aria-describedby="quick-visit-time-hint"
                      onClick={() => {
                        if (isInvalidDateWindow) return;
                        setCalendarOpen(false);
                        setReasonMenuOpen(false);
                        setSessionMenuOpen(false);
                        setSlotMenuOpen((prev) => !prev);
                      }}
                      className={`ios-picker-trigger w-full rounded-2xl border bg-surface-container-lowest px-gutter-md py-3 font-body text-body-md flex items-center justify-between gap-gutter-sm text-left transition-colors duration-150 focus:outline-none focus:ring-1 disabled:opacity-50 disabled:cursor-not-allowed ${
                        timeValidationError
                          ? 'border-error focus:border-error focus:ring-error cursor-pointer'
                          : slotMenuOpen
                            ? 'border-primary ring-1 ring-primary cursor-pointer'
                            : 'border-outline focus:border-primary focus:ring-primary cursor-pointer'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Clock className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                        {selectedSlotId ? (
                          <span className="font-mono text-mono-md text-on-surface tabular-nums truncate">
                            {selectedSlotId}
                          </span>
                        ) : (
                          <span className="text-on-surface-variant truncate">
                            {activeSessionAvailableCount > 0
                              ? `Select time (${activeSessionAvailableCount} available)`
                              : activeSessionPassed
                                ? 'Session has passed'
                                : 'Session is full'}
                          </span>
                        )}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-on-surface-variant shrink-0 transition-transform duration-150 ease-out ${
                          slotMenuOpen ? 'rotate-180 text-primary' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    <UpwardPopover
                      open={slotMenuOpen}
                      anchorRef={slotFieldRef}
                      id="quick-visit-time-listbox"
                      role="listbox"
                      ariaLabel="Select available 30-minute time slot"
                      maxHeight={300}
                    >
                      {(() => {
                        const q = slotSearch.trim().toLowerCase();
                        const filteredSlots = q
                          ? activeSessionGroup.slots.filter((slot) => {
                              const passed = !isInvalidDateWindow && isSlotPassed(slot);
                              const booked = !isInvalidDateWindow && !passed && isSlotBooked(slot);
                              const statusText = booked ? 'booked' : passed ? 'passed' : 'available';
                              return `${slot.rangeLabel} ${slot.id} ${statusText}`
                                .toLowerCase()
                                .includes(q);
                            })
                          : activeSessionGroup.slots;

                        return (
                          <>
                            <DropdownSearchBar
                              open={slotMenuOpen}
                              value={slotSearch}
                              onChange={setSlotSearch}
                              placeholder="Type to filter time (e.g. 10:30)..."
                              onEnter={() => {
                                const firstAvailable = filteredSlots.find((slot) => {
                                  const passed = !isInvalidDateWindow && isSlotPassed(slot);
                                  const booked = !isInvalidDateWindow && !passed && isSlotBooked(slot);
                                  return !(isInvalidDateWindow || booked || passed);
                                });
                                if (!firstAvailable) return;
                                setSelectedSlotId(firstAvailable.id);
                                setSlotInputError(null);
                                setFormError(null);
                                setSlotMenuOpen(false);
                              }}
                            />
                            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-outline-variant hover:[&::-webkit-scrollbar-thumb]:bg-outline p-1.5 flex flex-col gap-0.5">
                              {filteredSlots.length === 0 ? (
                                <div className="px-3.5 py-3 text-center font-body text-body-sm text-on-surface-variant">
                                  No matching time slots
                                </div>
                              ) : (
                                filteredSlots.map((slot) => {
                                  const passed = !isInvalidDateWindow && isSlotPassed(slot);
                                  const booked = !isInvalidDateWindow && !passed && isSlotBooked(slot);
                                  const disabled = isInvalidDateWindow || booked || passed;
                                  const isSelected = !disabled && selectedSlotId === slot.id;

                                  return (
                                    <button
                                      key={slot.id}
                                      type="button"
                                      role="option"
                                      disabled={disabled}
                                      aria-selected={isSelected}
                                      onClick={() => {
                                        if (disabled) return;
                                        setSelectedSlotId(slot.id);
                                        setSlotInputError(null);
                                        setFormError(null);
                                        setSlotMenuOpen(false);
                                      }}
                                      className={`ios-picker-option w-full rounded-xl px-3.5 py-2.5 text-left flex items-center justify-between gap-gutter-sm transition-colors duration-150 ${
                                        isSelected
                                          ? 'bg-surface-variant text-primary font-medium cursor-pointer'
                                          : booked
                                            ? 'bg-surface-container-low/80 text-on-surface-variant/75 cursor-not-allowed'
                                            : passed
                                              ? 'text-outline opacity-60 cursor-not-allowed'
                                              : 'text-on-surface hover:bg-surface-variant/70 cursor-pointer'
                                      }`}
                                    >
                                      <span
                                        className={`font-mono text-mono-md tabular-nums ${
                                          booked ? 'line-through' : ''
                                        }`}
                                      >
                                        {slot.rangeLabel}
                                      </span>
                                      <span className="inline-flex items-center gap-1.5 shrink-0">
                                        {booked ? (
                                          <span className="inline-flex items-center gap-1 font-label text-label-sm text-error">
                                            <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                                            <span>Booked</span>
                                          </span>
                                        ) : passed ? (
                                          <span className="font-label text-label-sm text-outline">
                                            Passed
                                          </span>
                                        ) : isSelected ? (
                                          <Check
                                            className="w-4 h-4 text-primary shrink-0"
                                            strokeWidth={2.5}
                                            aria-hidden="true"
                                          />
                                        ) : (
                                          <span className="font-label text-label-sm text-primary">
                                            Available
                                          </span>
                                        )}
                                      </span>
                                    </button>
                                  );
                                })
                              )}
                            </div>
                          </>
                        );
                      })()}
                    </UpwardPopover>
                  </div>
                </div>
              </div>

              {timeValidationError ? (
                <span id="quick-visit-time-hint" className="font-body text-body-sm text-error">
                  {timeValidationError}
                </span>
              ) : (
                <span id="quick-visit-time-hint" className="font-body text-body-sm text-on-surface-variant">
                  {selectedSlotId
                    ? `Selected: ${activeSessionGroup.title} · ${selectedSlotId} on ${formatIsoToDisplay(visitDate)}`
                    : `Afternoon lunch break: 1:00 PM – 2:00 PM (1 hr) · Confirmed appointments are locked (${availableSlotCount} slots open)`}
                </span>
              )}
            </div>

            {/* Notes */}
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Symptoms or notes (optional)
              </span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Share any tooth pain, sensitivity, or preferred language (Telugu / English / Hindi)"
                className="w-full rounded border border-outline bg-surface-container-lowest px-gutter-md py-2 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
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

            </div>

            <div className="shrink-0 px-3.5 sm:px-6 py-2.5 sm:py-3 border-t border-outline-variant bg-surface-container-lowest flex items-center justify-end gap-2.5 sm:gap-gutter-sm">
              <button
                type="button"
                onClick={onClose}
                className="shrink-0 px-4 sm:px-gutter-lg py-2.5 rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface hover:border-primary font-label text-label-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-gutter-xs sm:gap-gutter-sm px-4 sm:px-gutter-lg py-2.5 rounded-full bg-primary text-on-primary hover:bg-primary-container font-label text-label-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Submit appointment</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );

  if (typeof document === 'undefined') {
    return modalContent;
  }

  return createPortal(modalContent, document.body);
}
