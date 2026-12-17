export type PasswordRuleId =
  | 'minLength'
  | 'uppercase'
  | 'lowercase'
  | 'number'
  | 'special';

export interface PasswordRuleResult {
  id: PasswordRuleId;
  text: string;
  met: boolean;
}

export const PASSWORD_RULES: ReadonlyArray<{
  id: PasswordRuleId;
  text: string;
  test: (value: string) => boolean;
}> = [
  {
    id: 'minLength',
    text: 'At least 8 characters',
    test: (value) => value.length >= 8,
  },
  {
    id: 'uppercase',
    text: 'One uppercase letter',
    test: (value) => /[A-Z]/.test(value),
  },
  {
    id: 'lowercase',
    text: 'One lowercase letter',
    test: (value) => /[a-z]/.test(value),
  },
  {
    id: 'number',
    text: 'One number',
    test: (value) => /[0-9]/.test(value),
  },
  {
    id: 'special',
    text: 'One special character',
    test: (value) => /[^A-Za-z0-9\s]/.test(value),
  },
];

/**
 * Evaluates all five password rules without trimming the input.
 */
export function evaluatePasswordRules(password: string): {
  rules: PasswordRuleResult[];
  allMet: boolean;
  metCount: number;
} {
  const rules = PASSWORD_RULES.map((rule) => ({
    id: rule.id,
    text: rule.text,
    met: rule.test(password),
  }));
  const metCount = rules.filter((r) => r.met).length;
  return {
    rules,
    allMet: metCount === rules.length,
    metCount,
  };
}

/**
 * Validates Egyptian phone numbers after removing whitespace:
 * - `+20` followed by 10 digits, or
 * - `010`, `011`, `012`, or `015` followed by 8 digits.
 */
export function isValidEgyptianPhone(raw: string): boolean {
  const cleaned = raw.replace(/\s+/g, '');
  return /^(\+20\d{10}|01[0125]\d{8})$/.test(cleaned);
}
