import { CLINIC_INFO, type BookingRequest } from '../data/clinic';
import { formatAppointmentDisplayDate } from './appointmentPdfDoc';

export interface WhatsAppBookingResult {
  sent: boolean;
  provider: 'meta' | 'twilio' | 'manual';
  pdfDownloadUrl: string | null;
  whatsappUrl: string;
  message: string;
}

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

export function buildFallbackWhatsAppResult(booking: BookingRequest): WhatsAppBookingResult {
  const digits = booking.patientPhone.replace(/\D/g, '');
  const normalizedPhone = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  const formattedDate = formatAppointmentDisplayDate(booking.visitDate);

  const message = [
    `Dear ${booking.patientName},`,
    '',
    `Thank you for booking a dental treatment session with ${CLINIC_INFO.clinicName}.`,
    '',
    'Appointment Details:',
    `• Reference: ${booking.id.toUpperCase()}`,
    `• Treatment: ${booking.visitReason}`,
    `• Date: ${formattedDate}`,
    `• Time Slot: ${booking.timeSlot}`,
    `• Doctor: ${CLINIC_INFO.doctorFull}`,
    '',
    `Clinic Address: ${CLINIC_INFO.address}`,
    `Phone: ${CLINIC_INFO.phoneDisplay} / ${CLINIC_INFO.alternatePhoneDisplay}`,
    '',
    'Please arrive 10 minutes before your scheduled slot. We look forward to caring for your smile.',
  ].join('\n');

  return {
    sent: false,
    provider: 'manual',
    pdfDownloadUrl: null,
    whatsappUrl: `https://wa.me/91${normalizedPhone}?text=${encodeURIComponent(message)}`,
    message,
  };
}

export async function sendBookingWhatsAppConfirmation(
  booking: BookingRequest,
): Promise<WhatsAppBookingResult> {
  const fallback = buildFallbackWhatsAppResult(booking);

  try {
    const response = await fetch('/api/appointments/notify-whatsapp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        id: booking.id,
        patientName: booking.patientName,
        patientAge: booking.patientAge,
        patientGender: booking.patientGender,
        patientPhone: booking.patientPhone,
        patientCity: booking.patientCity,
        patientState: booking.patientState,
        visitReason: booking.visitReason,
        visitDate: booking.visitDate,
        timeSlot: booking.timeSlot,
        notes: booking.notes,
      }),
    });

    if (!response.ok) {
      return fallback;
    }

    const data = (await response.json()) as Partial<WhatsAppBookingResult>;
    const provider =
      data.provider === 'meta' || data.provider === 'twilio' || data.provider === 'manual'
        ? data.provider
        : 'manual';

    return {
      sent: Boolean(data.sent),
      provider,
      pdfDownloadUrl: isSafeHttpUrl(data.pdfDownloadUrl) ? data.pdfDownloadUrl : null,
      whatsappUrl: isSafeWhatsAppUrl(data.whatsappUrl) ? data.whatsappUrl : fallback.whatsappUrl,
      message: typeof data.message === 'string' && data.message.trim() ? data.message : fallback.message,
    };
  } catch {
    return fallback;
  }
}
