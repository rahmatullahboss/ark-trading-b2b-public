import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

type TurnstileApi = {
  getResponse: (widgetId?: string) => string;
  render: (container: HTMLElement, options: Record<string, unknown>) => string;
  reset: (widgetId?: string) => void;
};

declare global {
  interface Window {
    __ARK_SECURITY__?: {
      turnstileSiteKey?: string;
    };
    turnstile?: TurnstileApi;
  }
}

export default function Login({ onLogin }: { onLogin: () => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const turnstileContainerRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);
  const navigate = useNavigate();
  const turnstileSiteKey = window.__ARK_SECURITY__?.turnstileSiteKey || '';

  useEffect(() => {
    if (!turnstileSiteKey || !turnstileContainerRef.current) return;

    const renderTurnstile = () => {
      if (!window.turnstile || !turnstileContainerRef.current || turnstileWidgetIdRef.current) return;

      turnstileWidgetIdRef.current = window.turnstile.render(turnstileContainerRef.current, {
        sitekey: turnstileSiteKey,
        theme: 'light',
      });
    };

    renderTurnstile();
    const intervalId = window.setInterval(renderTurnstile, 250);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [turnstileSiteKey]);

  const handleLogin = async (e: any) => {
    e.preventDefault();
    setLoading(true);

    try {
      const turnstileToken = turnstileWidgetIdRef.current
        ? window.turnstile?.getResponse(turnstileWidgetIdRef.current)
        : '';

      if (turnstileSiteKey && !turnstileToken) {
        toast.error('Complete the security check');
        setLoading(false);
        return;
      }

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, turnstileToken }),
      });

      if (res.ok) {
        onLogin();
        toast.success('Logged in successfully');
        navigate('/products');
      } else {
        const contentType = res.headers.get('content-type') || '';
        const message = contentType.includes('application/json')
          ? ((await res.json()) as { message?: string }).message
          : await res.text();

        toast.error(message || 'Login failed');
        if (turnstileWidgetIdRef.current) {
          window.turnstile?.reset(turnstileWidgetIdRef.current);
        }
      }
    } catch {
      toast.error('Network error');
      if (turnstileWidgetIdRef.current) {
        window.turnstile?.reset(turnstileWidgetIdRef.current);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50">
      <div className="w-full max-w-md p-8 bg-white rounded-xl shadow-md">
        <h2 className="text-2xl font-bold text-center mb-6 text-gray-800">Ark Trading Admin</h2>
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Email / Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoCorrect="off"
              autoCapitalize="none"
              inputMode="email"
              required
              className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-amber-500 focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              autoCorrect="off"
              autoCapitalize="none"
              required
              className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-amber-500 focus:border-amber-500"
            />
          </div>
          {turnstileSiteKey && (
            <div>
              <p className="mb-2 text-sm font-medium text-gray-700">Security Check</p>
              <div ref={turnstileContainerRef} />
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
