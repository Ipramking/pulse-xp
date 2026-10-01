export interface PasswordChecks {
  length: boolean;
  letter: boolean;
  number: boolean;
}

/** Same rules the Supabase dashboard enforces ("Letters and digits", min 8). */
export const checkPassword = (pw: string): PasswordChecks => ({
  length: pw.length >= 8,
  letter: /[A-Za-z]/.test(pw),
  number: /[0-9]/.test(pw),
});

export const isPasswordValid = (pw: string): boolean => {
  const c = checkPassword(pw);
  return c.length && c.letter && c.number;
};
