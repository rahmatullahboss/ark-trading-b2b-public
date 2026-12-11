import { describe, expect, it, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { isAcceptedInquiry, reportAcceptedInquiry } from '../../src/lib/inquiryConversion';

afterEach(() => vi.unstubAllGlobals());

describe('inquiry conversion integrity', () => {
  it('requires a strict affirmative server acceptance marker', () => {
    expect(isAcceptedInquiry({ success: true, leadAccepted: true })).toBe(true);
    for (const value of [null, undefined, [], {}, { success: true }, { success: true, leadAccepted: false }, { success: true, leadAccepted: 'true' }, { success: false, leadAccepted: true }]) {
      expect(isAcceptedInquiry(value)).toBe(false);
    }
  });
  it('reports only source and locale for accepted bilingual submissions', () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal('window', { dispatchEvent });
    for (const source of ['contact','product']) for (const locale of ['ja','en']) {
      reportAcceptedInquiry({ success: true, leadAccepted: true, email: 'private@example.test' }, source, locale);
    }
    reportAcceptedInquiry({ success: true, leadAccepted: false }, 'contact', 'en');
    reportAcceptedInquiry({ success: true }, 'contact', 'en');
    reportAcceptedInquiry({ success: true, leadAccepted: true }, 'unknown', 'en');
    reportAcceptedInquiry({ success: true, leadAccepted: true }, 'contact', 'unknown');
    expect(dispatchEvent).toHaveBeenCalledTimes(4);
    for (const [event] of dispatchEvent.mock.calls) {
      expect(event.type).toBe('ark:accepted-inquiry');
      expect(Object.keys(event.detail).sort()).toEqual(['locale','source']);
    }
    dispatchEvent.mockImplementation(() => { throw new Error('tracking unavailable'); });
    expect(() => reportAcceptedInquiry({ success: true, leadAccepted: true }, 'contact', 'en')).not.toThrow();
  });
  it('connects all three public form handlers to the accepted-lead helper and duplicate guard', () => {
    for (const path of ['src/pages/contact.astro','src/pages/en/contact.astro','src/components/InquiryFormCard.astro']) {
      const text = readFileSync(new URL('../../'+path, import.meta.url), 'utf8');
      expect(text).toMatch(/submitBtn\.disabled\) return;/);
      expect(text).toMatch(/if \(res\.ok\) \{\s*const accepted: unknown = await res\.json\(\)\.catch\(\(\) => null\);\s*reportAcceptedInquiry\(accepted, body\.source, body\.locale\)/);
    }
    const analytics = readFileSync(new URL('../../src/components/Analytics.astro', import.meta.url), 'utf8');
    expect(analytics).toContain("event: 'generate_lead'");
    expect(analytics).toContain("gtag('event', 'generate_lead', params)");
    expect(analytics).toContain("pendingLeads.splice(0)");
  });
});
