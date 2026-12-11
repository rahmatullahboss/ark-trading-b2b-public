import { describe, expect, it, vi } from 'vitest';

import {
  parseSubscriberImportList,
  reactivateImportedSubscribers,
  reactivateSubscriber,
} from '../../src/lib/newsletter';
import { parseSubscriberImportRecords } from '../../src/routes/subscribers';

describe('subscriber import parsing', () => {
  it('reads email values from a CSV header column', () => {
    const result = parseSubscriberImportList(`email,name\nAlice@example.com,Alice\nbob@example.com,Bob`);
    expect(result).toEqual(['alice@example.com', 'bob@example.com']);
  });

  it('falls back to the first column when there is no email header', () => {
    const result = parseSubscriberImportList(`alice@example.com,Alice\nbob@example.com,Bob`);
    expect(result).toEqual(['alice@example.com', 'bob@example.com']);
  });

  it('handles pasted plain email lists', () => {
    const result = parseSubscriberImportList(`alice@example.com\nbob@example.com, charlie@example.com`);
    expect(result).toEqual(['alice@example.com', 'bob@example.com', 'charlie@example.com']);
  });

  it('keeps name and country from a no-header email,name,country row', () => {
    const result = parseSubscriberImportRecords('alice@example.com,Alice Smith,USA');

    expect(result).toEqual([
      expect.objectContaining({
        email: 'alice@example.com',
        name: 'Alice Smith',
        country: 'USA',
      }),
    ]);
  });

  it('still handles comma-separated plain email lists without treating the second email as a name', () => {
    const result = parseSubscriberImportRecords('alice@example.com,bob@example.com');

    expect(result).toEqual([
      expect.objectContaining({ email: 'alice@example.com', name: null, country: null }),
      expect.objectContaining({ email: 'bob@example.com', name: null, country: null }),
    ]);
  });

  it('drops a header-column value that is not a deliverable address', () => {
    const result = parseSubscriberImportRecords(
      'email,name\nmohammed.bahadur.korecranes.com,Mohammed\nalice@example.com,Alice'
    );

    expect(result).toEqual([
      expect.objectContaining({ email: 'alice@example.com', name: 'Alice' }),
    ]);
  });

  it('reactivates a single subscriber', async () => {
    const run = vi.fn().mockResolvedValue({ meta: { changes: 1 } });
    const bind = vi.fn(() => ({ run }));
    const prepare = vi.fn(() => ({ bind }));
    const db = { prepare } as unknown as D1Database;

    await expect(reactivateSubscriber(db, 'sub-1')).resolves.toBe(true);
    expect(prepare).toHaveBeenCalled();
    expect(bind).toHaveBeenCalledWith('sub-1');
  });

  it('reactivates imported subscribers in bulk', async () => {
    const run = vi.fn().mockResolvedValue({ meta: { changes: 12 } });
    const prepare = vi.fn(() => ({ run }));
    const db = { prepare } as unknown as D1Database;

    await expect(reactivateImportedSubscribers(db)).resolves.toBe(12);
    expect(prepare).toHaveBeenCalled();
  });
});
