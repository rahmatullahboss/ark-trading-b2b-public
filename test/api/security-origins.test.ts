import { describe, expect, it } from 'vitest';

import { isAdminApiRequest, isAllowedOrigin } from '../../src/lib/security';

describe('origin allow list', () => {
  it('allows both apex and www production domains', () => {
    expect(isAllowedOrigin('https://arktrading.co.jp')).toBe(true);
    expect(isAllowedOrigin('https://www.arktrading.co.jp')).toBe(true);
  });

  it('allows workers.dev preview/admin origins', () => {
    expect(isAllowedOrigin('https://ark-trading.rahmatullahzisan.workers.dev')).toBe(true);
  });

  it('still rejects unknown origins', () => {
    expect(isAllowedOrigin('https://evil.example')).toBe(false);
  });

  it('does not treat public upload GET requests as admin-only', () => {
    expect(isAdminApiRequest('/api/upload/site-logo.png', 'GET')).toBe(false);
    expect(isAdminApiRequest('/api/upload', 'POST')).toBe(true);
  });

  it('classifies every authenticated admin surface for IP restriction', () => {
    expect(isAdminApiRequest('/api/settings/admin', 'PUT')).toBe(true);
    expect(isAdminApiRequest('/api/marketing/admin/emails', 'GET')).toBe(true);
    expect(isAdminApiRequest('/api/analytics/admin/summary', 'GET')).toBe(true);
    expect(isAdminApiRequest('/api/upload/admin/list', 'GET')).toBe(true);
    expect(isAdminApiRequest('/api/inquiries/inquiry-1/reply', 'POST')).toBe(true);
    expect(isAdminApiRequest('/api/partners/partner-1', 'GET')).toBe(true);
    expect(isAdminApiRequest('/api/subscribers/subscriber-1/reactivate', 'POST')).toBe(true);
    expect(isAdminApiRequest('/api/subscribers/admin/bulk', 'POST')).toBe(true);
  });

  it('leaves public endpoints outside the optional IP restriction', () => {
    expect(isAdminApiRequest('/api/inquiries', 'POST')).toBe(false);
    expect(isAdminApiRequest('/api/inquiries/inbound/brevo', 'POST')).toBe(false);
    expect(isAdminApiRequest('/api/subscribers', 'POST')).toBe(false);
    expect(isAdminApiRequest('/api/subscribers/unsubscribe/token', 'GET')).toBe(false);
    expect(isAdminApiRequest('/api/analytics/track', 'POST')).toBe(false);
    expect(isAdminApiRequest('/api/settings/public', 'GET')).toBe(false);
    expect(isAdminApiRequest('/api/inquiries', 'OPTIONS')).toBe(false);
  });
});
