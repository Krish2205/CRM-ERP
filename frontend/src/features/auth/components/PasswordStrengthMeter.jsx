import { evaluatePasswordStrength, PASSWORD_POLICY } from '@/features/auth/utils/passwordPolicy.js';

const checkLabels = {
  min_length: `At least ${PASSWORD_POLICY.minLength} characters`,
  has_lower: 'Contains lowercase letter',
  has_upper: 'Contains uppercase letter',
  has_digit: 'Contains number',
  has_symbol: 'Contains special character',
  does_not_include_email: 'Does not include email name',
};

function getBarColor(score) {
  if (score <= 2) return 'bg-danger';
  if (score <= 4) return 'bg-warning';
  return 'bg-success';
}

export default function PasswordStrengthMeter({ password, email = '' }) {
  const result = evaluatePasswordStrength(password || '', email || '');
  const scale = Math.max(0.06, result.score / result.maxScore);

  return (
    <div className="rounded-card border border-line bg-sunken p-3 space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-label font-medium text-ink-muted">Password Strength</p>
        <p className="text-label font-medium text-ink">{result.label}</p>
      </div>
      <div className="h-1.5 rounded-full bg-line overflow-hidden">
        <div
          className={`h-full origin-left ${getBarColor(result.score)} transition-transform duration-200`}
          style={{ transform: `scaleX(${scale})` }}
        />
      </div>
      <ul className="grid grid-cols-1 gap-1">
        {Object.entries(result.checks).map(([code, passed]) => (
          <li
            key={code}
            className={`text-label flex items-center gap-1.5 ${
              passed ? 'text-success' : 'text-ink-muted'
            }`}
          >
            <span
              className={`size-1.5 rounded-full shrink-0 ${passed ? 'bg-success' : 'bg-control'}`}
              aria-hidden="true"
            />
            {checkLabels[code]}
          </li>
        ))}
      </ul>
    </div>
  );
}
