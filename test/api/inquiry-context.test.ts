import { describe, it, expect } from 'vitest';
import { resolveInquiryContext } from '../../src/lib/inquiryContext';
const resolve = (query: string, locale: 'en' | 'ja' = 'en', machine?: string) => resolveInquiryContext(new URLSearchParams(query), locale, machine);

describe('buyer-visible enquiry context', () => {
  it('retains destination in either locale', () => {
    expect(resolve('country=Bangladesh').subject).toBe('Destination: Bangladesh');
    expect(resolve('country=bangladesh', 'ja').subject).toBe('仕向地: バングラデシュ');
    expect(resolve('country=' + encodeURIComponent('バングラデシュ')).subject).toBe('Destination: Bangladesh');
  });
  it('retains equipment category and destination together', () => {
    expect(resolve('category=excavators&country=bangladesh').subject).toBe('Equipment: Excavators | Destination: Bangladesh');
    expect(resolve('category=' + encodeURIComponent('油圧ショベル'), 'ja').subject).toBe('機材: 油圧ショベル');
  });
  it('preserves explicit product precedence and the verified guide fallback', () => {
    expect(resolve('product=PC30-7&category=excavators&country=bangladesh', 'en', 'Guide').subject).toBe('PC30-7 | Destination: Bangladesh');
    expect(resolve('machine=guide&category=excavators', 'en', 'Verified Guide').subject).toBe('Verified Guide');
    expect(resolve('machine=unknown').subject).toBe('');
  });
  it('ignores unknown category and destination and generic queries', () => {
    for (const q of ['', 'utm_source=campaign', 'country=unknown&category=unknown', 'country=%3Cscript%3E']) expect(resolve(q).subject).toBe('');
  });
  it('bounds subject to the existing API maximum while preserving destination', () => {
    const subject = resolve('product=' + 'x'.repeat(1000) + '&country=bangladesh').subject;
    expect(subject.length).toBe(500);
    expect(subject.endsWith(' | Destination: Bangladesh')).toBe(true);
    expect(resolve('product=abc%0Adef%00').subject).toBe('abc def');
  });
});
