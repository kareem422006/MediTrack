import { SkeletonBlock, SkeletonCircle } from '../../components/Skeleton';

export function DoctorCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      data-testid="doctor-card-skeleton"
      className="flex min-h-59 flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
    >
      <div className="flex items-start gap-4">
        <SkeletonCircle width={72} height={72} />
        <div className="flex-1 space-y-2 pt-1">
          <SkeletonBlock height={18} width="75%" />
          <SkeletonBlock height={14} width="55%" />
          <SkeletonBlock height={13} width="45%" />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
        <SkeletonBlock height={14} width={84} />
        <SkeletonBlock height={40} width={108} />
      </div>
    </div>
  );
}
