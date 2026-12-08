import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  buildAppointmentPdfDoc,
  CLINIC_PDF_META,
  formatAppointmentDisplayDate,
  getAppointmentPdfFilename,
  type AppointmentSlipPayload,
} from './src/utils/appointmentPdfDoc.ts';
import {
  getSessionGroupsForDate,
  isDateSunday,
  parseSlotStartMinutes,
} from './src/utils/bookingSchedule.ts';
import {
  cancelAppointmentBySlipCode,
  claimDeskPasscodeHash,
  countActiveFutureBookingsForPhone,
  createAppointmentRecord,
  deleteAppointmentRecord,
  getAppointmentBySlipCode,
  getBookedSlotMinutesForDate,
  getDailyIpBookingCount,
  getRetentionDays,
  getStoredDeskPasscodeHash,
  incrementDailyIpBookingCount,
  initBookingsDb,
  listAppointmentsForDesk,
  purgeExpiredRecords,
  resolveSlipCodeFromDb,
  SlotConflictError,
  updateAppointmentDeliveryMetadata,
  updateAppointmentStatus,
  verifyScryptPasscodeHash,
  type AppointmentStatus,
  type StoredAppointment,
} from './server/bookingsDb.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

const missingProductionSecrets: string[] = [];

function loadSigningSecret(envName: 'DESK_SESSION_SECRET' | 'PDF_SIGNING_SECRET'): string {
  const configured = process.env[envName]?.trim();
  if (configured) {
    if (IS_PRODUCTION && configured.length < 32) {
      console.warn(
        `[SECURITY WARNING] ${envName} is shorter than 32 characters. Use at least 32 random bytes in production.`,
      );
    }
    return configured;
  }

  if (IS_PRODUCTION) {
    missingProductionSecrets.push(envName);
  }

  return crypto.randomBytes(32).toString('hex');
}

const PDF_SIGNING_SECRET = loadSigningSecret('PDF_SIGNING_SECRET');
const DESK_SESSION_SECRET = loadSigningSecret('DESK_SESSION_SECRET');
const SLIP_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const DESK_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX_REQUESTS = 20;
const MAX_ACTIVE_BOOKINGS_PER_PHONE = 2;
const MAX_DAILY_BOOKINGS_PER_IP = 3;
const DESK_AUTH_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const DESK_AUTH_MAX_ATTEMPTS = 12;

const DEFAULT_CLINIC_WHATSAPP_DIGITS = '919948604141';
const CLINIC_PHONE_CONTACT = `${CLINIC_PDF_META.phoneDisplay} / ${CLINIC_PDF_META.alternatePhoneDisplay}`;

const rateBuckets = new Map<string, number[]>();

function isRateLimited(bucketKey: string, windowMs: number, maxRequests: number): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;

  if (rateBuckets.size > 5000) {
    for (const [key, timestamps] of rateBuckets.entries()) {
      const active = timestamps.filter((t) => t > cutoff);
      if (active.length === 0) {
        rateBuckets.delete(key);
      } else {
        rateBuckets.set(key, active);
      }
    }
  }

  const recent = (rateBuckets.get(bucketKey) || []).filter((t) => t > cutoff);
  if (recent.length >= maxRequests) {
    rateBuckets.set(bucketKey, recent);
    return true;
  }

  recent.push(now);
  rateBuckets.set(bucketKey, recent);
  return false;
}

function getClinicWhatsAppDigits(): string {
  const raw = (process.env.CLINIC_WHATSAPP_NUMBER || DEFAULT_CLINIC_WHATSAPP_DIGITS).replace(
    /\D/g,
    '',
  );
  if (raw.length === 10) return `91${raw}`;
  if (raw.length >= 11 && raw.length <= 15) return raw;
  return DEFAULT_CLINIC_WHATSAPP_DIGITS;
}

