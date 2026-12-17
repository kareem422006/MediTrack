import type { CSSProperties } from 'react';

interface SkeletonProps {
  className?: string;
  style?: CSSProperties;
  width?: number | string;
  height?: number | string;
  testId?: string;
}

export function SkeletonBlock({
  className = '',
  style,
  width,
  height,
  testId,
}: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      data-testid={testId}
      className={`skeleton-block ${className}`.trim()}
      style={{ width, height, ...style }}
    />
  );
}

export function SkeletonCircle({
  className = '',
  style,
  width,
  height,
  testId,
}: SkeletonProps) {
  const size = width ?? height ?? 48;
  return (
    <div
      aria-hidden="true"
      data-testid={testId}
      className={`skeleton-circle ${className}`.trim()}
      style={{ width: size, height: height ?? size, ...style }}
    />
  );
}
