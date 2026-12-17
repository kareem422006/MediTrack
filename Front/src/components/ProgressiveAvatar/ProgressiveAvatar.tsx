import { useId, useState } from 'react';
import './ProgressiveAvatar.css';

const loadedAvatarCache = new Set<string>();

export interface ProgressiveAvatarProps {
  src?: string | null;
  fallbackSrc?: string;
  alt: string;
  size?: number;
  priority?: boolean;
  className?: string;
  testId?: string;
  initials?: string;
}

type AvatarPhase = 'placeholder' | 'loaded' | 'fallback';

/**
 * Progressive avatar that renders an inline silhouette or default SVG immediately,
 * decodes custom photos offscreen, and morphs smoothly without layout shift.
 */
export function ProgressiveAvatar({
  src,
  fallbackSrc,
  alt,
  size = 72,
  priority = false,
  className = '',
  testId,
  initials,
}: ProgressiveAvatarProps) {
  const clipId = useId();
  const normalizedSrc = src?.trim() ? src.trim() : null;

  const [wasCachedAtMount] = useState<boolean>(() =>
    normalizedSrc ? loadedAvatarCache.has(normalizedSrc) : false,
  );
  const [phase, setPhase] = useState<AvatarPhase>(() => {
    if (!normalizedSrc) return 'fallback';
    return wasCachedAtMount ? 'loaded' : 'placeholder';
  });

  const handleLoad = async (img: HTMLImageElement) => {
    try {
      if (typeof img.decode === 'function') {
        await img.decode();
      }
    } catch {
      // Proceed if naturalWidth > 0
    }
    if (img.naturalWidth > 0 && normalizedSrc) {
      loadedAvatarCache.add(normalizedSrc);
      setPhase('loaded');
    } else {
      setPhase('fallback');
    }
  };

  const handleError = () => {
    setPhase('fallback');
  };

  return (
    <div
      role="img"
      aria-label={alt}
      data-testid={testId}
      data-phase={phase}
      data-instant={wasCachedAtMount ? 'true' : 'false'}
      className={`progressive-avatar ${className}`.trim()}
      style={{ width: size, height: size }}
    >
      {fallbackSrc ? (
        <img
          src={fallbackSrc}
          alt=""
          aria-hidden="true"
          className="progressive-avatar__svg object-cover"
        />
      ) : (
        <svg
          className="progressive-avatar__svg"
          viewBox="0 0 80 80"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={clipId}>
              <circle cx="40" cy="40" r="40" />
            </clipPath>
          </defs>
          <g clipPath={`url(#${clipId})`}>
            <rect width="80" height="80" fill="var(--surface-skeleton)" />
            {!initials && (
              <>
                <circle cx="40" cy="30" r="14" fill="var(--ink-muted)" opacity="0.45" />
                <path
                  d="M16 74c0-13.255 10.745-22 24-22s24 8.745 24 22"
                  fill="var(--ink-muted)"
                  opacity="0.45"
                />
              </>
            )}
          </g>
        </svg>
      )}

      {!fallbackSrc && initials && phase !== 'loaded' && (
        <span className="progressive-avatar__initials" aria-hidden="true">
          {initials}
        </span>
      )}

      {normalizedSrc && phase !== 'fallback' && (
        <img
          className="progressive-avatar__img"
          src={normalizedSrc}
          alt=""
          aria-hidden="true"
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          onLoad={(e) => {
            void handleLoad(e.currentTarget);
          }}
          onError={handleError}
        />
      )}
    </div>
  );
}
