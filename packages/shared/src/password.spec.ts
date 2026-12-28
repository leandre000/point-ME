import { describe, expect, it } from 'vitest';
import { passwordProblem, SUPER_PASSWORD_MIN } from './password.js';

describe('passwords', () => {
  it('wants ten characters, and fourteen for the super admin', () => {
    expect(passwordProblem('blue goat')).toBe('PASSWORD_SHORT'); expect(passwordProblem('blue goats')).toBeNull();
    expect(passwordProblem('blue goats 9', { min: SUPER_PASSWORD_MIN })).toBe('PASSWORD_SHORT_STAFF'); expect(passwordProblem('blue goats walk', { min: SUPER_PASSWORD_MIN })).toBeNull();
  });
  it('allows long ones, spaces and every alphabet', () => {
    expect(passwordProblem('seven quiet hens cross the wet road '.repeat(5))).toBeNull(); expect(passwordProblem('x'.repeat(201))).toBe('PASSWORD_LONG');
    expect(passwordProblem('inka zanjye ziri mu rwuri')).toBeNull(); expect(passwordProblem('Kx9#vQ2!mZ7p')).toBeNull(); expect(passwordProblem('Ибирайи нтабура')).toBeNull();
  });
  it('refuses what leaked lists are full of', () => {
    for (const p of ['password123', 'P@ssw0rd2026', 'Passw0rd!!', 'qwertyuiop', 'azertyuiop', '1234567890', '0987654321', '1111111111', 'abcabcabcabc', 'abcdefghijkl', 'iloveyou12', 'Kigali2026!', 'ilovekigali', 'rwanda12345', 'PointMe2026', 'motdepasse1', 'ijambobanga1', 'welcome2026', '1q2w3e4r5t', 'aaaabbbbcc', '0788123456', '+250788123456', 'manchester1']) expect(passwordProblem(p), p).toBe('PASSWORD_COMMON');
  });
  it('refuses the name and the address of the person', () => {
    expect(passwordProblem('mukamana1990', { email: 'mukamana@example.com' })).toBe('PASSWORD_COMMON'); expect(passwordProblem('Uwase-Keza-1', { name: 'Uwase Keza' })).toBe('PASSWORD_COMMON');
    expect(passwordProblem('mukamana1990')).toBeNull();
  });
});
