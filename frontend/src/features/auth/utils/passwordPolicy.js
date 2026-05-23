export const PASSWORD_POLICY = {
  minLength: 8,
  requiredScore: 4,
};

export function evaluatePasswordStrength(password, email = '') {
  const normalizedEmail = (email || '').trim().toLowerCase();
  const emailLocalPart = normalizedEmail.includes('@')
    ? normalizedEmail.split('@')[0]
    : normalizedEmail;

  const checks = {
    min_length: password.length >= PASSWORD_POLICY.minLength,
    has_lower: /[a-z]/.test(password),
    has_upper: /[A-Z]/.test(password),
    has_digit: /\d/.test(password),
    has_symbol: /[^A-Za-z0-9]/.test(password),
    does_not_include_email: !emailLocalPart || !password.toLowerCase().includes(emailLocalPart),
  };

  const score = Object.values(checks).filter(Boolean).length;

  let label = 'Weak';
  if (score > 4) {
    label = 'Strong';
  } else if (score > 2) {
    label = 'Medium';
  }

  return {
    checks,
    score,
    maxScore: Object.keys(checks).length,
    label,
    meetsPolicy: score >= PASSWORD_POLICY.requiredScore,
  };
}

export function listFailedPasswordChecks(result) {
  if (!result?.checks) return [];
  return Object.entries(result.checks)
    .filter(([, passed]) => !passed)
    .map(([check]) => check);
}
