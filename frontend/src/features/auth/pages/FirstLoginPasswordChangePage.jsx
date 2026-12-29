import { useMemo, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { useAuth } from '@/features/auth/state/AuthProvider.jsx';
import PasswordStrengthMeter from '@/features/auth/components/PasswordStrengthMeter.jsx';
import { evaluatePasswordStrength, listFailedPasswordChecks } from '@/features/auth/utils/passwordPolicy.js';

export default function FirstLoginPasswordChangePage() {
  const { user, changeFirstLoginPassword } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');

  const strength = useMemo(
    () => evaluatePasswordStrength(newPassword, user?.email || ''),
    [newPassword, user?.email],
  );
  const failedChecks = useMemo(() => listFailedPasswordChecks(strength), [strength]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage('');

    if (newPassword !== confirmPassword) {
      setMessage('New password and confirm password do not match.');
      return;
    }
    if (!strength.meetsPolicy) {
      setMessage(`Password policy failed: ${failedChecks.join(', ')}`);
      return;
    }

    setSubmitting(true);
    try {
      await changeFirstLoginPassword(currentPassword, newPassword);
      setMessage('Password changed. Please sign in again with your new password.');
    } catch (error) {
      setMessage(error?.response?.data?.detail || 'Failed to change password.');
    } finally {
      setSubmitting(false);
    }
  };

  const isError = message.toLowerCase().includes('failed') || message.toLowerCase().includes('do not match');

  return (
    <div className="min-h-dvh grid place-items-center px-4 py-8 bg-[linear-gradient(180deg,#fff1e6_0%,#f2f2f0_55%)]">
      <div className="w-full max-w-sm rounded-overlay border border-line bg-surface p-6 sm:p-8 shadow-raised">
        <p className="text-label font-medium text-accent-strong">BOPP ERP</p>
        <h1 className="mt-1 text-display font-semibold text-ink tracking-tight">
          First Login Password Update
        </h1>
        <p className="mt-1 text-body text-ink-muted">
          Your account is using an initial password. Set a new secure password to continue.
        </p>

        {message && isError && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2.5 rounded-card bg-danger-soft px-4 py-3 text-body text-danger animate-shake"
          >
            <AlertCircle size={16} className="shrink-0" />
            <span>{message}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <input
            type="password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            placeholder="Current password"
            aria-label="Current password"
            className="h-11 w-full rounded-control border border-control bg-surface px-3 text-body text-ink placeholder:text-ink-muted focus:border-accent-strong focus:outline-2 focus:outline-accent"
            required
          />
          <input
            type="password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            placeholder="New password"
            aria-label="New password"
            className="h-11 w-full rounded-control border border-control bg-surface px-3 text-body text-ink placeholder:text-ink-muted focus:border-accent-strong focus:outline-2 focus:outline-accent"
            required
          />
          <PasswordStrengthMeter password={newPassword} email={user?.email || ''} />
          <input
            type="password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder="Confirm new password"
            aria-label="Confirm new password"
            className="h-11 w-full rounded-control border border-control bg-surface px-3 text-body text-ink placeholder:text-ink-muted focus:border-accent-strong focus:outline-2 focus:outline-accent"
            required
          />

          <button
            type="submit"
            disabled={submitting || !currentPassword || !newPassword || !confirmPassword}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink px-4 text-body font-medium text-surface hover:brightness-110 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
          >
            {submitting ? 'Updating Password...' : 'Update Password'}
          </button>
        </form>

        {message && !isError && (
          <p role="status" className="mt-4 rounded-card bg-success-soft px-4 py-3 text-body text-success">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
