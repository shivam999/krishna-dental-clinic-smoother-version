import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { AppointmentSlipPayload } from '../src/utils/appointmentPdfDoc.ts';

export type AppointmentStatus = 'confirmed' | 'completed' | 'cancelled';

export interface StoredAppointment {
  id: string;
  status: AppointmentStatus;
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
  slipCode: string;
  slipExpiresAt: number;
  clinicNotified: boolean;
  clinicNotifyChannels: string[];
  patientNotified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAppointmentRecordInput {
  id: string;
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
  slipTtlMs: number;
}

export class SlotConflictError extends Error {
  constructor(message = 'This 30-minute appointment slot has already been booked.') {
    super(message);
    this.name = 'SlotConflictError';
  }
}

function getDbFilePath(): string {
  const configured = process.env.BOOKINGS_DB_PATH?.trim();
  if (configured) {
    return path.resolve(configured);
  }
  return path.resolve(process.cwd(), 'data', 'clinic-bookings.sqlite');
}

export function getRetentionDays(): number {
  const raw = Number(process.env.BOOKING_RETENTION_DAYS);
  if (Number.isFinite(raw) && raw >= 7 && raw <= 3650) {
    return Math.floor(raw);
  }
  return 90;
}

interface RawAppointmentRow {
  id: string;
  status: string;
  patient_name: string;
  patient_age: string | null;
  patient_gender: string | null;
  patient_phone: string;
  patient_city: string | null;
  patient_state: string | null;
  visit_reason: string;
  visit_date: string;
  time_slot: string;
  slot_start_minutes: number;
  notes: string;
  slip_code: string;
  slip_expires_at: number;
  clinic_notified: number;
  clinic_notify_channels: string;
  patient_notified: number;
  created_at: string;
  updated_at: string;
}

function mapRow(row: RawAppointmentRow): StoredAppointment {
  const status: AppointmentStatus =
    row.status === 'completed' || row.status === 'cancelled' ? row.status : 'confirmed';
  return {
    id: row.id,
    status,
    patientName: row.patient_name,
    patientAge: row.patient_age || undefined,
    patientGender: row.patient_gender || undefined,
    patientPhone: row.patient_phone,
    patientCity: row.patient_city || undefined,
    patientState: row.patient_state || undefined,
    visitReason: row.visit_reason,
    visitDate: row.visit_date,
    timeSlot: row.time_slot,
    slotStartMinutes: row.slot_start_minutes,
    notes: row.notes || '',
    slipCode: row.slip_code,
    slipExpiresAt: row.slip_expires_at,
    clinicNotified: Boolean(row.clinic_notified),
    clinicNotifyChannels: row.clinic_notify_channels
      ? row.clinic_notify_channels.split(',').filter(Boolean)
      : [],
    patientNotified: Boolean(row.patient_notified),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

let dbInstance: DatabaseSync | null = null;

function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const dbPath = getDbFilePath();
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS appointments (
      id TEXT PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'completed', 'cancelled')),
      patient_name TEXT NOT NULL,
      patient_age TEXT,
      patient_gender TEXT,
      patient_phone TEXT NOT NULL,
      patient_city TEXT,
      patient_state TEXT,
      visit_reason TEXT NOT NULL,
      visit_date TEXT NOT NULL,
      time_slot TEXT NOT NULL,
      slot_start_minutes INTEGER NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      slip_code TEXT UNIQUE NOT NULL,
      slip_expires_at INTEGER NOT NULL,
      clinic_notified INTEGER NOT NULL DEFAULT 0,
      clinic_notify_channels TEXT NOT NULL DEFAULT '',
      patient_notified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_active_slot
      ON appointments (visit_date, slot_start_minutes)
      WHERE status = 'confirmed';

    CREATE INDEX IF NOT EXISTS idx_appointments_visit_date
      ON appointments (visit_date, slot_start_minutes);

    CREATE INDEX IF NOT EXISTS idx_appointments_phone_status_date
      ON appointments (patient_phone, status, visit_date);

    CREATE TABLE IF NOT EXISTS ip_daily_bookings (
      ip_hash TEXT NOT NULL,
      booking_date TEXT NOT NULL,
      count INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (ip_hash, booking_date)
    );

    CREATE TABLE IF NOT EXISTS desk_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  dbInstance = db;
  return db;
}

export function initBookingsDb(): { dbPath: string; retentionDays: number; purgedCount: number } {
  getDb();
  const purgedCount = purgeExpiredRecords();
  return {
    dbPath: getDbFilePath(),
    retentionDays: getRetentionDays(),
    purgedCount,
  };
}

export function purgeExpiredRecords(): number {
  const db = getDb();
  const retentionDays = getRetentionDays();
  const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  const cutoffIso = `${cutoffDate.getUTCFullYear()}-${String(cutoffDate.getUTCMonth() + 1).padStart(
    2,
    '0',
  )}-${String(cutoffDate.getUTCDate()).padStart(2, '0')}`;

  const ipCutoffDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const ipCutoffIso = `${ipCutoffDate.getUTCFullYear()}-${String(
    ipCutoffDate.getUTCMonth() + 1,
  ).padStart(2, '0')}-${String(ipCutoffDate.getUTCDate()).padStart(2, '0')}`;

  const deletedAppointments = db
    .prepare('DELETE FROM appointments WHERE visit_date < ?')
    .run(cutoffIso);
  db.prepare('DELETE FROM ip_daily_bookings WHERE booking_date < ?').run(ipCutoffIso);
  return Number(deletedAppointments.changes || 0);
}

export function getBookedSlotMinutesForDate(visitDate: string): number[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT slot_start_minutes
       FROM appointments
       WHERE visit_date = ? AND status = 'confirmed'
       ORDER BY slot_start_minutes ASC`,
    )
    .all(visitDate) as { slot_start_minutes: number }[];
  return rows.map((row) => row.slot_start_minutes);
}

export function countActiveFutureBookingsForPhone(
  patientPhone: string,
  todayIst: string,
  minutesNowIst: number,
): number {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT COUNT(*) AS total
       FROM appointments
       WHERE patient_phone = ?
         AND status = 'confirmed'
         AND (visit_date > ? OR (visit_date = ? AND slot_start_minutes > ?))`,
    )
    .get(patientPhone, todayIst, todayIst, minutesNowIst) as { total: number } | undefined;
  return Number(row?.total || 0);
}

