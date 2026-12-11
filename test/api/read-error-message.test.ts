import { describe, expect, it } from 'vitest';
import { readErrorMessage } from '../../src/admin/utils/readErrorMessage';

describe('readErrorMessage', () => {
  it('extracts a nested error message instead of returning an object-shaped value', async () => {
    const res = new Response(JSON.stringify({ error: { message: 'Only JPEG images are allowed' } }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });

    await expect(readErrorMessage(res, 'Failed to send')).resolves.toBe('Only JPEG images are allowed');
  });

  it('extracts the first zod issue message from validation error arrays', async () => {
    const res = new Response(
      JSON.stringify({
        error: {
          issues: [
            {
              path: ['recipients', 0],
              message: 'Invalid email address',
            },
          ],
        },
      }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      }
    );

    await expect(readErrorMessage(res, 'Failed to send')).resolves.toBe(
      'recipients.0: Invalid email address'
    );
  });
});
