import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { useAuth } from '@/features/auth/state/AuthProvider.jsx';

export default function SSOCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { exchangeOidcCode, consumeSamlCallback } = useAuth();
  const [error, setError] = useState('');

  useEffect(() => {
    const run = async () => {
      const samlToken = searchParams.get('saml_token');
      const samlUser = searchParams.get('saml_user');

      if (samlToken && samlUser) {
        try {
          consumeSamlCallback(samlToken, samlUser);
          navigate('/', { replace: true });
          return;
        } catch {
          setError('SAML sign-in callback could not be validated.');
          return;
        }
      }

      const code = searchParams.get('code');
      const state = searchParams.get('state');
      if (!code) {
        setError('Missing authorization code from identity provider.');
        return;
      }

      try {
        await exchangeOidcCode(code, state);
        navigate('/', { replace: true });
      } catch {
        setError('SSO sign-in failed. Please try again.');
      }
    };
    run();
  }, [consumeSamlCallback, exchangeOidcCode, navigate, searchParams]);

  return (
    <div className="min-h-dvh grid place-items-center px-4 py-8 bg-[linear-gradient(180deg,#fff1e6_0%,#f2f2f0_55%)]">
      <div className="w-full max-w-sm rounded-overlay border border-line bg-surface p-6 sm:p-8 text-center shadow-raised">
        <p className="text-label font-medium text-accent-strong mb-4">BOPP ERP</p>
        {!error ? (
          <div className="flex flex-col items-center gap-3 py-2">
            <div className="size-6 rounded-full border-2 border-line border-t-ink animate-spin" aria-hidden="true" />
            <p className="text-body font-medium text-ink-secondary">Completing secure sign-in...</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div
              role="alert"
              className="flex items-center justify-center gap-2.5 rounded-card bg-danger-soft px-4 py-3 text-body text-danger animate-shake"
            >
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/login', { replace: true })}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink px-4 text-body font-medium text-surface hover:brightness-110 active:scale-[0.98] cursor-pointer"
            >
              Back to Login
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
