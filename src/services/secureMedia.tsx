import { useEffect, useState, type CSSProperties } from 'react';
import { API_BASE, api, mediaUrl } from './api';
import { s3UploadApi } from './platformApi';

function isPrivateUpload(url: string) {
  return url.startsWith('/uploads/') || url.includes('/uploads/');
}

function authHeaders(): HeadersInit {
  const token = localStorage.getItem('sseuropa_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// A short-lived S3 link streams directly (videos start at once and can seek).
// Only if that fails is the file fetched through the API as a whole.
async function resolveS3Preview(objectKey: string): Promise<string> {
  try {
    const presigned = await s3UploadApi.getAccessUrl(objectKey);
    if (presigned.accessUrl) return presigned.accessUrl;
  } catch {
    // fall back below
  }

  const viaApi = await fetch(
    `${API_BASE}/api/media/object?objectKey=${encodeURIComponent(objectKey)}`,
    { headers: authHeaders() },
  );
  if (!viaApi.ok) throw new Error('Media not available');
  return URL.createObjectURL(await viaApi.blob());
}

/** Turns a stored s3: key or /uploads path into a displayable URL. */
export function useResolvedMedia(url?: string | null): string | null {
  const [signed, setSigned] = useState<string | null>(null);

  useEffect(() => {
    if (!url || (!url.startsWith('s3:') && !isPrivateUpload(url))) {
      setSigned(null);
      return;
    }

    let cancel = false;
    let objectUrl: string | null = null;

    const load = url.startsWith('s3:')
      ? resolveS3Preview(url.slice(3))
      : api.post<{ url: string }>('/api/media/link', { url }).then((res) => res.url);

    void load
      .then((next) => {
        if (cancel) {
          if (next.startsWith('blob:')) URL.revokeObjectURL(next);
          return;
        }
        if (next.startsWith('blob:')) objectUrl = next;
        setSigned(next);
      })
      .catch(() => {
        if (!cancel) setSigned(null);
      });

    return () => {
      cancel = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);

  if (!url || url.startsWith('s3:') || isPrivateUpload(url)) return signed ? mediaUrl(signed) : null;
  return mediaUrl(url);
}

export function PrivateImg({ url, alt = '', style, className }: {
  url?: string | null;
  alt?: string;
  style?: CSSProperties;
  className?: string;
}) {
  const src = useResolvedMedia(url);
  if (!src) return null;
  return <img src={src} alt={alt} style={style} className={className} />;
}