function hashClientIp(ip: string): string {
  return crypto.createHash('sha256').update(`kdc-ip:${ip}`).digest('hex');
}

export function getDailyIpBookingCount(ip: string, istDate: string): number {
  const db = getDb();
  const ipHash = hashClientIp(ip);
  const row = db
    .prepare('SELECT count FROM ip_daily_bookings WHERE ip_hash = ? AND booking_date = ?')
    .get(ipHash, istDate) as { count: number } | undefined;
  return Number(row?.count || 0);
}

export function incrementDailyIpBookingCount(ip: string, istDate: string): number {
  const db = getDb();
  const ipHash = hashClientIp(ip);
  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT INTO ip_daily_bookings (ip_hash, booking_date, count, updated_at)
     VALUES (?, ?, 1, ?)
     ON CONFLICT(ip_hash, booking_date)
     DO UPDATE SET count = count + 1, updated_at = excluded.updated_at`,
  ).run(ipHash, istDate, nowIso);
  return getDailyIpBookingCount(ip, istDate);
}

function generateSlipCode(): string {
  return crypto.randomBytes(16).toString('base64url');
}

export function createAppointmentRecord(input: CreateAppointmentRecordInput): StoredAppointment {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const slipCode = generateSlipCode();
  const slipExpiresAt = Date.now() + input.slipTtlMs;

  const stmt = db.prepare(`
    INSERT INTO appointments (
      id, status, patient_name, patient_age, patient_gender, patient_phone,
      patient_city, patient_state, visit_reason, visit_date, time_slot,
      slot_start_minutes, notes, slip_code, slip_expires_at,
      clinic_notified, clinic_notify_channels, patient_notified,
      created_at, updated_at
    ) VALUES (
      ?, 'confirmed', ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      0, '', 0,
      ?, ?
    )
  `);

  try {
    stmt.run(
      input.id,
      input.patientName,
      input.patientAge ?? null,
      input.patientGender ?? null,
      input.patientPhone,
      input.patientCity ?? null,
      input.patientState ?? null,
      input.visitReason,
      input.visitDate,
      input.timeSlot,
      input.slotStartMinutes,
      input.notes,
      slipCode,
      slipExpiresAt,
      nowIso,
      nowIso,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (
      message.includes('UNIQUE constraint failed') &&
      message.includes('appointments.visit_date')
    ) {
      throw new SlotConflictError();
    }
    throw err;
  }

  const created = db
    .prepare('SELECT * FROM appointments WHERE id = ?')
    .get(input.id) as unknown as RawAppointmentRow;
  return mapRow(created);
}

export function updateAppointmentDeliveryMetadata(
  id: string,
  meta: { clinicNotified: boolean; clinicNotifyChannels: string[]; patientNotified: boolean },
): void {
  const db = getDb();
  db.prepare(
    `UPDATE appointments
     SET clinic_notified = ?, clinic_notify_channels = ?, patient_notified = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    meta.clinicNotified ? 1 : 0,
    meta.clinicNotifyChannels.join(','),
    meta.patientNotified ? 1 : 0,
    new Date().toISOString(),
    id,
  );
}

