import { describe, expect, it } from 'vitest';
import { csv } from './csv.js';

describe('csv', () => {
  it('keeps quotes and commas, and never lets a name become a formula', () => {
    expect(csv([{ name: 'A, "B"', n: -5 }, { name: '=HYPERLINK("x")', n: null }])).toBe('"name","n"\r\n"A, ""B""","-5"\r\n"\'=HYPERLINK(""x"")",""');
    expect(csv([])).toBe('');
  });
});
