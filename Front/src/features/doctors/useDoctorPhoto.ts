import { useEffect, useState } from 'react';
import { fetchWithAuth, type AuthSession } from '../auth/authSession';

interface LoadedPhoto {
  key: string;
  url: string;
}

/**
 * Loads a doctor's custom profile picture via the authenticated endpoint when
 * a session is present and `hasCustomPicture` is true, falling back to any
 * direct `photoUrl` (e.g. from test mocks) or null.
 */
export function useDoctorPhoto(
  nationalId: string | undefined,
  hasCustomPicture: boolean | undefined,
  photoUrl: string | null | undefined,
  session: AuthSession | null | undefined,
): string | null {
  const [loaded, setLoaded] = useState<LoadedPhoto | null>(null);
  const requestKey =
    !photoUrl && nationalId && hasCustomPicture && session
      ? `${nationalId}:${session.nationalId}`
      : null;

  useEffect(() => {
    if (!requestKey || !nationalId || !session) return;

    const controller = new AbortController();
    let objectUrl: string | null = null;

    void (async () => {
      try {
        const res = await fetchWithAuth(
          `/api/v1/profile-picture/${encodeURIComponent(nationalId)}`,
          { headers: { Accept: 'image/*' }, signal: controller.signal },
          session.accessToken,
        );
        if (!res.ok || controller.signal.aborted) return;
        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);
        if (controller.signal.aborted) {
          URL.revokeObjectURL(objectUrl);
          return;
        }
        setLoaded({ key: requestKey, url: objectUrl });
      } catch {
        // Fallback to default doctor SVG
      }
    })();

    return () => {
      controller.abort();
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [requestKey, nationalId, session]);

  if (photoUrl) return photoUrl;
  if (requestKey && loaded?.key === requestKey) return loaded.url;
  return null;
}
