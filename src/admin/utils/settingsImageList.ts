export function parseImageList(value: string): string[] {
  return value
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function serializeImageList(urls: string[]): string {
  return urls.join('\n');
}

export function appendImageUrls(currentUrls: string[], newUrls: string[]): string[] {
  return Array.from(new Set([...currentUrls, ...newUrls]));
}

export function removeImageAt(urls: string[], index: number): string[] {
  return urls.filter((_, itemIndex) => itemIndex !== index);
}
