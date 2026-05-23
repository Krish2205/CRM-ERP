import { useMemo, useState } from 'react';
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

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center px-4">
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-sm p-6 md:p-8">
        <h1 className="text-2xl font-bold text-slate-900">First Login Password Update</h1>
        <p className="text-sm text-slate-600 mt-1">
          Your account is using an initial password. Set a new secure password to continue.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4 mt-6">
          <input
            type="password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            placeholder="Current password"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            required
          />
          <input
            type="password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            placeholder="New password"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            required
          />
          <PasswordStrengthMeter password={newPassword} email={user?.email || ''} />
          <input
            type="password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder="Confirm new password"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            required
          />

          <button
            type="submit"
            disabled={submitting || !currentPassword || !newPassword || !confirmPassword}
            className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold disabled:opacity-50"
          >
            {submitting ? 'Updating Password...' : 'Update Password'}
          </button>
        </form>

        {message && (
          <p className={`text-sm mt-4 ${message.toLowerCase().includes('failed') ? 'text-red-600' : 'text-slate-700'}`}>
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
