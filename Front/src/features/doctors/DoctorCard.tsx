import { ProgressiveAvatar } from '../../components/ProgressiveAvatar';
import type { AuthSession } from '../auth/authSession';
import type { PublicDoctor } from './doctorsApi';
import { useDoctorPhoto } from './useDoctorPhoto';

export interface DoctorCardProps {
  doctor: PublicDoctor;
  priority?: boolean;
  session?: AuthSession | null;
  onSelect?: (doctor: PublicDoctor) => void;
}

export function DoctorCard({
  doctor,
  priority = false,
  session = null,
  onSelect,
}: DoctorCardProps) {
  const avatarSrc = useDoctorPhoto(
    doctor.nationalId,
    doctor.hasCustomPicture,
    doctor.photoUrl,
    session,
  );

  return (
    <article
      className="group flex min-h-59 flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-card-hover)]"
      data-testid={`doctor-card-${doctor.nationalId}`}
    >
      <button
        type="button"
        onClick={() => onSelect?.(doctor)}
        className="flex h-full w-full flex-col justify-between text-left focus-visible:outline-none"
      >
        <div className="flex items-start gap-4">
          <ProgressiveAvatar
            key={avatarSrc ?? 'default'}
            src={avatarSrc}
            fallbackSrc="/default-doctor.svg"
            alt={doctor.fullName}
            size={72}
            priority={priority}
            testId={`doctor-avatar-${doctor.nationalId}`}
          />
          <div className="min-w-0 flex-1">
            <span className="inline-block rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-primary)]">
              {doctor.specialization}
            </span>
            <h3 className="mt-1.5 truncate text-base font-semibold text-[var(--ink-primary)] group-hover:text-[var(--brand-primary)]">
              {doctor.fullName}
            </h3>
            {doctor.deptName && (
              <p className="mt-0.5 truncate text-xs text-[var(--ink-muted)]">
                {doctor.deptName}
              </p>
            )}
          </div>
        </div>

        <div className="mt-5 flex w-full items-center justify-between border-t border-[var(--border-subtle)] pt-3.5 text-xs">
          <span className="tabular-nums font-medium text-[var(--ink-muted)]">
            {doctor.consultationFee} EGP / visit
          </span>
          <span className="font-semibold text-[var(--brand-primary)] transition-transform group-hover:translate-x-0.5">
            View profile →
          </span>
        </div>
      </button>
    </article>
  );
}
