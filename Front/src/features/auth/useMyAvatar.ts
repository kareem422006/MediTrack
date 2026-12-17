import { useCallback, useEffect, useRef, useState } from 'react';
import { extractApiError, fetchWithAuth, type AuthSession } from './authSession';

interface AvatarRecord {
  ownerId: string;
  url: string;
}

export function useMyAvatar(session: AuthSession | null) {
  const [avatarRecord, setAvatarRecord] = useState<AvatarRecord | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const activeUrlRef = useRef<string | null>(null);

  const replaceAvatarUrl = useCallback((next: AvatarRecord | null) => {
    const prevUrl = activeUrlRef.current;
    if (prevUrl && prevUrl !== next?.url) {
      URL.revokeObjectURL(prevUrl);
    }
    activeUrlRef.current = next?.url ?? null;
    setAvatarRecord(next);
  }, []);

  useEffect(() => {
    return () => {
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
        activeUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!session) return;

    const controller = new AbortController();
    const ownerId = session.nationalId;

    void (async () => {
      try {
        const infoRes = await fetchWithAuth(
          '/api/v1/profile-picture/me/info',
          { signal: controller.signal },
          session.accessToken,
        );
        if (!infoRes.ok) return;
        const info = (await infoRes.json()) as { hasCustomPicture?: boolean };
        if (!info.hasCustomPicture) {
          if (!controller.signal.aborted) {
            replaceAvatarUrl(null);
          }
          return;
        }

        const picRes = await fetchWithAuth(
          '/api/v1/profile-picture/me',
          { headers: { Accept: 'image/*' }, signal: controller.signal },
          session.accessToken,
        );
        if (!picRes.ok) return;
        const blob = await picRes.blob();
        const objectUrl = URL.createObjectURL(blob);
        if (controller.signal.aborted) {
          URL.revokeObjectURL(objectUrl);
          return;
        }
        replaceAvatarUrl({ ownerId, url: objectUrl });
      } catch {
        // Fallback to default SVG
      }
    })();

    return () => {
      controller.abort();
    };
  }, [session, replaceAvatarUrl]);

  const uploadAvatar = useCallback(
    async (file: File, overrideSession?: AuthSession) => {
      const targetSession = overrideSession ?? session;
      if (!targetSession || uploading) return;
      setUploading(true);
      setUploadError(null);

      try {
        const formData = new FormData();
        formData.append('file', file);

        const res = await fetchWithAuth(
          '/api/v1/profile-picture/me',
          { method: 'PUT', body: formData },
          targetSession.accessToken,
        );

        if (!res.ok) {
          setUploadError(await extractApiError(res, 'Unable to upload profile picture.'));
          return;
        }

        const picRes = await fetchWithAuth(
          '/api/v1/profile-picture/me',
          { headers: { Accept: 'image/*' } },
          targetSession.accessToken,
        );
        if (picRes.ok) {
          const blob = await picRes.blob();
          const nextUrl = URL.createObjectURL(blob);
          replaceAvatarUrl({ ownerId: targetSession.nationalId, url: nextUrl });
        }
      } catch {
        setUploadError('Upload failed. Please try a JPEG or PNG under 1 MB.');
      } finally {
        setUploading(false);
      }
    },
    [session, uploading, replaceAvatarUrl],
  );

  const deleteAvatar = useCallback(async () => {
    if (!session || uploading) return;
    setUploading(true);
    setUploadError(null);

    try {
      const res = await fetchWithAuth(
        '/api/v1/profile-picture/me',
        { method: 'DELETE' },
        session.accessToken,
      );
      if (res.ok) {
        replaceAvatarUrl(null);
      } else {
        setUploadError(await extractApiError(res, 'Unable to remove profile picture.'));
      }
    } catch {
      setUploadError('Connection interrupted while removing picture.');
    } finally {
      setUploading(false);
    }
  }, [session, uploading, replaceAvatarUrl]);

  const avatarUrl =
    session && avatarRecord?.ownerId === session.nationalId ? avatarRecord.url : null;

  return { avatarUrl, uploading, uploadError, uploadAvatar, deleteAvatar };
}
