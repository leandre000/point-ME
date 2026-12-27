import { describe, expect, it } from 'vitest';
import { emailText } from './email-text.js';

describe('emailText', () => {
  it('leaves out numbers, codes, links and exact places', () => {
    expect(emailText('Call +250 788 123 456 or 0788-123-456.')).toBe('Call [number] or [number].');
    expect(emailText('My code is 246810, the other was 2468.')).toBe('My code is [number], the other was [number].');
    expect(emailText('I live at -1.93781, 30.12624, see https://maps.app.goo.gl/x1')).toBe('I live at [place], [place], see [link]');
  });
  it('keeps ordinary words, small numbers and prices with a comma', () => { expect(emailText('He came 2 hours late, on day 14, and asked RWF 8,000. Call 112.')).toBe('He came 2 hours late, on day 14, and asked RWF 8,000. Call 112.'); });
});
