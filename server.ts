import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import {
  buildAppointmentPdfDoc,
  CLINIC_PDF_META,
  formatAppointmentDisplayDate,
  getAppointmentPdfFilename,
  type AppointmentSlipPayload,
} from './src/utils/appointmentPdfDoc.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PDF_SIGNING_SECRET =
  process.env.PDF_SIGNING_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const SLIP_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX_REQUESTS = 15;

const notifyRateBuckets = new Map<string, number[]>();

function isRateLimited(clientKey: string): boolean {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;

  if (notifyRateBuckets.size > 5000) {
    for (const [key, timestamps] of notifyRateBuckets.entries()) {
      const active = timestamps.filter((t) => t > cutoff);
      if (active.length === 0) {
        notifyRateBuckets.delete(key);
      } else {
        notifyRateBuckets.set(key, active);
      }
    }
  }

  const recent = (notifyRateBuckets.get(clientKey) || []).filter((t) => t > cutoff);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    notifyRateBuckets.set(clientKey, recent);
    return true;
  }

  recent.push(now);
  notifyRateBuckets.set(clientKey, recent);
  return false;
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
  const id = rawId || `bk-${Date.now()}`;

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

interface SignedSlipEnvelope {
  v: 1;
  exp: number;
  data: AppointmentSlipPayload;
}

interface StoredSlipRecord {
  exp: number;
  data: AppointmentSlipPayload;
}

const MAX_STORED_SLIPS = 5000;
const SLIP_STORE_PATH = path.join(os.tmpdir(), 'kdc-appointment-slips.json');
const slipStore = new Map<string, StoredSlipRecord>();

function loadSlipStoreFromDisk(): void {
  try {
    if (!fs.existsSync(SLIP_STORE_PATH)) return;
    const raw = fs.readFileSync(SLIP_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, StoredSlipRecord>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
    const now = Date.now();
    for (const [code, record] of Object.entries(parsed)) {
      if (
        /^[A-Za-z0-9_-]{12,32}$/.test(code) &&
        record &&
        typeof record.exp === 'number' &&
        record.exp > now
      ) {
        const validated = validateBookingInput(record.data);
        if (validated.ok) {
          slipStore.set(code, { exp: record.exp, data: validated.data });
        }
      }
    }
  } catch {
    // Ignore corrupt or unavailable temporary cache file
  }
}

function persistSlipStoreToDisk(): void {
  try {
    const now = Date.now();
    const out: Record<string, StoredSlipRecord> = {};
    for (const [code, record] of slipStore.entries()) {
      if (record.exp > now) {
        out[code] = record;
      } else {
        slipStore.delete(code);
      }
    }
    fs.writeFileSync(SLIP_STORE_PATH, JSON.stringify(out), { encoding: 'utf8', mode: 0o600 });
  } catch {
    // Non-fatal; in-memory store still serves slips
  }
}

loadSlipStoreFromDisk();

function createShortSlipCode(booking: AppointmentSlipPayload): string {
  const now = Date.now();
  if (slipStore.size >= MAX_STORED_SLIPS) {
    for (const [existingCode, record] of slipStore.entries()) {
      if (record.exp <= now || slipStore.size >= MAX_STORED_SLIPS) {
        slipStore.delete(existingCode);
      }
      if (slipStore.size < MAX_STORED_SLIPS) break;
    }
  }

  let code = crypto.randomBytes(12).toString('base64url');
  while (slipStore.has(code)) {
    code = crypto.randomBytes(12).toString('base64url');
  }

  slipStore.set(code, {
    exp: now + SLIP_TOKEN_TTL_MS,
    data: booking,
  });
  persistSlipStoreToDisk();
  return code;
}

function resolveShortSlipCode(code: unknown): AppointmentSlipPayload | null {
  if (typeof code !== 'string' || !/^[A-Za-z0-9_-]{12,32}$/.test(code)) {
    return null;
  }

  let record = slipStore.get(code);
  if (!record) {
    loadSlipStoreFromDisk();
    record = slipStore.get(code);
  }
  if (!record) return null;

  if (Date.now() > record.exp) {
    slipStore.delete(code);
    return null;
  }

  const validated = validateBookingInput(record.data);
  return validated.ok ? validated.data : null;
}

function sendAppointmentSlipPdf(res: Response, booking: AppointmentSlipPayload): void {
  const doc = buildAppointmentPdfDoc(booking);
  const pdfBuffer = Buffer.from(doc.output('arraybuffer'));
  const filename = getAppointmentPdfFilename(booking.visitDate);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(200).send(pdfBuffer);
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

  const rawHost = (req.get('x-forwarded-host') || req.get('host') || '')
    .split(',')[0]
    ?.trim();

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
    'Please arrive 10 minutes before your scheduled slot. Tap "Download PDF" below for your appointment slip.',
  ].join('\n');
}

