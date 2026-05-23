import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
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
    <div className="min-h-screen bg-slate-100 flex items-center justify-center px-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-8 w-full max-w-md text-center">
        {!error ? (
          <>
            <div className="h-5 w-5 mx-auto rounded-full border-2 border-indigo-300 border-t-indigo-600 animate-spin mb-3" />
            <p className="text-sm text-slate-600">Completing secure sign-in...</p>
          </>
        ) : (
          <>
            <p className="text-sm text-red-600 mb-4">{error}</p>
            <button
              onClick={() => navigate('/login', { replace: true })}
              className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold"
            >
              Back to Login
            </button>
          </>
        )}
      </div>
    </div>
  );
}
