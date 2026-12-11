import { describe, expect, it } from 'vitest';

import { isDeliverableEmail, splitDeliverableEmails } from '../../src/lib/emailValidation';
import { sendEmailSchema } from '../../src/routes/marketing';

const bad = 'mohammed.bahadur.korecranes.com';

describe('isDeliverableEmail', () => {
  it('accepts ordinary addresses', () => {
    expect(isDeliverableEmail('rudy_y@hotmail.com')).toBe(true);
  });

  it('rejects a bare domain with no local part', () => {
    expect(isDeliverableEmail(bad)).toBe(false);
  });

  it('rejects addresses containing whitespace', () => {
    expect(isDeliverableEmail('rudy y@hotmail.com')).toBe(false);
  });
});

describe('splitDeliverableEmails', () => {
  it('keeps valid addresses and reports the invalid ones', () => {
    const result = splitDeliverableEmails(['alice@example.com', bad, 'bob@example.com']);

    expect(result.valid).toEqual(['alice@example.com', 'bob@example.com']);
    expect(result.invalid).toEqual([bad]);
  });

  it('normalises casing and surrounding whitespace', () => {
    const result = splitDeliverableEmails(['  Alice@Example.COM ']);

    expect(result.valid).toEqual(['alice@example.com']);
    expect(result.invalid).toEqual([]);
  });

  it('drops duplicates while preserving first-seen order', () => {
    const result = splitDeliverableEmails(['a@example.com', 'A@example.com', 'b@example.com']);

    expect(result.valid).toEqual(['a@example.com', 'b@example.com']);
  });
});

describe('sendEmailSchema', () => {
  const base = {
    subject: 'Test',
    body_html: '<p>Hello</p>',
    recipient_type: 'subscribers' as const,
  };

  it('sends to the valid recipients when one address is malformed', () => {
    const parsed = sendEmailSchema.parse({
      ...base,
      recipients: ['alice@example.com', bad, 'bob@example.com'],
    });

    expect(parsed.recipients).toEqual(['alice@example.com', 'bob@example.com']);
  });

  it('rejects the send when every address is malformed', () => {
    const result = sendEmailSchema.safeParse({
      ...base,
      recipients: [bad, 'another.broken.domain.com'],
    });

    expect(result.success).toBe(false);
  });
});
