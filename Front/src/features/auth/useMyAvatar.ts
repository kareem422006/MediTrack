import { useCallback, useEffect, useState } from 'react';
import type { AuthSession } from './authSession';

export function useMyAvatar(session: AuthSession | null) {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) {
      setAvatarUrl(null);
      return;
    }

    const controller = new AbortController();
    let objectUrl: string | null = null;

    void (async () => {
      try {
        const infoRes = await fetch('/api/v1/profile-picture/me/info', {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${session.accessToken}`,
          },
          signal: controller.signal,
        });
        if (!infoRes.ok) return;
        const info = (await infoRes.json()) as { hasCustomPicture?: boolean };
        if (!info.hasCustomPicture) return;

        const picRes = await fetch('/api/v1/profile-picture/me', {
          headers: { Authorization: `Bearer ${session.accessToken}` },
          signal: controller.signal,
        });
        if (!picRes.ok) return;
        const blob = await picRes.blob();
        objectUrl = URL.createObjectURL(blob);
        if (!controller.signal.aborted) {
          setAvatarUrl(objectUrl);
        }
      } catch {
        // Fallback to default SVG
      }
    })();

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [session]);

  const uploadAvatar = useCallback(
    async (file: File, overrideSession?: AuthSession) => {
      const targetSession = overrideSession ?? session;
      if (!targetSession || uploading) return;
      setUploading(true);
      setUploadError(null);

      try {
        const formData = new FormData();
        formData.append('file', file);

        const res = await fetch('/api/v1/profile-picture/me', {
          method: 'PUT',
          headers: { Authorization: `Bearer ${targetSession.accessToken}` },
          body: formData,
        });

        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { message?: string };
          setUploadError(err.message || 'Unable to upload profile picture.');
          return;
        }

        const picRes = await fetch('/api/v1/profile-picture/me', {
          headers: { Authorization: `Bearer ${targetSession.accessToken}` },
        });
        if (picRes.ok) {
          const blob = await picRes.blob();
          setAvatarUrl(URL.createObjectURL(blob));
        }
      } catch {
        setUploadError('Upload failed. Please try a JPEG or PNG under 1 MB.');
      } finally {
        setUploading(false);
      }
    },
    [session, uploading],
  );

  const deleteAvatar = useCallback(async () => {
    if (!session || uploading) return;
    setUploading(true);
    setUploadError(null);

    try {
      const res = await fetch('/api/v1/profile-picture/me', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      if (res.ok) {
        setAvatarUrl(null);
      } else {
        setUploadError('Unable to remove profile picture.');
      }
    } catch {
      setUploadError('Connection interrupted while removing picture.');
    } finally {
      setUploading(false);
    }
  }, [session, uploading]);

  return { avatarUrl, uploading, uploadError, uploadAvatar, deleteAvatar };
}
