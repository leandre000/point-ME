import { LOCALES } from '@pointme/shared';
import { codeEmail } from './code-email.js';

describe('the sign-in email', () => {
  it('has the code, a plain version and no links, in every language', () => {
    const seen = LOCALES.map((l) => {
      const m = codeEmail(l, '482913');
      expect(m.subject).toContain('482913'); expect(m.text).toContain('482913'); expect(m.html).toContain(`lang="${l}"`);
      expect(m.html.match(/482913/g)).toHaveLength(1);
      expect(m.text + m.html).not.toMatch(/https?:|<a |\{\w+\}/);
      return m.text;
    });
    expect(new Set(seen).size).toBe(3);
  });
});
