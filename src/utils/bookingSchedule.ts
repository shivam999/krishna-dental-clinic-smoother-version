import type { BookingRequest } from '../data/clinic';

export const WEEKDAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

export type SessionId = 'morning' | 'afternoon' | 'evening';

export interface SessionSlot {
  id: string;
  startMinutes: number;
  endMinutes: number;
  startLabel: string;
  endLabel: string;
  rangeLabel: string;
}

export interface SessionGroup {
  id: SessionId;
  title: string;
  hoursLabel: string;
  slots: SessionSlot[];
}

export function getLocalTodayIso(referenceDate = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(referenceDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getMaxBookingDateIso(referenceDate = new Date()): string {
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

export function isDateSunday(dateStr: string): boolean {
  if (!dateStr) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return false;
  return new Date(y, m - 1, d).getDay() === 0;
}

export function formatMinutesTo12(totalMinutes: number): string {
  const hours24 = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  return `${hours12}:${String(minutes).padStart(2, '0')} ${period}`;
}

export function buildHalfHourSlots(startMinutes: number, endMinutes: number): SessionSlot[] {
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

export function getSessionGroupsForDate(isSunday: boolean): SessionGroup[] {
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

export function parseSlotStartMinutes(timeSlot: string): number | null {
  const match = timeSlot.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const period = match[3].toUpperCase();
  if (period === 'PM' && hours !== 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

export function formatIsoToDisplay(iso: string): string {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return iso;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function parseFlexibleDateToIso(raw: string): string | null {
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

export function getMaxDaysInMonth(month: number, year?: number): number {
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

export function validatePartialDateInput(raw: string): { allowed: boolean; error?: string } {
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

export function getBookedMinutesForDate(
  savedBookings: BookingRequest[],
  visitDate: string,
): number[] {
  return savedBookings
    .filter((booking) => booking.visitDate === visitDate)
    .map((booking) => parseSlotStartMinutes(booking.timeSlot))
    .filter((mins): mins is number => mins !== null);
}

export function getTimeValidationError(params: {
  visitDate: string;
  isPastDateSelected: boolean;
  isBeyondBookingWindow: boolean;
  maxDateDisplay: string;
  availableSlotCount: number;
  slotInputError: string | null;
}): string | null {
  if (params.isBeyondBookingWindow) {
    return `Appointments can only be booked up to 1 month in advance (through ${params.maxDateDisplay}).`;
  }
  if (params.isPastDateSelected) {
    return 'Please choose today or an upcoming date to view available sessions.';
  }
  if (!params.visitDate) {
    return 'Select a valid appointment date to view available sessions.';
  }
  if (params.availableSlotCount === 0) {
    return `No available sessions remain for ${formatIsoToDisplay(params.visitDate)}. Please select another date through ${params.maxDateDisplay}.`;
  }
  return params.slotInputError;
}
