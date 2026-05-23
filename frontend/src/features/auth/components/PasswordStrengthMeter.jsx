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
  if (score <= 2) return 'bg-red-500';
  if (score <= 4) return 'bg-amber-500';
  return 'bg-emerald-500';
}

export default function PasswordStrengthMeter({ password, email = '' }) {
  const result = evaluatePasswordStrength(password || '', email || '');
  const percentage = Math.max(6, Math.round((result.score / result.maxScore) * 100));

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Password Strength</p>
        <p className="text-xs font-semibold text-slate-700">{result.label}</p>
      </div>
      <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
        <div
          className={`h-full ${getBarColor(result.score)} transition-all`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
        {Object.entries(result.checks).map(([code, passed]) => (
          <p key={code} className={`text-xs ${passed ? 'text-emerald-700' : 'text-slate-500'}`}>
            {passed ? 'OK' : 'Pending'} - {checkLabels[code]}
          </p>
        ))}
      </div>
    </div>
  );
}
