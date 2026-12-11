const DELIVERABLE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Mirrors the zod `.email()` check used by the marketing schemas so that
 * malformed rows already sitting in the database (imported before validation
 * existed) are dropped instead of failing an entire broadcast.
 */
export function isDeliverableEmail(value: string): boolean {
  return DELIVERABLE_EMAIL.test(value.trim());
}

export function normalizeEmailAddress(value: string): string {
  return value.trim().toLowerCase();
}

export type SplitEmails = {
  valid: string[];
  invalid: string[];
};

/**
 * Partition a recipient list into deliverable and rejected addresses.
 * Normalises casing/whitespace and de-duplicates while preserving order.
 */
export function splitDeliverableEmails(emails: readonly string[]): SplitEmails {
  const valid: string[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();

  for (const raw of emails) {
    const email = normalizeEmailAddress(raw ?? '');
    if (!isDeliverableEmail(email)) {
      invalid.push(raw);
      continue;
    }
    if (seen.has(email)) continue;
    seen.add(email);
    valid.push(email);
  }

  return { valid, invalid };
}