function buildWhatsAppConfirmationMessage(
  booking: AppointmentSlipPayload,
  pdfDownloadUrl: string,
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
    `Download PDF: ${pdfDownloadUrl}`,
    '',
    `Clinic Address: ${CLINIC_PDF_META.address}`,
    `Phone: ${CLINIC_PDF_META.phoneDisplay} / ${CLINIC_PDF_META.alternatePhoneDisplay}`,
    '',
    'Please arrive 10 minutes before your scheduled slot. We look forward to caring for your smile.',
  ].join('\n');
}

async function dispatchWhatsAppMessage(
  booking: AppointmentSlipPayload,
  pdfDownloadUrl: string,
  textMessage: string,
): Promise<{ sent: boolean; provider: 'meta' | 'twilio' | 'manual' }> {
  const phoneDigits = booking.patientPhone;
  const metaPhoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim().replace(/[^0-9]/g, '');
  const metaAccessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();

  if (metaPhoneNumberId && metaAccessToken) {
    const apiVersion = (process.env.WHATSAPP_API_VERSION || 'v21.0')
      .trim()
      .replace(/[^a-zA-Z0-9._-]/g, '');
    const endpoint = `https://graph.facebook.com/${apiVersion}/${metaPhoneNumberId}/messages`;

    try {
      // Send an interactive CTA URL button so the URL is completely masked behind "Download PDF"
      const interactiveRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${metaAccessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: `91${phoneDigits}`,
          type: 'interactive',
          interactive: {
            type: 'cta_url',
            body: {
              text: buildWhatsAppBodyWithoutUrl(booking),
            },
            footer: {
              text: `${CLINIC_PDF_META.clinicName} · ${CLINIC_PDF_META.locationRegion}`,
            },
            action: {
              name: 'cta_url',
              parameters: {
                display_text: 'Download PDF',
                url: pdfDownloadUrl,
              },
            },
          },
        }),
        signal: AbortSignal.timeout(10000),
      });

      if (interactiveRes.ok) {
        return { sent: true, provider: 'meta' };
      }

      // Fall back to short-link text message if interactive CTA is unavailable on this Meta account
      const textRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${metaAccessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: `91${phoneDigits}`,
          type: 'text',
          text: {
            preview_url: false,
            body: textMessage,
          },
        }),
        signal: AbortSignal.timeout(10000),
      });

      if (textRes.ok) {
        return { sent: true, provider: 'meta' };
      }
      console.error('WhatsApp Cloud API delivery failed with status:', textRes.status);
    } catch (err) {
      console.error('WhatsApp Cloud API request error:', err instanceof Error ? err.message : 'unknown');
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
      To: `whatsapp:+91${phoneDigits}`,
      Body: textMessage,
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
      console.error('Twilio WhatsApp request error:', err instanceof Error ? err.message : 'unknown');
    }
  }

  return { sent: false, provider: 'manual' };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.post('/api/appointments/notify-whatsapp', async (req: Request, res: Response) => {
    const clientKey = req.ip || 'unknown';
    if (isRateLimited(clientKey)) {
      res.status(429).json({
        error: 'Too many confirmation requests. Please try again in a few minutes.',
      });
      return;
    }

    const validated = validateBookingInput(req.body);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const booking = validated.data;
    const baseUrl = resolvePublicBaseUrl(req);
    const shortCode = createShortSlipCode(booking);
    const pdfDownloadUrl = `${baseUrl}/slip/${shortCode}`;
    const message = buildWhatsAppConfirmationMessage(booking, pdfDownloadUrl);
    const whatsappUrl = `https://wa.me/91${booking.patientPhone}?text=${encodeURIComponent(message)}`;

    const delivery = await dispatchWhatsAppMessage(booking, pdfDownloadUrl, message);

    res.status(200).json({
      sent: delivery.sent,
      provider: delivery.provider,
      pdfDownloadUrl,
      whatsappUrl,
      message,
    });
  });

  app.get('/slip/:code', (req: Request, res: Response) => {
    const booking = resolveShortSlipCode(req.params.code);
    if (!booking) {
      res.status(404).type('text/plain').send('Invalid or expired appointment slip link.');
      return;
    }
    sendAppointmentSlipPdf(res, booking);
  });

  app.get('/api/appointments/slip.pdf', (req: Request, res: Response) => {
    const tokenParam = typeof req.query.token === 'string' ? req.query.token : '';
    const booking = verifySignedSlipToken(tokenParam);

    if (!booking) {
      res.status(400).type('text/plain').send('Invalid or expired appointment slip link.');
      return;
    }

    sendAppointmentSlipPdf(res, booking);
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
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
