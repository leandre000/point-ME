import { describe, expect, it } from 'vitest';
import { readIdToken } from './integrations.js';

const good = { iss: 'https://accounts.google.com', aud: 'our-app', exp: 2_000_000_000, sub: '1234', email: 'Aline@Gmail.com', email_verified: true, name: 'Aline' };
const token = (claims: object) => `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`;
const read = (claims: object) => readIdToken(token(claims), 'our-app', 1_900_000_000_000);

describe('Google identity', () => {
  it('reads the person', () => { expect(read(good)).toEqual({ googleId: '1234', email: 'aline@gmail.com', ownsEmail: true, name: 'Aline' }); });
  it('refuses a token made for another app, by another issuer, or out of date', () => {
    expect(read({ ...good, aud: 'other' })).toBeNull();
    expect(read({ ...good, iss: 'https://evil.example' })).toBeNull();
    expect(read({ ...good, exp: 1_800_000_000 })).toBeNull();
    expect(readIdToken('rubbish', 'our-app')).toBeNull();
  });
  it('takes the address as proof only when Google runs the mailbox', () => {
    expect(read({ ...good, email: 'a@yahoo.com' })?.ownsEmail).toBe(false);
    expect(read({ ...good, email: 'a@school.rw', hd: 'school.rw' })?.ownsEmail).toBe(true);
    expect(read({ ...good, email_verified: false })).toMatchObject({ email: null, ownsEmail: false });
  });
});
