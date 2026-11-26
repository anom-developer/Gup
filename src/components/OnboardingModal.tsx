import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  LogOut,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { DeviceCodeResponse, EnvironmentStatus, GitHubUser } from '../types';

interface OnboardingModalProps {
  open: boolean;
  env: EnvironmentStatus | null;
  user?: GitHubUser;
  onClose: () => void;
  onSuccess: (user: GitHubUser) => void;
  onLogout: () => void;
  onRefreshEnv: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  env,
  user,
  onClose,
  onSuccess,
  onLogout,
  onRefreshEnv,
}) => {
  const [mode, setMode] = useState<'oauth' | 'token'>('oauth');
  const [device, setDevice] = useState<DeviceCodeResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sshStatus, setSshStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!device) return;
    let cancelled = false;
    let delayMs = Math.max(device.interval || 5, 5) * 1000;
    let timer: ReturnType<typeof setTimeout>;

    const poll = async () => {
      if (cancelled) return;
      try {
        const res = await window.gup.pollDeviceToken(device.device_code);
        if (cancelled) return;
        if (res.status === 'authorized' && res.access_token) {
          const loggedUser = await window.gup.loginWithToken(res.access_token);
          setDevice(null);
          onSuccess(loggedUser);
          return;
        }
        if (res.status === 'slow_down') {
          delayMs = (res.interval ? res.interval : delayMs / 1000 + 5) * 1000;
        } else if (res.status === 'expired' || res.status === 'error') {
          setDevice(null);
          setError(res.error ?? 'Ошибка авторизации');
          return;
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Ошибка сети при проверке входа');
        }
      }
      if (!cancelled) {
        timer = setTimeout(() => void poll(), delayMs);
      }
    };

    timer = setTimeout(() => void poll(), delayMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [device, onSuccess]);

  if (!open) return null;

  const startDeviceFlow = async () => {
    setError(null);
    setLoading(true);
    try {
      const code = await window.gup.requestDeviceCode();
      setDevice(code);
      try {
        await navigator.clipboard.writeText(code.user_code);
        setCopied(true);
        setTimeout(() => setCopied(false), 3000);
      } catch {
        // Ignore clipboard errors
      }
      await window.gup.openExternal(code.verification_uri);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSystemGitLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const loggedUser = await window.gup.loginWithSystemGit();
      onSuccess(loggedUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleTokenLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    setError(null);
    setLoading(true);
    try {
      const loggedUser = await window.gup.loginWithToken(tokenInput.trim());
      setTokenInput('');
      onSuccess(loggedUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSetupSsh = async () => {
    setError(null);
    setSshStatus('Генерация и привязка SSH-ключа...');
    try {
      await window.gup.setupSshKey();
      setSshStatus('SSH-ключ успешно создан и добавлен в ваш аккаунт GitHub!');
      onRefreshEnv();
    } catch (err) {
      setSshStatus(null);
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-semibold text-sm">Подключение и окружение</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Environment Check */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2 bg-slate-50/70 dark:bg-slate-800/40">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Проверка системы
            </div>
            <div className="flex items-center justify-between text-xs">
              <span>Git</span>
              {env?.gitInstalled ? (
                <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" /> v{env.gitVersion}
                </span>
              ) : (
                <button
                  onClick={() => window.gup.openExternal('https://git-scm.com/downloads')}
                  className="flex items-center gap-1 text-rose-600 font-medium hover:underline cursor-pointer"
                >
                  <span>Не найден — Скачать Git</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>
            <div className="flex items-center justify-between text-xs">
              <span>Профиль Git (user.name / email)</span>
              <span className="text-slate-500">
                {env?.userName && env?.userEmail
                  ? `${env.userName} <${env.userEmail}>`
                  : 'Заполнится после входа в GitHub'}
              </span>
            </div>
          </div>

          {user ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30">
                <div className="flex items-center gap-3">
                  <img
                    src={user.avatar_url}
                    alt={user.login}
                    className="w-10 h-10 rounded-full border border-emerald-300"
                  />
                  <div>
                    <div className="text-sm font-semibold">{user.name || user.login}</div>
                    <div className="text-xs text-slate-500">@{user.login}</div>
                  </div>
                </div>
                <button
                  onClick={onLogout}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Выйти</span>
                </button>
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-indigo-500" />
                  <div>
                    <div className="text-xs font-semibold">SSH-ключ для беспарольного пуша</div>
                    <div className="text-[11px] text-slate-400">
                      {env?.hasSshKey ? 'Ключ найден на компьютере' : 'Ключ ещё не создан'}
                    </div>
                  </div>
                </div>
                <button
                  onClick={handleSetupSsh}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer"
                >
                  Настроить SSH
                </button>
              </div>
              {sshStatus && (
                <div className="text-xs text-emerald-600 dark:text-emerald-400">{sshStatus}</div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                <button
                  onClick={() => setMode('oauth')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                    mode === 'oauth' ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Вход через браузер (OAuth)
                </button>
                <button
                  onClick={() => setMode('token')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                    mode === 'token' ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Personal Access Token
                </button>
              </div>

              {mode === 'oauth' ? (
                device ? (
                  <div className="p-4 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30 text-center space-y-3">
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      Введите этот код на открывшейся странице GitHub (уже скопирован):
                    </div>
                    <div className="flex items-center justify-center gap-2">
                      <span className="text-2xl font-mono font-bold tracking-widest text-indigo-600 dark:text-indigo-400 select-all">
                        {device.user_code}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(device.user_code);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2000);
                        }}
                        className="p-1.5 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 cursor-pointer"
                        title="Скопировать код"
                      >
                        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                    <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Ожидаем подтверждения в браузере...</span>
                    </div>
                    <div className="flex justify-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => void window.gup.openExternal(device.verification_uri)}
                        className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        Открыть страницу ввода кода
                      </button>
                      <button
                        type="button"
                        onClick={() => setDevice(null)}
                        className="text-xs text-slate-400 hover:underline cursor-pointer"
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <button
                      onClick={startDeviceFlow}
                      disabled={loading}
                      className="w-full py-2.5 px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition cursor-pointer flex items-center justify-center gap-2"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>Войти через GitHub в один клик</span>
                    </button>
                    <button
                      onClick={handleSystemGitLogin}
                      disabled={loading}
                      className="w-full py-2 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition cursor-pointer"
                    >
                      Подхватить вход из системного Git
                    </button>
                  </div>
                )
              ) : (
                <form onSubmit={handleTokenLogin} className="space-y-3">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type="password"
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value)}
                      placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                      className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading || !tokenInput.trim()}
                    className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {loading ? 'Проверка...' : 'Подключить аккаунт'}
                  </button>
                </form>
              )}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
