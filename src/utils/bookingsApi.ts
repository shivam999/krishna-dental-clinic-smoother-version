import type { BookingRequest } from '../data/clinic';

export interface WhatsAppBookingResult {
  sent: boolean;
  provider: 'meta' | 'twilio' | 'manual';
  pdfDownloadUrl: string | null;
  slipPageUrl?: string | null;
  cancelUrl?: string | null;
  whatsappUrl: string;
  message: string;
}

export interface ClinicNotificationResult {
  sent: boolean;
  channels: string[];
  clinicWhatsappUrl: string;
}

export interface CreateServerBookingSuccess {
  ok: true;
  booking: BookingRequest;
  bookedSlotMinutes: number[];
  clinicNotification: ClinicNotificationResult;
  patientConfirmation: WhatsAppBookingResult;
}

export interface CreateServerBookingFailure {
  ok: false;
  status: number;
  error: string;
  code?: 'SLOT_CONFLICT';
  bookedSlotMinutes?: number[];
}

export type CreateServerBookingResponse =
  | CreateServerBookingSuccess
  | CreateServerBookingFailure;

function isSafeWhatsAppUrl(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('https://wa.me/');
}

function isSafeHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function fetchBookedSlotsForDate(
  visitDate: string,
  signal?: AbortSignal,
): Promise<number[] | null> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(visitDate)) return null;
  try {
    const res = await fetch(
      `/api/appointments/availability?date=${encodeURIComponent(visitDate)}`,
      { cache: 'no-store', signal },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { bookedSlotMinutes?: unknown };
    if (!Array.isArray(data.bookedSlotMinutes)) return null;
    return data.bookedSlotMinutes.filter((n): n is number => typeof n === 'number');
  } catch {
    return null;
  }
}

export async function createServerBooking(
  input: Omit<BookingRequest, 'id' | 'createdAt'>,
): Promise<CreateServerBookingResponse> {
  try {
    const res = await fetch('/api/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });

    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;

    if (!res.ok) {
      const bookedSlotMinutes = Array.isArray(data.bookedSlotMinutes)
        ? data.bookedSlotMinutes.filter((n): n is number => typeof n === 'number')
        : undefined;
      return {
        ok: false,
        status: res.status,
        error:
          typeof data.error === 'string' && data.error.trim()
            ? data.error
            : 'Unable to submit your appointment right now. Please try again.',
        code: data.code === 'SLOT_CONFLICT' ? 'SLOT_CONFLICT' : undefined,
        bookedSlotMinutes,
      };
    }

    const booking = data.booking as BookingRequest;
    const bookedSlotMinutes = Array.isArray(data.bookedSlotMinutes)
      ? data.bookedSlotMinutes.filter((n): n is number => typeof n === 'number')
      : [];

    const rawClinic = (data.clinicNotification || {}) as Partial<ClinicNotificationResult>;
    const rawPatient = (data.patientConfirmation || {}) as Partial<WhatsAppBookingResult>;

    const clinicWhatsappUrl = isSafeWhatsAppUrl(rawClinic.clinicWhatsappUrl)
      ? rawClinic.clinicWhatsappUrl
      : '';

    const provider =
      rawPatient.provider === 'meta' ||
      rawPatient.provider === 'twilio' ||
      rawPatient.provider === 'manual'
        ? rawPatient.provider
        : 'manual';

    return {
      ok: true,
      booking,
      bookedSlotMinutes,
      clinicNotification: {
        sent: Boolean(rawClinic.sent),
        channels: Array.isArray(rawClinic.channels)
          ? rawClinic.channels.filter((c): c is string => typeof c === 'string')
          : [],
        clinicWhatsappUrl,
      },
      patientConfirmation: {
        sent: Boolean(rawPatient.sent),
        provider,
        pdfDownloadUrl: isSafeHttpUrl(rawPatient.pdfDownloadUrl) ? rawPatient.pdfDownloadUrl : null,
        slipPageUrl: isSafeHttpUrl(rawPatient.slipPageUrl) ? rawPatient.slipPageUrl : null,
        cancelUrl: isSafeHttpUrl(rawPatient.cancelUrl) ? rawPatient.cancelUrl : null,
        whatsappUrl: isSafeWhatsAppUrl(rawPatient.whatsappUrl)
          ? rawPatient.whatsappUrl
          : clinicWhatsappUrl,
        message: typeof rawPatient.message === 'string' ? rawPatient.message : '',
      },
    };
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Network error while reaching the clinic server. Please check your connection and try again.',
    };
  }
}

