/**
 * A rough guide to a new password's strength (Update 3), shown under the
 * field while you type. Never a rule: the server only asks for 8 characters.
 * Score 0 (empty) to 4 (strong); anything under 8 characters is "Too short".
 */
export function passwordStrength(pw: string): { score: number; label: string } {
  if (!pw) return { score: 0, label: '' };
  if (pw.length < 8) return { score: 1, label: 'Too short' };
  const points =
    1 + Number(pw.length >= 12) + Number(/[a-z]/.test(pw) && /[A-Z]/.test(pw)) + Number(/\d/.test(pw)) + Number(/[^A-Za-z0-9]/.test(pw));
  const score = Math.min(4, points);
  return { score, label: ['', 'Weak', 'Fair', 'Good', 'Strong'][score] };
}
