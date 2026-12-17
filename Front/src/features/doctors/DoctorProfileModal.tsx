import { useEffect, useState, type FormEvent } from 'react';
import { ProgressiveAvatar } from '../../components/ProgressiveAvatar';
import { setAuthSession, type AuthSession } from '../auth/authSession';
import type { PublicDoctor } from './doctorsApi';

export interface DoctorProfileModalProps {
  doctor: PublicDoctor | null;
  session?: AuthSession | null;
  onClose: () => void;
  onRequireLogin: () => void;
  onBookedSuccess?: () => void;
}

const CLINIC_TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
  '13:00',
  '13:30',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
] as const;

interface ExistingPatientAppointment {
  appointmentId?: number;
  doctorNationalId?: string;
  doctorName?: string;
  appointmentDate?: string;
  appointmentTime?: string;
  status?: string;
  reason?: string;
}

function getDefaultTomorrowDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}

export function DoctorProfileModal({
  doctor,
  session,
  onClose,
  onRequireLogin,
  onBookedSuccess,
}: DoctorProfileModalProps) {
  const isPatientSession = Boolean(session && session.loginAs === 'Patient');

  const [showBookingForm, setShowBookingForm] = useState(false);
  const [date, setDate] = useState<string>(getDefaultTomorrowDate);
  const [selectedSlot, setSelectedSlot] = useState<string>('09:00');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [booked, setBooked] = useState(false);
  const [takenSlots, setTakenSlots] = useState<Set<string>>(new Set());
  const [existingDoctorAppt, setExistingDoctorAppt] =
    useState<ExistingPatientAppointment | null>(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    setShowBookingForm(false);
    setErrorMsg(null);
    setBooked(false);
    setReason('');
    setDate(getDefaultTomorrowDate());
    setSelectedSlot('09:00');
    setExistingDoctorAppt(null);
  }, [doctor]);

  useEffect(() => {
    if (!doctor || !isPatientSession || !session) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch('/api/v1/patient/appointments?scope=upcoming', {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${session.accessToken}`,
          },
          signal: controller.signal,
        });
        if (!res.ok) return;
        const list = (await res.json()) as ExistingPatientAppointment[];
        const busy = new Set<string>();
        let matchedAppt: ExistingPatientAppointment | null = null;

        for (const appt of Array.isArray(list) ? list : []) {
          const statusLower = (appt.status ?? '').toLowerCase();
          const isInactive =
            statusLower === 'cancelled' ||
            statusLower === 'canceled' ||
            statusLower === 'completed' ||
            statusLower === 'no-show';

          if (!isInactive && appt.appointmentDate === date && appt.appointmentTime) {
            busy.add(appt.appointmentTime.slice(0, 5));
          }

          if (!isInactive && !matchedAppt) {
            const sameId =
              Boolean(appt.doctorNationalId) &&
              appt.doctorNationalId === doctor.nationalId;
            const sameName =
              Boolean(appt.doctorName) &&
              appt.doctorName?.toLowerCase() === doctor.fullName.toLowerCase();
            if (sameId || sameName) {
              matchedAppt = appt;
            }
          }
        }
        if (!controller.signal.aborted) {
          setExistingDoctorAppt(matchedAppt);
          setTakenSlots(busy);
          const firstOpen = CLINIC_TIME_SLOTS.find((s) => !busy.has(s));
          if (firstOpen && busy.has(selectedSlot)) {
            setSelectedSlot(firstOpen);
          }
        }
      } catch {
        // Ignore non-blocking slot precheck errors
      }
    })();
    return () => controller.abort();
  }, [doctor, isPatientSession, session, date, selectedSlot]);

  useEffect(() => {
    if (!doctor) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [doctor, onClose]);

  if (!doctor) return null;

  const todayStr = new Date().toISOString().split('T')[0];

  const handleBookClick = () => {
    if (!session) {
      onClose();
      onRequireLogin();
      return;
    }
    setShowBookingForm(true);
    setErrorMsg(null);
  };

  const handleBookingSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!session || submitting) return;

    if (!date || !selectedSlot || !reason.trim()) {
      setErrorMsg('Please choose a date, an available time slot, and a reason.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const sendBooking = (token: string) =>
        fetch('/api/v1/patient/appointments', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            doctorNationalId: doctor.nationalId,
            appointmentDate: date,
            appointmentTime: `${selectedSlot}:00`,
            reason: reason.trim(),
          }),
        });

      let res = await sendBooking(session.accessToken);

      if (res.status === 401) {
        const refreshRes = await fetch('/api/v1/auth/refresh', {
          method: 'POST',
          credentials: 'include',
        });
        if (refreshRes.ok) {
          const refreshed = (await refreshRes.json()) as {
            accessToken: string;
            accessExpiresAt: string;
          };
          setAuthSession(
            refreshed.accessToken,
            refreshed.accessExpiresAt,
            session.loginAs,
          );
          res = await sendBooking(refreshed.accessToken);
        } else {
          setErrorMsg('Your session expired. Please sign in again to book.');
          return;
        }
      }

      if (res.ok) {
        const created = (await res.json().catch(() => null)) as ExistingPatientAppointment | null;
        if (created) setExistingDoctorAppt(created);
        setBooked(true);
        setShowBookingForm(false);
        return;
      }

      if (res.status === 409) {
        setTakenSlots((prev) => new Set(prev).add(selectedSlot));
        setErrorMsg(
          'That time slot is no longer available. Please select another slot below.',
        );
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        detail?: string;
        title?: string;
        error?: string;
      };
      setErrorMsg(
        data.message ||
        data.detail ||
        data.error ||
        data.title ||
        'Unable to book this slot. Please try another date or time.',
      );
    } catch {
      setErrorMsg('Connection interrupted. Please check your network and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelExisting = async () => {
    if (!session || !existingDoctorAppt?.appointmentId || cancelling) return;
    setCancelling(true);
    setErrorMsg(null);

    try {
      const res = await fetch(
        `/api/v1/patient/appointments/${String(existingDoctorAppt.appointmentId)}/cancel`,
        {
          method: 'PATCH',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${session.accessToken}`,
          },
        },
      );
      if (res.ok) {
        setExistingDoctorAppt(null);
        setBooked(false);
      } else {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        setErrorMsg(data.message || 'Unable to cancel this appointment.');
      }
    } catch {
      setErrorMsg('Connection interrupted. Please try again.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="doctor-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <ProgressiveAvatar
              src={doctor.photoUrl ?? null}
              fallbackSrc="/default-doctor.svg"
              alt={doctor.fullName}
              size={80}
              priority
            />
            <div>
              <span className="inline-block rounded-full bg-[var(--surface-tint)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-primary)]">
                {doctor.specialization}
              </span>
              <h3
                id="doctor-modal-title"
                className="mt-1.5 text-xl font-bold text-[var(--ink-primary)]"
              >
                {doctor.fullName}
              </h3>
              {doctor.username && (
                <p className="text-xs font-medium text-[var(--ink-muted)]">
                  @{doctor.username.replace(/^@/, '')}
                </p>
              )}
              {doctor.deptName && (
                <p className="text-sm text-[var(--ink-muted)]">{doctor.deptName}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close doctor profile"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]"
          >
            ✕
          </button>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-[var(--surface-subtle)] p-4 text-sm">
          <div>
            <dt className="text-xs font-medium text-[var(--ink-muted)]">
              Consultation fee
            </dt>
            <dd className="tabular-nums mt-0.5 font-semibold text-[var(--ink-primary)]">
              {doctor.consultationFee} EGP
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-[var(--ink-muted)]">Location</dt>
            <dd className="mt-0.5 font-semibold text-[var(--ink-primary)]">
              {doctor.building != null && doctor.floor != null
                ? `Building ${doctor.building}, Floor ${doctor.floor}`
                : 'Main Campus'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-[var(--ink-muted)]">
              Available at
            </dt>
            <dd className="tabular-nums mt-0.5 font-semibold text-[var(--ink-primary)]">
              09:00 – 16:30
            </dd>
          </div>
          {doctor.departmentPhone && (
            <div>
              <dt className="text-xs font-medium text-[var(--ink-muted)]">
                Department desk
              </dt>
              <dd className="tabular-nums mt-0.5 font-semibold text-[var(--ink-primary)]">
                {doctor.departmentPhone}
              </dd>
            </div>
          )}
        </dl>

        {existingDoctorAppt && !booked && (
          <div className="mt-5 space-y-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-tint)]/55 p-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[var(--ink-primary)]">
                Your Scheduled Appointment
              </span>
              <span className="rounded-full bg-[var(--surface-card)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-primary)]">
                {existingDoctorAppt.status ?? 'Scheduled'}
              </span>
            </div>
            <p className="tabular-nums text-xs font-medium text-[var(--ink-primary)]">
              {existingDoctorAppt.appointmentDate} ·{' '}
              {existingDoctorAppt.appointmentTime?.slice(0, 5)}
            </p>
            {existingDoctorAppt.reason && (
              <p className="text-xs text-[var(--ink-muted)]">
                Reason: {existingDoctorAppt.reason}
              </p>
            )}
            {errorMsg && (
              <p role="alert" className="text-xs font-medium text-[var(--status-error)]">
                {errorMsg}
              </p>
            )}
            <div className="flex justify-end pt-1">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => void handleCancelExisting()}
                className="inline-flex min-h-9 items-center justify-center rounded-full border border-[var(--status-error)] bg-[var(--status-error-surface)] px-4 text-xs font-semibold text-[var(--status-error)] hover:opacity-90 disabled:opacity-50"
              >
                {cancelling ? 'Cancelling…' : 'Cancel Appointment'}
              </button>
            </div>
          </div>
        )}

        {booked && (
          <div
            role="status"
            className="mt-5 rounded-xl border border-[var(--status-success)] bg-[var(--surface-subtle)] p-4 text-sm font-medium text-[var(--status-success-ink)]"
          >
            Appointment confirmed with {doctor.fullName} on {date} at {selectedSlot}.
            {onBookedSuccess && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBookedSuccess();
                }}
                className="ml-2 font-semibold underline"
              >
                View in Dashboard
              </button>
            )}
          </div>
        )}

        {showBookingForm && !booked && (
          <form onSubmit={(e) => void handleBookingSubmit(e)} className="mt-5 space-y-4">
            {errorMsg && (
              <p
                role="alert"
                className="rounded-lg border border-[var(--status-error)] bg-[var(--status-error-surface)] px-3 py-2 text-xs font-medium text-[var(--status-error)]"
              >
                {errorMsg}
              </p>
            )}

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="booking-date"
                  className="mb-1.5 block text-xs font-medium text-[var(--ink-primary)]"
                >
                  Appointment date
                </label>
                <input
                  id="booking-date"
                  type="date"
                  min={todayStr}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="field-input"
                />
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-[var(--ink-primary)]">
                  Available times (Pick an available slot)
                </span>
                <div
                  role="listbox"
                  aria-label="Available appointment times"
                  className="max-h-44 overflow-y-auto divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-strong)] bg-[var(--surface-card)]"
                >
                  {CLINIC_TIME_SLOTS.map((slot) => {
                    const isTaken = takenSlots.has(slot);
                    const isSelected = selectedSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={isTaken}
                        onClick={() => setSelectedSlot(slot)}
                        className={`tabular-nums flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm transition-colors ${isTaken
                            ? 'cursor-not-allowed bg-[var(--surface-subtle)] text-[var(--ink-muted)] line-through opacity-50'
                            : isSelected
                              ? 'bg-[var(--surface-tint)] font-semibold text-[var(--brand-primary)]'
                              : 'text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
                          }`}
                      >
                        <span>{slot}</span>
                        <span className="text-xs">
                          {isTaken ? 'Unavailable' : isSelected ? 'Selected' : 'Available'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="booking-reason"
                className="mb-1.5 block text-xs font-medium text-[var(--ink-primary)]"
              >
                Reason for visit
              </label>
              <input
                id="booking-reason"
                type="text"
                maxLength={250}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Routine checkup or follow-up"
                required
                className="field-input"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowBookingForm(false)}
                className="inline-flex min-h-10 items-center justify-center rounded-full border border-[var(--border-strong)] px-4 text-sm font-semibold text-[var(--ink-primary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
              >
                {submitting ? 'Booking…' : 'Confirm appointment'}
              </button>
            </div>
          </form>
        )}

        {!showBookingForm && (
          <div className="mt-6 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--border-strong)] px-5 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
            >
              Close
            </button>
            {!booked && !existingDoctorAppt && (!session || isPatientSession) && (
              <button
                type="button"
                onClick={handleBookClick}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--brand-solid)] px-6 text-sm font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
              >
                {session ? 'Book appointment' : 'Sign in to book'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