// --- Protected Clinic Desk API ---

export type DeskAppointmentStatus = 'confirmed' | 'completed' | 'cancelled';

export interface DeskAppointmentItem {
  id: string;
  status: DeskAppointmentStatus;
  patientName: string;
  patientAge?: string;
  patientGender?: string;
  patientPhone: string;
  patientCity?: string;
  patientState?: string;
  visitReason: string;
  visitDate: string;
  timeSlot: string;
  slotStartMinutes: number;
  notes: string;
  clinicNotified: boolean;
  clinicNotifyChannels: string[];
  patientNotified: boolean;
  pdfDownloadUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeskAuthStatus {
  mode: 'env' | 'claimed' | 'unclaimed' | 'locked';
  retentionDays: number;
  clinicWhatsappApiConfigured: boolean;
  clinicEmailConfigured: boolean;
}

export async function getDeskAuthStatus(): Promise<DeskAuthStatus> {
  const res = await fetch('/api/desk/auth-status', { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('Unable to check Clinic Desk status.');
  }
  return (await res.json()) as DeskAuthStatus;
}

export async function setupDeskPasscode(
  passcode: string,
): Promise<{ ok: true; token: string; expiresAt: number } | { ok: false; error: string }> {
  const res = await fetch('/api/desk/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    token?: string;
    expiresAt?: number;
    error?: string;
  };
  if (!res.ok || !data.token) {
    return { ok: false, error: data.error || 'Unable to set up Clinic Desk passcode.' };
  }
  return { ok: true, token: data.token, expiresAt: data.expiresAt || 0 };
}

export async function loginDesk(
  passcode: string,
): Promise<{ ok: true; token: string; expiresAt: number } | { ok: false; error: string }> {
  const res = await fetch('/api/desk/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    token?: string;
    expiresAt?: number;
    error?: string;
  };
  if (!res.ok || !data.token) {
    return { ok: false, error: data.error || 'Incorrect Clinic Desk passcode.' };
  }
  return { ok: true, token: data.token, expiresAt: data.expiresAt || 0 };
}

export async function fetchDeskAppointments(
  token: string,
  options: { scope: 'day' | 'upcoming' | 'all'; date: string },
): Promise<
  | {
      ok: true;
      date: string;
      todayIst: string;
      retentionDays: number;
      appointments: DeskAppointmentItem[];
    }
  | { ok: false; status: number; error: string }
> {
  const params = new URLSearchParams({ scope: options.scope, date: options.date });
  const res = await fetch(`/api/desk/appointments?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as {
    date?: string;
    todayIst?: string;
    retentionDays?: number;
    appointments?: DeskAppointmentItem[];
    error?: string;
  };
  if (!res.ok) {
    return { ok: false, status: res.status, error: data.error || 'Failed to load appointments.' };
  }
  return {
    ok: true,
    date: data.date || options.date,
    todayIst: data.todayIst || options.date,
    retentionDays: data.retentionDays || 90,
    appointments: Array.isArray(data.appointments) ? data.appointments : [],
  };
}

export async function updateDeskAppointmentStatus(
  token: string,
  id: string,
  status: DeskAppointmentStatus,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const res = await fetch(`/api/desk/appointments/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ status }),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    return { ok: false, status: res.status, error: data.error || 'Failed to update status.' };
  }
  return { ok: true };
}

export async function deleteDeskAppointment(
  token: string,
  id: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const res = await fetch(`/api/desk/appointments/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    return { ok: false, status: res.status, error: data.error || 'Failed to delete appointment.' };
  }
  return { ok: true };
}
