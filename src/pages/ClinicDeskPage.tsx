import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileDown,
  Lock,
  LogOut,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { CLINIC_INFO } from '../data/clinic';
import { formatIsoToDisplay, getLocalTodayIso } from '../utils/bookingSchedule';
import {
  deleteDeskAppointment,
  fetchDeskAppointments,
  getDeskAuthStatus,
  loginDesk,
  setupDeskPasscode,
  updateDeskAppointmentStatus,
  type DeskAppointmentItem,
  type DeskAppointmentStatus,
  type DeskAuthStatus,
} from '../utils/bookingsApi';
import { DoctorEmblem } from '../components/DoctorEmblem';

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function ClinicDeskPage() {
  const [authStatus, setAuthStatus] = useState<DeskAuthStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [scope, setScope] = useState<'day' | 'upcoming' | 'all'>('day');
  const [selectedDate, setSelectedDate] = useState(() => getLocalTodayIso());
  const [appointments, setAppointments] = useState<DeskAppointmentItem[]>([]);
  const [retentionDays, setRetentionDays] = useState(90);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadAuthStatus = useCallback(async () => {
    setStatusError(null);
    try {
      const next = await getDeskAuthStatus();
      setAuthStatus(next);
      setRetentionDays(next.retentionDays);
    } catch {
      setStatusError('Could not connect to the clinic server. Please reload and try again.');
    }
  }, []);

  useEffect(() => {
    void loadAuthStatus();
  }, [loadAuthStatus]);

  const loadAppointments = useCallback(
    async (activeToken: string, activeScope: 'day' | 'upcoming' | 'all', activeDate: string) => {
      setLoadingList(true);
      setListError(null);
      const result = await fetchDeskAppointments(activeToken, {
        scope: activeScope,
        date: activeDate,
      });
      setLoadingList(false);

      if (!result.ok) {
        if (result.status === 401) {
          setToken(null);
          setAuthError('Your Clinic Desk session expired. Please sign in again.');
          return;
        }
        setListError(result.error);
        return;
      }

      setAppointments(result.appointments);
      setRetentionDays(result.retentionDays);
    },
    [],
  );

  useEffect(() => {
    if (!token) return;
    void loadAppointments(token, scope, selectedDate);
  }, [token, scope, selectedDate, loadAppointments]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!authStatus || authSubmitting) return;
    setAuthError(null);

    const trimmed = passcode.trim();
    if (authStatus.mode === 'unclaimed') {
      if (trimmed.length < 8) {
        setAuthError('Passcode must be at least 8 characters long.');
        return;
      }
      if (trimmed !== confirmPasscode.trim()) {
        setAuthError('Passcodes do not match.');
        return;
      }
      setAuthSubmitting(true);
      const res = await setupDeskPasscode(trimmed);
      setAuthSubmitting(false);
      if (!res.ok) {
        setAuthError(res.error);
        return;
      }
      setPasscode('');
      setConfirmPasscode('');
      setToken(res.token);
      void loadAuthStatus();
      return;
    }

    if (!trimmed) {
      setAuthError('Enter the Clinic Desk passcode.');
      return;
    }

    setAuthSubmitting(true);
    const res = await loginDesk(trimmed);
    setAuthSubmitting(false);
    if (!res.ok) {
      setAuthError(res.error);
      return;
    }
    setPasscode('');
    setToken(res.token);
  };

  const handleStatusChange = async (id: string, nextStatus: DeskAppointmentStatus) => {
    if (!token || busyId) return;
    setBusyId(id);
    setListError(null);
    const res = await updateDeskAppointmentStatus(token, id, nextStatus);
    setBusyId(null);

    if (!res.ok) {
      if (res.status === 401) {
        setToken(null);
        setAuthError('Session expired. Please sign in again.');
        return;
      }
      setListError(res.error);
      return;
    }
    void loadAppointments(token, scope, selectedDate);
  };

  const handleDelete = async (id: string) => {
    if (!token || busyId) return;
    setBusyId(id);
    setListError(null);
    const res = await deleteDeskAppointment(token, id);
    setBusyId(null);
    setConfirmDeleteId(null);

    if (!res.ok) {
      if (res.status === 401) {
        setToken(null);
        setAuthError('Session expired. Please sign in again.');
        return;
      }
      setListError(res.error);
      return;
    }
    void loadAppointments(token, scope, selectedDate);
  };

  const handleExportCsv = () => {
    const header = [
      'Reference',
      'Status',
      'Visit Date',
      'Time Slot',
      'Patient Name',
      'Phone',
      'Age',
      'Gender',
      'City',
      'State',
      'Treatment',
      'Notes',
      'Booked At',
    ];
    const rows = appointments.map((a) =>
      [
        a.id.toUpperCase(),
        a.status,
        formatIsoToDisplay(a.visitDate),
        a.timeSlot,
        a.patientName,
        a.patientPhone,
        a.patientAge || '',
        a.patientGender || '',
        a.patientCity || '',
        a.patientState || '',
        a.visitReason,
        a.notes || '',
        a.createdAt,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
    const csv = [header.map(escapeCsvCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `krishna-dental-bookings-${scope}-${selectedDate}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const confirmedCount = appointments.filter((a) => a.status === 'confirmed').length;
  const completedCount = appointments.filter((a) => a.status === 'completed').length;
  const cancelledCount = appointments.filter((a) => a.status === 'cancelled').length;

  return (
    <>
      <section className="bg-primary-container text-on-primary-container py-gutter-lg md:py-gutter-xl">
        <div className="max-w-6xl mx-auto px-gutter-md md:px-page-margin flex flex-col gap-gutter-xs">
          <span className="inline-flex items-center gap-1.5 font-label text-label-md text-on-primary-container tracking-wider uppercase">
            <DoctorEmblem variant="dark" className="w-6 h-6 shrink-0" />
            <span>{CLINIC_INFO.clinicName} · Staff Portal</span>
          </span>
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-on-primary-container text-balance">
            Clinic Desk Bookings
          </h1>
          <p className="font-body text-body-md text-on-primary-container/90 max-w-2xl text-pretty">
            View daily appointments, free cancelled 30-minute slots, download patient slips, and
            manage patient data retention ({retentionDays}-day automatic expiry).
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto w-full px-gutter-md md:px-page-margin py-gutter-lg md:py-section">
        {!token ? (
          <div className="max-w-md mx-auto bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <div className="w-11 h-11 rounded-full bg-surface-variant text-primary flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col">
                <h2 className="font-title text-title-lg text-on-surface">
                  {authStatus?.mode === 'unclaimed'
                    ? 'Set Clinic Desk Passcode'
                    : 'Clinic Desk Sign In'}
                </h2>
                <span className="font-body text-body-sm text-on-surface-variant">
                  Protected access for clinic staff only
                </span>
              </div>
            </div>

            {statusError && (
              <div
                role="alert"
                className="bg-error-container border border-error rounded-lg p-gutter-sm flex items-start gap-gutter-sm text-on-error-container"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="font-body text-body-sm">{statusError}</span>
              </div>
            )}

            {authStatus && authStatus.mode === 'locked' ? (
              <div
                role="alert"
                className="bg-error-container border border-error rounded-lg p-gutter-md flex items-start gap-gutter-sm text-on-error-container"
              >
                <Lock className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="flex flex-col gap-1 font-body text-body-sm">
                  <strong className="font-medium">Clinic Desk is locked</strong>
                  <span>
                    Set <code className="font-mono text-xs">CLINIC_DESK_PASSCODE</code> in the
                    server environment variables and restart to enable staff sign-in.
                  </span>
                </div>
              </div>
            ) : (
              authStatus && (
                <form onSubmit={handleAuthSubmit} className="flex flex-col gap-gutter-md">
                  {authStatus.mode === 'unclaimed' && (
                    <p className="font-body text-body-sm text-on-surface-variant">
                      Create a staff passcode (at least 8 characters) to lock this Clinic Desk view.
                      For production deployments, set{' '}
                      <code className="font-mono text-xs">CLINIC_DESK_PASSCODE</code> in server
                      environment secrets.
                    </p>
                  )}

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-on-surface">
                      {authStatus.mode === 'unclaimed' ? 'New staff passcode' : 'Staff passcode'}
                    </span>
                    <div className="relative flex items-center">
                      <Lock
                        className="w-4 h-4 absolute left-3 text-on-surface-variant pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="password"
                        required
                        autoComplete={
                          authStatus.mode === 'unclaimed' ? 'new-password' : 'current-password'
                        }
                        value={passcode}
                        onChange={(e) => setPasscode(e.target.value)}
                        placeholder="Enter staff passcode"
                        className="w-full rounded border border-outline bg-surface-container-lowest pl-10 pr-gutter-md py-2.5 font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      />
                    </div>
                  </label>

                  {authStatus.mode === 'unclaimed' && (
                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-on-surface">
                        Confirm passcode
                      </span>
                      <input
                        type="password"
                        required
                        autoComplete="new-password"
                        value={confirmPasscode}
                        onChange={(e) => setConfirmPasscode(e.target.value)}
                        placeholder="Re-enter staff passcode"
                        className="w-full rounded border border-outline bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      />
                    </label>
                  )}

                  {authError && (
                    <div
                      role="alert"
                      className="bg-error-container border border-error rounded-lg p-gutter-sm flex items-start gap-gutter-sm text-on-error-container"
                    >
                      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                      <span className="font-body text-body-sm">{authError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="inline-flex items-center justify-center gap-gutter-xs min-h-11 px-gutter-lg py-2.5 rounded-full bg-primary text-on-primary hover:bg-primary-container font-label text-label-lg transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {authSubmitting
                        ? 'Verifying…'
                        : authStatus.mode === 'unclaimed'
                          ? 'Save Passcode & Open Desk'
                          : 'Unlock Clinic Desk'}
                    </span>
                  </button>
                </form>
              )
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-lg">
            {/* Controls Bar */}
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <div className="inline-flex rounded-full border border-outline-variant p-1 bg-surface-container-low">
                  {(['day', 'upcoming', 'all'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setScope(tab)}
                      className={`min-h-11 px-4 rounded-full font-label text-label-md transition-colors cursor-pointer ${
                        scope === tab
                          ? 'bg-primary text-on-primary'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {tab === 'day' ? 'Selected Day' : tab === 'upcoming' ? 'Upcoming' : 'All'}
                    </button>
                  ))}
                </div>

                {scope !== 'all' && (
                  <label className="inline-flex items-center gap-2 font-label text-label-md text-on-surface">
                    <span className="sr-only">Filter date</span>
                    <Calendar className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => {
                        if (e.target.value) setSelectedDate(e.target.value);
                      }}
                      className="min-h-11 rounded-lg border border-outline bg-surface-container-lowest px-3 font-mono text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </label>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => void loadAppointments(token, scope, selectedDate)}
                  disabled={loadingList}
                  className="inline-flex items-center justify-center gap-1.5 min-h-11 px-4 rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface hover:border-primary hover:text-primary font-label text-label-md transition-colors cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{loadingList ? 'Refreshing…' : 'Refresh'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={appointments.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 min-h-11 px-4 rounded-full border border-primary bg-surface-variant text-primary hover:bg-primary hover:text-on-primary font-label text-label-md transition-colors cursor-pointer disabled:opacity-50"
                >
                  <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => setToken(null)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-11 px-4 rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-error hover:text-error font-label text-label-md transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Lock Desk</span>
                </button>
              </div>
            </div>

            {/* Summary Strip */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter-sm md:gap-gutter-md">
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md flex flex-col gap-0.5">
                <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                  Confirmed
                </span>
                <span className="font-display text-headline-md text-primary tabular-nums">
                  {confirmedCount}
                </span>
              </div>
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md flex flex-col gap-0.5">
                <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                  Completed
                </span>
                <span className="font-display text-headline-md text-on-surface tabular-nums">
                  {completedCount}
                </span>
              </div>
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md flex flex-col gap-0.5">
                <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                  Cancelled
                </span>
                <span className="font-display text-headline-md text-on-surface-variant tabular-nums">
                  {cancelledCount}
                </span>
              </div>
              <div className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-md flex flex-col gap-0.5">
                <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                  Data Retention
                </span>
                <span className="font-title text-title-md text-on-surface tabular-nums">
                  {retentionDays} days
                </span>
              </div>
            </div>

            {listError && (
              <div
                role="alert"
                className="bg-error-container border border-error rounded-lg p-gutter-md flex items-start gap-gutter-sm text-on-error-container"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="font-body text-body-sm">{listError}</span>
              </div>
            )}

            {/* Appointments List */}
            {appointments.length === 0 ? (
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl text-center flex flex-col items-center gap-gutter-xs">
                <Calendar className="w-8 h-8 text-primary/70" aria-hidden="true" />
                <h2 className="font-title text-title-lg text-on-surface">
                  No appointments found
                </h2>
                <p className="font-body text-body-md text-on-surface-variant max-w-md">
                  {scope === 'day'
                    ? `There are no online bookings recorded for ${formatIsoToDisplay(selectedDate)}.`
                    : 'Online bookings will appear here immediately as patients submit slots.'}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-md">
                {appointments.map((item) => {
                  const isBusy = busyId === item.id;
                  const statusClasses =
                    item.status === 'confirmed'
                      ? 'bg-surface-variant text-primary border-primary/30'
                      : item.status === 'completed'
                        ? 'bg-surface-container-high text-on-surface border-outline-variant'
                        : 'bg-error-container/60 text-on-error-container border-error/30';

                  return (
                    <article
                      key={item.id}
                      className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-gutter-sm">
                        <div className="flex flex-col gap-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 font-mono text-mono-md text-primary tabular-nums font-semibold">
                              <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>
                                {formatIsoToDisplay(item.visitDate)} · {item.timeSlot}
                              </span>
                            </span>
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full border font-label text-label-sm uppercase ${statusClasses}`}
                            >
                              {item.status}
                            </span>
                            <span className="font-mono text-xs text-on-surface-variant uppercase">
                              {item.id}
                            </span>
                          </div>

                          <h3 className="font-title text-title-lg text-on-surface">
                            {item.patientName}
                            {(item.patientAge || item.patientGender) && (
                              <span className="font-body text-body-md text-on-surface-variant font-normal">
                                {' '}
                                ({[
                                  item.patientAge ? `${item.patientAge} yrs` : '',
                                  item.patientGender || '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')})
                              </span>
                            )}
                          </h3>

                          <p className="font-body text-body-md text-on-surface">
                            <strong>Treatment:</strong> {item.visitReason}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <a
                            href={`tel:+91${item.patientPhone}`}
                            className="inline-flex items-center gap-1.5 min-h-11 px-3.5 rounded-full border border-outline-variant bg-surface-container-low text-on-surface hover:border-primary hover:text-primary font-mono text-body-sm tabular-nums transition-colors"
                          >
                            <Phone className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                            <span>{item.patientPhone}</span>
                          </a>
                          <a
                            href={item.pdfDownloadUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 min-h-11 px-3.5 rounded-full border border-primary bg-surface-variant text-primary hover:bg-primary hover:text-on-primary font-label text-label-md transition-colors"
                          >
                            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>PDF Slip</span>
                          </a>
                        </div>
                      </div>

                      {(item.patientCity || item.patientState || item.notes) && (
                        <div className="flex flex-col gap-1 text-on-surface-variant font-body text-body-sm border-t border-outline-variant/60 pt-gutter-sm">
                          {(item.patientCity || item.patientState) && (
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                              <span>
                                {[item.patientCity, item.patientState].filter(Boolean).join(', ')}
                              </span>
                            </span>
                          )}
                          {item.notes && (
                            <span>
                              <strong className="text-on-surface">Notes:</strong> {item.notes}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-t border-outline-variant/60 pt-gutter-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          {item.status !== 'completed' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleStatusChange(item.id, 'completed')}
                              className="inline-flex items-center gap-1.5 min-h-11 px-3.5 rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface hover:border-primary hover:text-primary font-label text-label-md transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>Mark Completed</span>
                            </button>
                          )}
                          {item.status === 'confirmed' ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleStatusChange(item.id, 'cancelled')}
                              className="inline-flex items-center gap-1.5 min-h-11 px-3.5 rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-error hover:text-error font-label text-label-md transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>Cancel &amp; Free Slot</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleStatusChange(item.id, 'confirmed')}
                              className="inline-flex items-center gap-1.5 min-h-11 px-3.5 rounded-full border border-outline-variant bg-surface-container-lowest text-primary hover:border-primary font-label text-label-md transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>Re-confirm Slot</span>
                            </button>
                          )}
                        </div>

                        {confirmDeleteId === item.id ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDelete(item.id)}
                              className="inline-flex items-center gap-1.5 min-h-11 px-3.5 rounded-full bg-error text-on-error font-label text-label-md cursor-pointer disabled:opacity-50"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-11 px-3 rounded-full border border-outline-variant font-label text-label-md text-on-surface-variant cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(item.id)}
                            aria-label={`Delete appointment record for ${item.patientName}`}
                            className="inline-flex items-center gap-1.5 min-h-11 px-3 rounded-full text-on-surface-variant hover:text-error hover:bg-error-container/40 font-label text-label-md transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
