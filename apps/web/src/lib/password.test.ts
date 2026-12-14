import { describe, expect, it } from 'vitest';
import { passwordStrength } from './password';

describe('password strength guide', () => {
  it('is empty for an empty field and "Too short" under 8 characters', () => {
    expect(passwordStrength('')).toEqual({ score: 0, label: '' });
    expect(passwordStrength('Ab1!xyz')).toEqual({ score: 1, label: 'Too short' });
  });

  it('rises with length, mixed case, digits and symbols', () => {
    expect(passwordStrength('abcdefgh').label).toBe('Weak');
    expect(passwordStrength('abcdefgh1').label).toBe('Fair');
    expect(passwordStrength('Abcdefgh1').label).toBe('Good');
    expect(passwordStrength('E2ePassword123').label).toBe('Strong');
    expect(passwordStrength('Abcdefgh1!').score).toBe(4);
  });
});
