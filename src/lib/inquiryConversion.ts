/** Only explicitly accepted inquiry responses may emit a non-PII lead event. */
export function isAcceptedInquiry(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const result = value as Record<string, unknown>;
  return result.success === true && result.leadAccepted === true;
}

export function reportAcceptedInquiry(value: unknown, source: unknown, locale: unknown): void {
  if (!isAcceptedInquiry(value)) return;
  if (source !== 'contact' && source !== 'product') return;
  if (locale !== 'ja' && locale !== 'en') return;
  try {
    window.dispatchEvent(new CustomEvent('ark:accepted-inquiry', { detail: { source, locale } }));
  } catch {
    // Tracking is optional; never change a successful inquiry into an error.
  }
}
