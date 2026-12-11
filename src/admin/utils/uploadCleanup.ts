const UPLOAD_URL_PATTERN = /^\/api\/upload\/([a-z0-9-]+\.(?:jpg|jpeg|png|webp|gif))$/i;

export function getManagedUploadFilename(url: string | null | undefined): string | null {
  if (!url) return null;

  const trimmed = url.trim();
  if (!trimmed) return null;

  const match = trimmed.match(UPLOAD_URL_PATTERN);
  return match?.[1] ?? null;
}

export async function deleteUploadByUrl(url: string | null | undefined): Promise<boolean> {
  const filename = getManagedUploadFilename(url);
  if (!filename) {
    return false;
  }

  const response = await fetch(`/api/upload/${filename}`, { method: 'DELETE' });
  if (!response.ok) {
    throw new Error('Failed to remove image from storage');
  }

  return true;
}