export function getAppointmentBySlipCode(code: string): StoredAppointment | null {
  if (!/^[A-Za-z0-9_-]{12,40}$/.test(code)) return null;
  const db = getDb();
  const now = Date.now();
  const appointmentRow = db
    .prepare('SELECT * FROM appointments WHERE slip_code = ? AND slip_expires_at > ?')
    .get(code, now) as RawAppointmentRow | undefined;
  return appointmentRow ? mapRow(appointmentRow) : null;
}

export function cancelAppointmentBySlipCode(code: string): StoredAppointment | null {
  const existing = getAppointmentBySlipCode(code);
  if (!existing) return null;
  if (existing.status === 'cancelled' || existing.status === 'completed') {
    return existing;
  }

  const db = getDb();
  db.prepare('UPDATE appointments SET status = ?, updated_at = ? WHERE id = ?').run(
    'cancelled',
    new Date().toISOString(),
    existing.id,
  );

  const updated = db
    .prepare('SELECT * FROM appointments WHERE id = ?')
    .get(existing.id) as unknown as RawAppointmentRow;
  return mapRow(updated);
}

export function resolveSlipCodeFromDb(code: string): AppointmentSlipPayload | null {
  const mapped = getAppointmentBySlipCode(code);
  if (!mapped) return null;
  return {
    id: mapped.id,
    patientName: mapped.patientName,
    patientAge: mapped.patientAge,
    patientGender: mapped.patientGender,
    patientPhone: mapped.patientPhone,
    patientCity: mapped.patientCity,
    patientState: mapped.patientState,
    visitReason: mapped.visitReason,
    visitDate: mapped.visitDate,
    timeSlot: mapped.timeSlot,
    notes: mapped.notes,
  };
}

export function listAppointmentsForDesk(options: {
  scope: 'day' | 'upcoming' | 'all';
  date: string;
}): StoredAppointment[] {
  const db = getDb();
  let rows: RawAppointmentRow[];

  if (options.scope === 'day') {
    rows = db
      .prepare(
        `SELECT * FROM appointments
         WHERE visit_date = ?
         ORDER BY slot_start_minutes ASC, created_at ASC`,
      )
      .all(options.date) as unknown as RawAppointmentRow[];
  } else if (options.scope === 'upcoming') {
    rows = db
      .prepare(
        `SELECT * FROM appointments
         WHERE visit_date >= ?
         ORDER BY visit_date ASC, slot_start_minutes ASC, created_at ASC
         LIMIT 500`,
      )
      .all(options.date) as unknown as RawAppointmentRow[];
  } else {
    rows = db
      .prepare(
        `SELECT * FROM appointments
         ORDER BY visit_date DESC, slot_start_minutes ASC, created_at DESC
         LIMIT 500`,
      )
      .all() as unknown as RawAppointmentRow[];
  }

  return rows.map(mapRow);
}

export function updateAppointmentStatus(
  id: string,
  nextStatus: AppointmentStatus,
): StoredAppointment | null {
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM appointments WHERE id = ?')
    .get(id) as RawAppointmentRow | undefined;
  if (!existing) return null;

  try {
    db.prepare('UPDATE appointments SET status = ?, updated_at = ? WHERE id = ?').run(
      nextStatus,
      new Date().toISOString(),
      id,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (
      message.includes('UNIQUE constraint failed') &&
      message.includes('appointments.visit_date')
    ) {
      throw new SlotConflictError(
        'Cannot re-confirm this appointment because another patient has booked the same 30-minute slot.',
      );
    }
    throw err;
  }

  const updated = db
    .prepare('SELECT * FROM appointments WHERE id = ?')
    .get(id) as unknown as RawAppointmentRow;
  return mapRow(updated);
}

export function deleteAppointmentRecord(id: string): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM appointments WHERE id = ?').run(id);
  return Number(result.changes || 0) > 0;
}

export function getStoredDeskPasscodeHash(): string | null {
  const db = getDb();
  const row = db
    .prepare('SELECT value FROM desk_config WHERE key = ?')
    .get('desk_passcode_hash') as { value: string } | undefined;
  return row?.value ?? null;
}

export function claimDeskPasscodeHash(passcode: string): boolean {
  const db = getDb();
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  const encoded = `scrypt:${salt}:${derived}`;
  const result = db
    .prepare(
      'INSERT OR IGNORE INTO desk_config (key, value, updated_at) VALUES (?, ?, ?)',
    )
    .run('desk_passcode_hash', encoded, new Date().toISOString());
  return Number(result.changes || 0) === 1;
}

export function verifyScryptPasscodeHash(passcode: string, encoded: string): boolean {
  const parts = encoded.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, storedHex] = parts;
  if (!salt || !storedHex) return false;
  const derived = crypto.scryptSync(passcode, salt, 64);
  const stored = Buffer.from(storedHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}