function getIstClock(date = new Date()): { todayIso: string; maxDateIso: string; minutesNow: number } {
  // India Standard Time is UTC+05:30 year-round (no DST)
  const ist = new Date(date.getTime() + 330 * 60 * 1000);
  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth();
  const day = ist.getUTCDate();
  const todayIso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  const targetMonthIndex = month + 1;
  const maxYear = year + Math.floor(targetMonthIndex / 12);
  const maxMonth = targetMonthIndex % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(maxYear, maxMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);
  const maxDateIso = `${maxYear}-${String(maxMonth + 1).padStart(2, '0')}-${String(
    clampedDay,
  ).padStart(2, '0')}`;

  const minutesNow = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  return { todayIso, maxDateIso, minutesNow };
}

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function isValidIsoDate(iso: string): boolean {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2024 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function validateBookingInput(
  raw: unknown,
): { ok: true; data: AppointmentSlipPayload } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Invalid appointment payload.' };
  }

  const body = raw as Record<string, unknown>;
  const rawId = cleanText(body.id, 40).replace(/[^A-Za-z0-9_-]/g, '');
  const id = rawId || `kdc-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;

  const patientName = cleanText(body.patientName, 100);
  if (patientName.length < 2) {
    return { ok: false, error: 'Patient name is required.' };
  }

  const rawPhone = typeof body.patientPhone === 'string' ? body.patientPhone.replace(/\D/g, '') : '';
  const patientPhone =
    rawPhone.length === 12 && rawPhone.startsWith('91') ? rawPhone.slice(2) : rawPhone;
  if (!/^[6-9]\d{9}$/.test(patientPhone)) {
    return { ok: false, error: 'A valid 10-digit Indian mobile number is required.' };
  }

  const visitReason = cleanText(body.visitReason, 160);
  if (visitReason.length < 2) {
    return { ok: false, error: 'Treatment or visit reason is required.' };
  }

  const visitDate = cleanText(body.visitDate, 16);
  if (!isValidIsoDate(visitDate)) {
    return { ok: false, error: 'A valid appointment date (YYYY-MM-DD) is required.' };
  }

  const timeSlot = cleanText(body.timeSlot, 60);
  if (timeSlot.length < 3) {
    return { ok: false, error: 'Appointment time slot is required.' };
  }

  const rawAge = cleanText(body.patientAge, 6).replace(/\D/g, '');
  const ageNum = rawAge ? Number(rawAge) : NaN;
  const patientAge =
    Number.isInteger(ageNum) && ageNum >= 1 && ageNum <= 120 ? String(ageNum) : undefined;

  const patientGender = cleanText(body.patientGender, 40) || undefined;
  const patientCity = cleanText(body.patientCity, 80) || undefined;
  const patientState = cleanText(body.patientState, 80) || undefined;
  const notes = cleanText(body.notes, 400);

  return {
    ok: true,
    data: {
      id,
      patientName,
      patientAge,
      patientGender,
      patientPhone,
      patientCity,
      patientState,
      visitReason,
      visitDate,
      timeSlot,
      notes,
    },
  };
}

function validateClinicScheduleSlot(
  visitDate: string,
  timeSlot: string,
): { ok: true; startMinutes: number; canonicalRangeLabel: string } | { ok: false; error: string } {
  const { todayIso, maxDateIso, minutesNow } = getIstClock();

  if (visitDate < todayIso) {
    return { ok: false, error: 'Please choose today or an upcoming date.' };
  }

  if (visitDate > maxDateIso) {
    return {
      ok: false,
      error: `Appointments can only be booked up to 1 month in advance (through ${formatAppointmentDisplayDate(
        maxDateIso,
      )}).`,
    };
  }

  const startMinutes = parseSlotStartMinutes(timeSlot);
  if (startMinutes === null) {
    return { ok: false, error: 'Please select a valid 30-minute clinic slot.' };
  }

  const isSunday = isDateSunday(visitDate);
  const validSlots = getSessionGroupsForDate(isSunday).flatMap((group) => group.slots);
  const matched = validSlots.find((slot) => slot.startMinutes === startMinutes);

  if (!matched) {
    return {
      ok: false,
      error: isSunday
        ? 'That time is outside Sunday clinic hours (10:30 AM – 1:00 PM & 2:00 PM – 3:00 PM).'
        : 'That time is outside clinic hours or falls during the 1:00 PM – 2:00 PM lunch break.',
    };
  }

  if (visitDate === todayIso && matched.startMinutes <= minutesNow) {
    return {
      ok: false,
      error: 'That session time has already passed today. Please choose an upcoming slot.',
    };
  }

  return {
    ok: true,
    startMinutes: matched.startMinutes,
    canonicalRangeLabel: matched.rangeLabel,
  };
}

interface SignedSlipEnvelope {
  v: 1;
  exp: number;
  data: AppointmentSlipPayload;
}

const CLINIC_LOGO_PATH = path.resolve(__dirname, 'public/assets/clinic-logo-light.jpg');

const CLINIC_LOGO_DATA_URL: string | null = (() => {
  try {
    if (!fs.existsSync(CLINIC_LOGO_PATH)) return null;
    const base64 = fs.readFileSync(CLINIC_LOGO_PATH).toString('base64');
    return `data:image/jpeg;base64,${base64}`;
  } catch {
    return null;
  }
})();

async function sendAppointmentSlipPdf(
  res: Response,
  booking: AppointmentSlipPayload,
  cancelUrl?: string | null,
): Promise<void> {
  const doc = await buildAppointmentPdfDoc(booking, CLINIC_LOGO_DATA_URL, cancelUrl);
  const pdfBuffer = Buffer.from(doc.output('arraybuffer'));
  const filename = getAppointmentPdfFilename(booking.visitDate);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.status(200).send(pdfBuffer);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildSecurityCspHeader(): string {
  const scriptSrc = IS_PRODUCTION
    ? "'self' https://maps.googleapis.com https://maps.gstatic.com"
    : "'self' 'unsafe-inline' https://maps.googleapis.com https://maps.gstatic.com";

  const frameAncestors = IS_PRODUCTION
    ? "frame-ancestors 'none'"
    : "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.usercontent.goog";

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    frameAncestors,
    "form-action 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://maps.googleapis.com https://maps.gstatic.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https://maps.googleapis.com https://maps.gstatic.com https://*.googleapis.com https://*.gstatic.com https://*.ggpht.com",
    "connect-src 'self' blob: https://maps.googleapis.com https://maps.gstatic.com https://*.googleapis.com https://*.gstatic.com",
    "frame-src 'self' https://www.google.com https://maps.google.com",
    "worker-src 'self' blob:",
  ].join('; ');
}

function applySecurityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Content-Security-Policy', buildSecurityCspHeader());
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (IS_PRODUCTION) {
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
}

function isSameOriginPost(req: Request): boolean {
  const originHeader = req.get('origin')?.trim();
  if (!originHeader) {
    const refererHeader = req.get('referer')?.trim();
    if (!refererHeader) return true;
    try {
      const refOrigin = new URL(refererHeader).origin;
      const expected = resolvePublicBaseUrl(req);
      const host = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0]?.trim();
      return refOrigin === expected || (Boolean(host) && new URL(refererHeader).host === host);
    } catch {
      return false;
    }
  }

  try {
    const parsedOrigin = new URL(originHeader);
    const expected = resolvePublicBaseUrl(req);
    const host = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0]?.trim();
    return parsedOrigin.origin === expected || (Boolean(host) && parsedOrigin.host === host);
  } catch {
    return false;
  }
}

function renderAppointmentSlipHtml(
  appointment: StoredAppointment,
  options: { confirmCancelMode?: boolean; justCancelled?: boolean } = {},
): string {
  const formattedDate = formatAppointmentDisplayDate(appointment.visitDate);
  const safeCode = encodeURIComponent(appointment.slipCode);
  const pdfHref = `/slip/${safeCode}/pdf`;
  const slipHref = `/slip/${safeCode}`;
  const cancelHref = `/slip/${safeCode}/cancel`;

  const statusLabel =
    appointment.status === 'cancelled'
      ? 'Cancelled — Slot Freed'
      : appointment.status === 'completed'
        ? 'Completed'
        : 'Confirmed';

  const statusBg =
    appointment.status === 'cancelled'
      ? '#fde8e8'
      : appointment.status === 'completed'
        ? '#e7eceb'
        : '#dcece7';
  const statusFg =
    appointment.status === 'cancelled'
      ? '#9b1c1c'
      : appointment.status === 'completed'
        ? '#2d3748'
        : '#075e63';

  const ageGender = [
    appointment.patientAge ? `${appointment.patientAge} yrs` : '',
    appointment.patientGender || '',
  ]
    .filter(Boolean)
    .join(' / ');
  const location = [appointment.patientCity, appointment.patientState].filter(Boolean).join(', ');

  const bannerHtml = options.justCancelled
    ? `<div class="banner banner-cancelled" role="status"><strong>Appointment cancelled.</strong> Your 30-minute slot (${escapeHtml(formattedDate)} · ${escapeHtml(appointment.timeSlot)}) has been released for other patients.</div>`
    : options.confirmCancelMode && appointment.status === 'confirmed'
      ? `<div class="banner banner-warn" role="alert"><strong>Cancel this appointment?</strong> Confirm below to cancel your booking and immediately free this 30-minute clinic slot.</div>`
      : '';

  const actionHtml =
    appointment.status === 'confirmed'
      ? options.confirmCancelMode
        ? `<form method="POST" action="${cancelHref}" class="actions">
             <button type="submit" class="btn btn-danger">Confirm Cancellation &amp; Free Slot</button>
             <a href="${slipHref}" class="btn btn-secondary">Keep Appointment</a>
           </form>`
        : `<div class="actions">
             <a href="${pdfHref}" class="btn btn-primary">Download PDF Slip</a>
             <a href="${cancelHref}" class="btn btn-danger-outline">Cancel Appointment &amp; Free Slot</a>
           </div>`
      : `<div class="actions">
           <a href="${pdfHref}" class="btn btn-primary">Download PDF Slip</a>
           <a href="/#book" class="btn btn-secondary">Book Another Appointment</a>
         </div>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Appointment Slip · ${escapeHtml(CLINIC_PDF_META.clinicName)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f7f8f5; color: #1b1b22; line-height: 1.5; }
    .header { background: #075e63; color: #ffffff; padding: 24px 16px; }
    .wrap { max-width: 680px; margin: 0 auto; }
    .clinic-name { margin: 0; font-size: 22px; font-weight: 700; letter-spacing: 0.02em; }
    .clinic-sub { margin: 4px 0 0; font-size: 14px; color: rgba(255,255,255,0.9); }
    .main { padding: 24px 16px 40px; }
    .card { background: #ffffff; border: 1px solid #c8d7d1; border-radius: 14px; padding: 24px; }
    .top-row { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; border-bottom: 1px solid #e2eae7; padding-bottom: 16px; margin-bottom: 18px; }
    .title { margin: 0; font-size: 20px; font-weight: 700; }
    .ref { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; color: #4a4455; margin-top: 2px; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 999px; font-size: 13px; font-weight: 600; background: ${statusBg}; color: ${statusFg}; }
    .banner { border-radius: 10px; padding: 12px 14px; margin-bottom: 18px; font-size: 14px; }
    .banner-cancelled { background: #fde8e8; border: 1px solid #f5b5b5; color: #7f1d1d; }
    .banner-warn { background: #fff7ed; border: 1px solid #fdba74; color: #7c2d12; }
    dl { display: grid; grid-template-columns: 165px 1fr; gap: 10px 16px; margin: 0; }
    dt { font-size: 13px; font-weight: 600; color: #4a4455; }
    dd { margin: 0; font-size: 15px; color: #1b1b22; word-break: break-word; }
    .clinic-box { margin-top: 20px; background: #dcece7; border-radius: 10px; padding: 14px 16px; font-size: 14px; }
    .clinic-box strong { color: #075e63; display: block; margin-bottom: 4px; }
    .actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 22px; }
    .btn { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 10px 18px; border-radius: 999px; font-size: 14px; font-weight: 600; text-decoration: none; border: 1px solid transparent; cursor: pointer; }
    .btn-primary { background: #075e63; color: #ffffff; }
    .btn-primary:hover { background: #054a4e; }
    .btn-secondary { background: #ffffff; color: #1b1b22; border-color: #c8d7d1; }
    .btn-secondary:hover { border-color: #075e63; color: #075e63; }
    .btn-danger { background: #b91c1c; color: #ffffff; }
    .btn-danger:hover { background: #991b1b; }
    .btn-danger-outline { background: #ffffff; color: #b91c1c; border-color: #e5a3a3; }
    .btn-danger-outline:hover { background: #fde8e8; }
    .footer-note { margin-top: 18px; font-size: 13px; color: #4a4455; }
    @media (max-width: 560px) { dl { grid-template-columns: 1fr; gap: 4px; } dt { margin-top: 8px; } }
  </style>
</head>
<body>
  <header class="header">
    <div class="wrap">
      <h1 class="clinic-name">${escapeHtml(CLINIC_PDF_META.clinicName)}</h1>
      <p class="clinic-sub">${escapeHtml(CLINIC_PDF_META.doctorFull)} · ${escapeHtml(CLINIC_PDF_META.locationRegion)}</p>
    </div>
  </header>
  <main class="main">
    <div class="wrap">
      <section class="card">
        <div class="top-row">
          <div>
            <h2 class="title">Appointment Confirmation Slip</h2>
            <div class="ref">Ref: ${escapeHtml(appointment.id.toUpperCase())}</div>
          </div>
          <span class="badge">${escapeHtml(statusLabel)}</span>
        </div>
        ${bannerHtml}
        <dl>
          <dt>Patient Name</dt>
          <dd>${escapeHtml(appointment.patientName)}</dd>
          ${ageGender ? `<dt>Age / Gender</dt><dd>${escapeHtml(ageGender)}</dd>` : ''}
          <dt>Mobile Number</dt>
          <dd>+91 ${escapeHtml(appointment.patientPhone)}</dd>
          ${location ? `<dt>Village / Town / City</dt><dd>${escapeHtml(location)}</dd>` : ''}
          <dt>Treatment / Reason</dt>
          <dd>${escapeHtml(appointment.visitReason)}</dd>
          <dt>Appointment Date</dt>
          <dd>${escapeHtml(formattedDate)}</dd>
          <dt>Time Slot</dt>
          <dd>${escapeHtml(appointment.timeSlot)}</dd>
          ${appointment.notes ? `<dt>Symptoms / Notes</dt><dd>${escapeHtml(appointment.notes)}</dd>` : ''}
        </dl>
        <div class="clinic-box">
          <strong>Clinic Location &amp; Contact</strong>
          <div>${escapeHtml(CLINIC_PDF_META.address)}</div>
          <div>Phone: ${escapeHtml(CLINIC_PHONE_CONTACT)} · Mon–Sat: ${escapeHtml(CLINIC_PDF_META.hoursWeekday)} · Sun: ${escapeHtml(CLINIC_PDF_META.hoursSunday)}</div>
        </div>
        ${actionHtml}
        <p class="footer-note">Please arrive 10 minutes before your scheduled slot. Need help rescheduling? Call ${escapeHtml(CLINIC_PHONE_CONTACT)}.</p>
      </section>
    </div>
  </main>
</body>
</html>`;
}

function verifySignedSlipToken(token: unknown): AppointmentSlipPayload | null {
  if (typeof token !== 'string' || token.length < 16 || token.length > 4096) {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', PDF_SIGNING_SECRET)
    .update(payloadB64)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8'),
    ) as Partial<SignedSlipEnvelope>;

    if (parsed.v !== 1 || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }

    const validated = validateBookingInput(parsed.data);
    return validated.ok ? validated.data : null;
  } catch {
    return null;
  }
}

function resolvePublicBaseUrl(req: Request): string {
  const explicitUrl = process.env.PUBLIC_APP_URL?.trim();
  if (explicitUrl) {
    try {
      const parsed = new URL(explicitUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // Fall through to validated request host
    }
  }

  const forwardedProto = (req.get('x-forwarded-proto') || '').split(',')[0]?.trim().toLowerCase();
  const proto =
    forwardedProto === 'https' || forwardedProto === 'http'
      ? forwardedProto
      : req.protocol === 'https'
        ? 'https'
        : 'http';

  const rawHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0]?.trim();

  const isLocalHost =
    !rawHost ||
    /^localhost(:\d+)?$/i.test(rawHost) ||
    /^127\.0\.0\.1(:\d+)?$/.test(rawHost) ||
    /^0\.0\.0\.0(:\d+)?$/.test(rawHost);

  if (rawHost && !isLocalHost && /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(rawHost)) {
    return `${proto}://${rawHost}`;
  }

  const fallbackEnvUrl = process.env.APP_URL?.trim();
  if (fallbackEnvUrl) {
    try {
      const parsed = new URL(fallbackEnvUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // Fall through
    }
  }

  if (rawHost && /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(rawHost)) {
    return `${proto}://${rawHost}`;
  }

  return `http://localhost:${PORT}`;
}

function buildClinicAlertMessage(
  booking: AppointmentSlipPayload,
  pdfDownloadUrl: string,
  slipPageUrl: string,
): string {
  const formattedDate = formatAppointmentDisplayDate(booking.visitDate);
  const demographics = [
    booking.patientAge ? `${booking.patientAge} yrs` : '',
    booking.patientGender || '',
  ]
    .filter(Boolean)
    .join(', ');
  const location = [booking.patientCity, booking.patientState].filter(Boolean).join(', ');

  return [
    `New Online Appointment — ${CLINIC_PDF_META.clinicName}`,
    '',
    `• Reference: ${booking.id.toUpperCase()}`,
    `• Patient: ${booking.patientName}${demographics ? ` (${demographics})` : ''}`,
    `• Phone: +91 ${booking.patientPhone}`,
    ...(location ? [`• Location: ${location}`] : []),
    `• Treatment: ${booking.visitReason}`,
    `• Date: ${formattedDate}`,
    `• Time Slot: ${booking.timeSlot}`,
    ...(booking.notes ? [`• Notes: ${booking.notes}`] : []),
    '',
    `Appointment Slip & Cancel Page: ${slipPageUrl}`,
    `Appointment Slip PDF: ${pdfDownloadUrl}`,
  ].join('\n');
}

function buildWhatsAppBodyWithoutUrl(booking: AppointmentSlipPayload): string {
  const formattedDate = formatAppointmentDisplayDate(booking.visitDate);
  return [
    `Dear ${booking.patientName},`,
    '',
    `Thank you for booking a dental treatment session with ${CLINIC_PDF_META.clinicName}.`,
    '',
    'Appointment Details:',
    `• Reference: ${booking.id.toUpperCase()}`,
    `• Treatment: ${booking.visitReason}`,
    `• Date: ${formattedDate}`,
    `• Time Slot: ${booking.timeSlot}`,
    `• Doctor: ${CLINIC_PDF_META.doctorFull}`,
    '',
    `Clinic Address: ${CLINIC_PDF_META.address}`,
    `Phone: ${CLINIC_PDF_META.phoneDisplay} / ${CLINIC_PDF_META.alternatePhoneDisplay}`,
    '',
    'Please arrive 10 minutes before your scheduled slot. Tap below to view/download your appointment slip or cancel to free the slot.',
  ].join('\n');
}

function buildWhatsAppConfirmationMessage(
  booking: AppointmentSlipPayload,
  pdfDownloadUrl: string,
  slipPageUrl: string,
): string {
  const formattedDate = formatAppointmentDisplayDate(booking.visitDate);
  return [
    `Dear ${booking.patientName},`,
    '',
    `Thank you for booking a dental treatment session with ${CLINIC_PDF_META.clinicName}.`,
    '',
    'Appointment Details:',
    `• Reference: ${booking.id.toUpperCase()}`,
    `• Treatment: ${booking.visitReason}`,
    `• Date: ${formattedDate}`,
    `• Time Slot: ${booking.timeSlot}`,
    `• Doctor: ${CLINIC_PDF_META.doctorFull}`,
    '',
    `Appointment Slip & Cancel Link: ${slipPageUrl}`,
    `Download PDF: ${pdfDownloadUrl}`,
    '',
    `Clinic Address: ${CLINIC_PDF_META.address}`,
    `Phone: ${CLINIC_PDF_META.phoneDisplay} / ${CLINIC_PDF_META.alternatePhoneDisplay}`,
    '',
    'Please arrive 10 minutes before your scheduled slot. We look forward to caring for your smile.',
  ].join('\n');
}

async function sendWhatsAppToRecipient(options: {
  recipientDigits: string;
  bodyText: string;
  interactiveBodyText?: string;
  ctaUrl?: string;
  ctaLabel?: string;
}): Promise<{ sent: boolean; provider: 'meta' | 'twilio' | 'manual' }> {
  const metaPhoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim().replace(/[^0-9]/g, '');
  const metaAccessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();

  if (metaPhoneNumberId && metaAccessToken) {
    const apiVersion = (process.env.WHATSAPP_API_VERSION || 'v21.0')
      .trim()
      .replace(/[^a-zA-Z0-9._-]/g, '');
    const endpoint = `https://graph.facebook.com/${apiVersion}/${metaPhoneNumberId}/messages`;

    try {
      if (options.interactiveBodyText && options.ctaUrl && options.ctaLabel) {
        const interactiveRes = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${metaAccessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: options.recipientDigits,
            type: 'interactive',
            interactive: {
              type: 'cta_url',
              body: { text: options.interactiveBodyText },
              footer: {
                text: `${CLINIC_PDF_META.clinicName} · ${CLINIC_PDF_META.locationRegion}`,
              },
              action: {
                name: 'cta_url',
                parameters: {
                  display_text: options.ctaLabel,
                  url: options.ctaUrl,
                },
              },
            },
          }),
          signal: AbortSignal.timeout(10000),
        });

        if (interactiveRes.ok) {
          return { sent: true, provider: 'meta' };
        }
      }

      const textRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${metaAccessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: options.recipientDigits,
          type: 'text',
          text: {
            preview_url: false,
            body: options.bodyText,
          },
        }),
        signal: AbortSignal.timeout(10000),
      });

      if (textRes.ok) {
        return { sent: true, provider: 'meta' };
      }
      console.error('WhatsApp Cloud API delivery failed with status:', textRes.status);
    } catch (err) {
      console.error(
        'WhatsApp Cloud API request error:',
        err instanceof Error ? err.message : 'unknown',
      );
    }
  }

  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim().replace(/[^A-Za-z0-9]/g, '');
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioFromRaw = process.env.TWILIO_WHATSAPP_FROM?.trim();

  if (twilioSid && twilioToken && twilioFromRaw) {
    const twilioFrom = twilioFromRaw.startsWith('whatsapp:')
      ? twilioFromRaw
      : `whatsapp:${twilioFromRaw}`;
    const authHeader = Buffer.from(`${twilioSid}:${twilioToken}`, 'utf8').toString('base64');
    const formBody = new URLSearchParams({
      From: twilioFrom,
      To: `whatsapp:+${options.recipientDigits}`,
      Body: options.bodyText,
    });

    try {
      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: formBody.toString(),
          signal: AbortSignal.timeout(10000),
        },
      );

      if (response.ok) {
        return { sent: true, provider: 'twilio' };
      }
      console.error('Twilio WhatsApp delivery failed with status:', response.status);
    } catch (err) {
      console.error(
        'Twilio WhatsApp request error:',
        err instanceof Error ? err.message : 'unknown',
      );
    }
  }

  return { sent: false, provider: 'manual' };
}

async function sendClinicEmailAlert(
  booking: AppointmentSlipPayload,
  clinicTextMessage: string,
): Promise<boolean> {
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const clinicEmail = process.env.CLINIC_NOTIFY_EMAIL?.trim();
  const fromEmail =
    process.env.CLINIC_NOTIFY_FROM_EMAIL?.trim() || 'appointments@krishnadentalclinic.local';

  if (!resendApiKey || !clinicEmail) return false;

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [clinicEmail],
        subject: `New Appointment: ${booking.patientName} — ${formatAppointmentDisplayDate(
          booking.visitDate,
        )} (${booking.timeSlot})`,
        text: clinicTextMessage,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      console.error('Clinic email alert failed with status:', response.status);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Clinic email alert error:', err instanceof Error ? err.message : 'unknown');
    return false;
  }
}

// --- Clinic Desk Auth Helpers ---
function getDeskAuthMode(): 'env' | 'claimed' | 'unclaimed' | 'locked' {
  if (IS_PRODUCTION) {
    return process.env.CLINIC_DESK_PASSCODE?.trim() ? 'env' : 'locked';
  }
  if (process.env.CLINIC_DESK_PASSCODE?.trim()) return 'env';
  if (getStoredDeskPasscodeHash()) return 'claimed';
  return 'unclaimed';
}

function verifyDeskPasscode(passcode: string): boolean {
  const envPasscode = process.env.CLINIC_DESK_PASSCODE?.trim();
  if (envPasscode) {
    const a = crypto.createHash('sha256').update(passcode).digest();
    const b = crypto.createHash('sha256').update(envPasscode).digest();
    return crypto.timingSafeEqual(a, b);
  }
  if (IS_PRODUCTION) {
    return false;
  }
  const storedHash = getStoredDeskPasscodeHash();
  if (!storedHash) return false;
  return verifyScryptPasscodeHash(passcode, storedHash);
}

function issueDeskToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + DESK_TOKEN_TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({ role: 'desk', exp: expiresAt, nonce: crypto.randomBytes(8).toString('hex') }),
    'utf8',
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', DESK_SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function verifyDeskToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, providedSig] = parts;
  if (!payload || !providedSig) return false;

  const expectedSig = crypto
    .createHmac('sha256', DESK_SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'desk' && typeof decoded.exp === 'number' && Date.now() < decoded.exp;
  } catch {
    return false;
  }
}

function requireDeskAuth(req: Request, res: Response, next: NextFunction): void {
  if (getDeskAuthMode() === 'locked') {
    res.status(503).json({
      error: 'Clinic Desk is locked because CLINIC_DESK_PASSCODE is not configured on the server.',
    });
    return;
  }

  const header = req.get('authorization') || '';
  const match = header.match(/^Bearer\s+([A-Za-z0-9._-]+)$/);
  if (!match || !verifyDeskToken(match[1])) {
    res.status(401).json({ error: 'Clinic Desk authentication required.' });
    return;
  }
  next();
}

async function startServer() {
  if (IS_PRODUCTION) {
    if (missingProductionSecrets.length > 0) {
      console.warn(
        `[SECURITY WARNING] Missing production environment variable(s): ${missingProductionSecrets.join(', ')}. Using ephemeral random secrets for this instance; set them in your hosting environment so tokens persist across restarts.`,
      );
    }

    if (!process.env.CLINIC_DESK_PASSCODE?.trim()) {
      console.warn(
        '[SECURITY WARNING] CLINIC_DESK_PASSCODE is not set in production. Clinic Desk login and /api/desk/setup remain locked until CLINIC_DESK_PASSCODE is configured.',
      );
    }

    const configuredPublicUrl = process.env.PUBLIC_APP_URL?.trim();
    let hasValidPublicUrl = false;
    if (configuredPublicUrl) {
      try {
        const parsed = new URL(configuredPublicUrl);
        hasValidPublicUrl = parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        hasValidPublicUrl = false;
      }
    }
    if (!hasValidPublicUrl) {
      console.warn(
        '[SECURITY WARNING] PUBLIC_APP_URL is not set to a valid http(s) origin in production. Canonical URLs, sitemap.xml, robots.txt, social meta tags, and appointment slip links will fall back to the request Host header until PUBLIC_APP_URL is configured.',
      );
    }
  }

  const dbMeta = initBookingsDb();
  console.log(
    `Bookings database initialized (${dbMeta.retentionDays}-day retention, purged ${dbMeta.purgedCount} expired records)`,
  );

  // Periodic retention cleanup every 6 hours
  const retentionTimer = setInterval(() => {
    try {
      purgeExpiredRecords();
    } catch {
      // Non-fatal
    }
  }, 6 * 60 * 60 * 1000);
  retentionTimer.unref();

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(applySecurityHeaders);
  app.use(express.json({ limit: '16kb' }));

  app.use(['/desk', '/api/desk', '/slip'], (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });

  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = resolvePublicBaseUrl(req);
    res
      .status(200)
      .type('text/plain')
      .send(
        [
          'User-agent: *',
          'Allow: /',
          'Disallow: /desk',
          'Disallow: /api/',
          'Disallow: /slip/',
          '',
          `Sitemap: ${baseUrl}/sitemap.xml`,
          '',
        ].join('\n'),
      );
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const baseUrl = resolvePublicBaseUrl(req);
    const escapedOrigin = escapeHtml(baseUrl);
    res
      .status(200)
      .type('application/xml')
      .send(
        [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          '  <url>',
          `    <loc>${escapedOrigin}/</loc>`,
          '    <changefreq>weekly</changefreq>',
          '    <priority>1.0</priority>',
          '  </url>',
          '</urlset>',
          '',
        ].join('\n'),
      );
  });

  // Public slot availability endpoint (NO patient PII returned)
  app.get('/api/appointments/availability', (req: Request, res: Response) => {
    const dateParam = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    const visitDate = dateParam || getIstClock().todayIso;
    if (!isValidIsoDate(visitDate)) {
      res.status(400).json({ error: 'Valid date query parameter (YYYY-MM-DD) is required.' });
      return;
    }

    const bookedSlotMinutes = getBookedSlotMinutesForDate(visitDate);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ visitDate, bookedSlotMinutes });
  });

  // Primary booking creation endpoint with server-side schedule, abuse caps & atomic slot conflict check
  app.post('/api/appointments', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    const clientKey = `book:${clientIp}`;
    if (isRateLimited(clientKey, RATE_LIMIT_WINDOW_MS, RATE_LIMIT_MAX_REQUESTS)) {
      res.status(429).json({
        error: `Too many booking attempts. Please wait a few minutes or call the clinic at ${CLINIC_PHONE_CONTACT}.`,
      });
      return;
    }

    const istClock = getIstClock();
    if (getDailyIpBookingCount(clientIp, istClock.todayIso) >= MAX_DAILY_BOOKINGS_PER_IP) {
      res.status(429).json({
        error: `You have reached the daily online booking limit (${MAX_DAILY_BOOKINGS_PER_IP} bookings per day). To book additional visits or reschedule, please call the clinic at ${CLINIC_PHONE_CONTACT}.`,
        code: 'IP_DAILY_LIMIT',
      });
      return;
    }

    const validated = validateBookingInput(req.body);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const input = validated.data;
    const scheduleCheck = validateClinicScheduleSlot(input.visitDate, input.timeSlot);
    if (!scheduleCheck.ok) {
      res.status(400).json({ error: scheduleCheck.error });
      return;
    }

    const activeForPhone = countActiveFutureBookingsForPhone(
      input.patientPhone,
      istClock.todayIso,
      istClock.minutesNow,
    );
    if (activeForPhone >= MAX_ACTIVE_BOOKINGS_PER_PHONE) {
      res.status(429).json({
        error: `This mobile number already has ${MAX_ACTIVE_BOOKINGS_PER_PHONE} active upcoming appointments. Please use the cancel link on your appointment slip to free a slot, or call the clinic at ${CLINIC_PHONE_CONTACT}.`,
        code: 'PHONE_BOOKING_LIMIT',
      });
      return;
    }

    let stored;
    try {
      stored = createAppointmentRecord({
        id: input.id,
        patientName: input.patientName,
        patientAge: input.patientAge,
        patientGender: input.patientGender,
        patientPhone: input.patientPhone,
        patientCity: input.patientCity,
        patientState: input.patientState,
        visitReason: input.visitReason,
        visitDate: input.visitDate,
        timeSlot: scheduleCheck.canonicalRangeLabel,
        slotStartMinutes: scheduleCheck.startMinutes,
        notes: input.notes,
        slipTtlMs: SLIP_TOKEN_TTL_MS,
      });
      incrementDailyIpBookingCount(clientIp, istClock.todayIso);
    } catch (err) {
      if (err instanceof SlotConflictError) {
        const bookedSlotMinutes = getBookedSlotMinutesForDate(input.visitDate);
        res.status(409).json({
          error:
            'This 30-minute slot was just booked by another patient. Please pick another open time.',
          code: 'SLOT_CONFLICT',
          bookedSlotMinutes,
        });
        return;
      }
      console.error('Failed to persist appointment:', err instanceof Error ? err.message : 'unknown');
      res.status(500).json({ error: 'Unable to save your appointment right now. Please call the clinic.' });
      return;
    }

    const baseUrl = resolvePublicBaseUrl(req);
    const slipPageUrl = `${baseUrl}/slip/${stored.slipCode}`;
    const pdfDownloadUrl = `${baseUrl}/slip/${stored.slipCode}/pdf`;
    const cancelUrl = `${baseUrl}/slip/${stored.slipCode}/cancel`;

    const slipPayload: AppointmentSlipPayload = {
      id: stored.id,
      patientName: stored.patientName,
      patientAge: stored.patientAge,
      patientGender: stored.patientGender,
      patientPhone: stored.patientPhone,
      patientCity: stored.patientCity,
      patientState: stored.patientState,
      visitReason: stored.visitReason,
      visitDate: stored.visitDate,
      timeSlot: stored.timeSlot,
      notes: stored.notes,
    };

    // 1. Primary path: notify the clinic desk (WhatsApp API + Email API if configured, plus wa.me to clinic number)
    const clinicDigits = getClinicWhatsAppDigits();
    const clinicMessage = buildClinicAlertMessage(slipPayload, pdfDownloadUrl, slipPageUrl);
    const clinicWhatsappUrl = `https://wa.me/${clinicDigits}?text=${encodeURIComponent(
      clinicMessage,
    )}`;

    const [clinicWaResult, clinicEmailSent] = await Promise.all([
      sendWhatsAppToRecipient({
        recipientDigits: clinicDigits,
        bodyText: clinicMessage,
      }),
      sendClinicEmailAlert(slipPayload, clinicMessage),
    ]);

    const clinicChannels: string[] = [];
    if (clinicWaResult.sent) clinicChannels.push(`whatsapp:${clinicWaResult.provider}`);
    if (clinicEmailSent) clinicChannels.push('email');
    const clinicNotified = clinicChannels.length > 0;

    // 2. Secondary path: patient confirmation (ONLY sent here after booking is persisted)
    const patientMessage = buildWhatsAppConfirmationMessage(
      slipPayload,
      pdfDownloadUrl,
      slipPageUrl,
    );
    const patientDelivery = await sendWhatsAppToRecipient({
      recipientDigits: `91${stored.patientPhone}`,
      bodyText: patientMessage,
      interactiveBodyText: buildWhatsAppBodyWithoutUrl(slipPayload),
      ctaUrl: slipPageUrl,
      ctaLabel: 'View Slip / Cancel',
    });

    updateAppointmentDeliveryMetadata(stored.id, {
      clinicNotified,
      clinicNotifyChannels: clinicChannels,
      patientNotified: patientDelivery.sent,
    });

    const bookedSlotMinutes = getBookedSlotMinutesForDate(stored.visitDate);

    res.status(201).json({
      booking: {
        id: stored.id,
        createdAt: stored.createdAt,
        patientName: stored.patientName,
        patientAge: stored.patientAge || '',
        patientGender: stored.patientGender || '',
        patientPhone: stored.patientPhone,
        patientCity: stored.patientCity || '',
        patientState: stored.patientState || '',
        visitReason: stored.visitReason,
        visitDate: stored.visitDate,
        timeSlot: stored.timeSlot,
        notes: stored.notes,
      },
      bookedSlotMinutes,
      clinicNotification: {
        sent: clinicNotified,
        channels: clinicChannels,
        clinicWhatsappUrl,
      },
      patientConfirmation: {
        sent: patientDelivery.sent,
        provider: patientDelivery.provider,
        pdfDownloadUrl,
        slipPageUrl,
        cancelUrl,
        whatsappUrl: clinicWhatsappUrl,
        message: clinicMessage,
      },
    });
  });

  // --- Protected Clinic Desk Routes ---
  app.get('/api/desk/auth-status', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      mode: getDeskAuthMode(),
      retentionDays: getRetentionDays(),
      clinicWhatsappApiConfigured: Boolean(
        (process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() &&
          process.env.WHATSAPP_ACCESS_TOKEN?.trim()) ||
          (process.env.TWILIO_ACCOUNT_SID?.trim() &&
            process.env.TWILIO_AUTH_TOKEN?.trim() &&
            process.env.TWILIO_WHATSAPP_FROM?.trim()),
      ),
      clinicEmailConfigured: Boolean(
        process.env.RESEND_API_KEY?.trim() && process.env.CLINIC_NOTIFY_EMAIL?.trim(),
      ),
    });
  });

  app.post('/api/desk/setup', (req: Request, res: Response) => {
    if (IS_PRODUCTION) {
      res.status(404).json({ error: 'API route not found.' });
      return;
    }

    const clientKey = `desk-auth:${req.ip || 'unknown'}`;
    if (isRateLimited(clientKey, DESK_AUTH_WINDOW_MS, DESK_AUTH_MAX_ATTEMPTS)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }

    if (getDeskAuthMode() !== 'unclaimed') {
      res.status(409).json({ error: 'Clinic Desk passcode is already configured.' });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 8 || passcode.length > 128) {
      res.status(400).json({ error: 'Choose a passcode between 8 and 128 characters.' });
      return;
    }

    const claimed = claimDeskPasscodeHash(passcode);
    if (!claimed) {
      res.status(409).json({ error: 'Clinic Desk passcode was already claimed.' });
      return;
    }

    const session = issueDeskToken();
    res.setHeader('Cache-Control', 'no-store');
    res.status(201).json({
      token: session.token,
      expiresAt: session.expiresAt,
    });
  });

  app.post('/api/desk/login', (req: Request, res: Response) => {
    const clientKey = `desk-auth:${req.ip || 'unknown'}`;
    if (isRateLimited(clientKey, DESK_AUTH_WINDOW_MS, DESK_AUTH_MAX_ATTEMPTS)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a few minutes.' });
      return;
    }

    const mode = getDeskAuthMode();
    if (mode === 'locked') {
      res.status(503).json({
        error: 'Clinic Desk is locked because CLINIC_DESK_PASSCODE is not configured on the server.',
      });
      return;
    }

    if (mode === 'unclaimed') {
      res.status(400).json({ error: 'Set up the Clinic Desk passcode first.' });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode || !verifyDeskPasscode(passcode)) {
      res.status(401).json({ error: 'Incorrect Clinic Desk passcode.' });
      return;
    }

    const session = issueDeskToken();
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      token: session.token,
      expiresAt: session.expiresAt,
    });
  });

  app.get('/api/desk/appointments', requireDeskAuth, (req: Request, res: Response) => {
    const scopeParam = typeof req.query.scope === 'string' ? req.query.scope.trim() : 'day';
    const scope: 'day' | 'upcoming' | 'all' =
      scopeParam === 'upcoming' || scopeParam === 'all' ? scopeParam : 'day';

    const dateParam = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    const date = isValidIsoDate(dateParam) ? dateParam : getIstClock().todayIso;

    const baseUrl = resolvePublicBaseUrl(req);
    const items = listAppointmentsForDesk({ scope, date }).map((item) => ({
      ...item,
      pdfDownloadUrl: `${baseUrl}/slip/${item.slipCode}/pdf`,
    }));

    res.setHeader('Cache-Control', 'private, no-store');
    res.status(200).json({
      scope,
      date,
      todayIst: getIstClock().todayIso,
      retentionDays: getRetentionDays(),
      appointments: items,
    });
  });

  app.patch('/api/desk/appointments/:id', requireDeskAuth, (req: Request, res: Response) => {
    const id = cleanText(req.params.id, 60).replace(/[^A-Za-z0-9_-]/g, '');
    const status = req.body?.status;
    if (!id || (status !== 'confirmed' && status !== 'completed' && status !== 'cancelled')) {
      res.status(400).json({ error: 'Valid appointment ID and status are required.' });
      return;
    }

    try {
      const updated = updateAppointmentStatus(id, status as AppointmentStatus);
      if (!updated) {
        res.status(404).json({ error: 'Appointment not found.' });
        return;
      }
      res.setHeader('Cache-Control', 'private, no-store');
      res.status(200).json({ appointment: updated });
    } catch (err) {
      if (err instanceof SlotConflictError) {
        res.status(409).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Failed to update appointment status.' });
    }
  });

  app.delete('/api/desk/appointments/:id', requireDeskAuth, (req: Request, res: Response) => {
    const id = cleanText(req.params.id, 60).replace(/[^A-Za-z0-9_-]/g, '');
    if (!id) {
      res.status(400).json({ error: 'Valid appointment ID is required.' });
      return;
    }

    const deleted = deleteAppointmentRecord(id);
    if (!deleted) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(200).json({ deleted: true, id });
  });

  // Patient appointment slip page (with PDF download and cancel/free-slot action)
  app.get('/slip/:code', (req: Request, res: Response) => {
    const code = typeof req.params.code === 'string' ? req.params.code : '';
    const appointment = getAppointmentBySlipCode(code);
    if (!appointment) {
      res.status(404).type('text/plain').send('Invalid or expired appointment slip link.');
      return;
    }

    const justCancelled = req.query.cancelled === '1';
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(200).type('html').send(renderAppointmentSlipHtml(appointment, { justCancelled }));
  });

  // Direct PDF slip download (includes clickable cancel link to the slip page)
  app.get('/slip/:code/pdf', async (req: Request, res: Response) => {
    const code = typeof req.params.code === 'string' ? req.params.code : '';
    const booking = resolveSlipCodeFromDb(code);
    if (!booking) {
      res.status(404).type('text/plain').send('Invalid or expired appointment slip link.');
      return;
    }
    const baseUrl = resolvePublicBaseUrl(req);
    const slipPageUrl = `${baseUrl}/slip/${encodeURIComponent(code)}`;
    await sendAppointmentSlipPdf(res, booking, slipPageUrl);
  });

  // Patient self-cancel confirmation page (GET never mutates state)
  app.get('/slip/:code/cancel', (req: Request, res: Response) => {
    const code = typeof req.params.code === 'string' ? req.params.code : '';
    const appointment = getAppointmentBySlipCode(code);
    if (!appointment) {
      res.status(404).type('text/plain').send('Invalid or expired appointment slip link.');
      return;
    }
    res.setHeader('Cache-Control', 'private, no-store');
    res
      .status(200)
      .type('html')
      .send(renderAppointmentSlipHtml(appointment, { confirmCancelMode: true }));
  });

  // Patient self-cancel action (POST frees the 30-minute slot immediately)
  app.post('/slip/:code/cancel', (req: Request, res: Response) => {
    if (!isSameOriginPost(req)) {
      res.status(403).type('text/plain').send('Cross-origin cancellation requests are not allowed.');
      return;
    }

    const code = typeof req.params.code === 'string' ? req.params.code : '';
    const updated = cancelAppointmentBySlipCode(code);
    if (!updated) {
      res.status(404).type('text/plain').send('Invalid or expired appointment slip link.');
      return;
    }

    res.setHeader('Cache-Control', 'private, no-store');
    res.redirect(303, `/slip/${encodeURIComponent(code)}?cancelled=1`);
  });

  app.get('/api/appointments/slip.pdf', async (req: Request, res: Response) => {
    const tokenParam = typeof req.query.token === 'string' ? req.query.token : '';
    const booking = verifySignedSlipToken(tokenParam);

    if (!booking) {
      res.status(400).type('text/plain').send('Invalid or expired appointment slip link.');
      return;
    }

    await sendAppointmentSlipPdf(res, booking);
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  function renderHtmlWithSeo(rawHtml: string, req: Request): string {
    const baseUrl = resolvePublicBaseUrl(req);
    let html = rawHtml.replaceAll('__PUBLIC_APP_URL__', baseUrl);
    if (req.path === '/desk' || req.path.startsWith('/desk/')) {
      html = html.replace(
        /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
        '<meta name="robots" content="noindex,nofollow" />',
      );
    }
    return html;
  }

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.get('*', async (req: Request, res: Response, next: NextFunction) => {
      try {
        const template = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).type('html').send(renderHtmlWithSeo(transformed, req));
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtmlTemplate = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req: Request, res: Response) => {
      res.status(200).type('html').send(renderHtmlWithSeo(indexHtmlTemplate, req));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Krishna Dental Clinic server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
