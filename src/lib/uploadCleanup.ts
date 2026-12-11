const UPLOAD_PATH_PATTERN = /\/api\/upload\/([a-z0-9][a-z0-9._-]*\.(?:jpg|jpeg|png|webp|gif))/gi;

export function extractUploadKeys(...values: Array<string | null | undefined>): string[] {
  const keys = new Set<string>();

  for (const value of values) {
    if (!value) continue;

    let match: RegExpExecArray | null;
    for (const regex = new RegExp(UPLOAD_PATH_PATTERN); (match = regex.exec(value)) !== null;) {
      keys.add(match[1]);
    }
  }

  return Array.from(keys);
}

export async function deleteUploadKeys(bucket: R2Bucket, keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  await bucket.delete(keys);
}

export function diffRemovedUploadKeys(
  previousValues: Array<string | null | undefined>,
  nextValues: Array<string | null | undefined>,
): string[] {
  const previous = new Set(extractUploadKeys(...previousValues));
  const next = new Set(extractUploadKeys(...nextValues));

  return Array.from(previous).filter((key) => !next.has(key));
}
