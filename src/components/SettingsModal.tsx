import React, { useState } from 'react';
import { Monitor, Moon, ShieldAlert, Sun, Terminal, X } from 'lucide-react';
import type { AppSettings, EnvironmentStatus, ThemeMode } from '../types';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  env: EnvironmentStatus | null;
  activeProjectPath?: string;
  onClose: () => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onSaveGitIdentity: (name: string, email: string) => Promise<void>;
  onInstallContextMenu: () => Promise<void>;
  onForcePush: () => Promise<void>;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  env,
  activeProjectPath,
  onClose,
  onChangeTheme,
  onSaveGitIdentity,
  onInstallContextMenu,
  onForcePush,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [gitName, setGitName] = useState(env?.userName ?? '');
  const [gitEmail, setGitEmail] = useState(env?.userEmail ?? '');
  const [confirmForceStep, setConfirmForceStep] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (!open) return null;

  const themes: { id: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { id: 'light', label: 'Светлая', icon: <Sun className="w-3.5 h-3.5" /> },
    { id: 'dark', label: 'Тёмная', icon: <Moon className="w-3.5 h-3.5" /> },
    { id: 'system', label: 'Системная', icon: <Monitor className="w-3.5 h-3.5" /> },
  ];

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveGitIdentity(gitName, gitEmail);
    setStatusMsg('Данные .gitconfig сохранены');
  };

  const handleContextMenu = async () => {
    try {
      await onInstallContextMenu();
      setStatusMsg('Пункт «Открыть в Gup» добавлен в контекстное меню Проводника!');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleForcePushClick = async () => {
    if (confirmForceStep === 0) {
      setConfirmForceStep(1);
      return;
    }
    setConfirmForceStep(0);
    await onForcePush();
    setStatusMsg('Выполнен принудительный push (--force-with-lease)');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-semibold text-sm">Настройки Gup</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Theme */}
          <div className="space-y-2">
            <div className="text-xs font-semibold">Тема оформления</div>
            <div className="grid grid-cols-3 gap-2">
              {themes.map((t) => (
                <button
                  key={t.id}
                  onClick={() => onChangeTheme(t.id)}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-medium transition cursor-pointer ${
                    settings.theme === t.id
                      ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* OS Integration */}
          <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs font-semibold">Контекстное меню Проводника</div>
              <div className="text-[11px] text-slate-400">
                Добавить пункт «Открыть в Gup» при правом клике на папку
              </div>
            </div>
            <button
              onClick={handleContextMenu}
              className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium cursor-pointer"
            >
              {settings.contextMenuInstalled ? 'Переустановить' : 'Добавить'}
            </button>
          </div>

          {/* Advanced section */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
            <button
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>{showAdvanced ? 'Скрыть раздел «Для продвинутых»' : 'Для продвинутых'}</span>
            </button>

            {showAdvanced && (
              <div className="mt-4 space-y-4">
                <form onSubmit={handleSaveIdentity} className="space-y-2.5">
                  <div className="text-xs font-medium">Глобальный .gitconfig</div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={gitName}
                      onChange={(e) => setGitName(e.target.value)}
                      placeholder="user.name"
                      className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                    />
                    <input
                      type="email"
                      value={gitEmail}
                      onChange={(e) => setGitEmail(e.target.value)}
                      placeholder="user.email"
                      className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium cursor-pointer"
                  >
                    Сохранить .gitconfig
                  </button>
                </form>

                {activeProjectPath && (
                  <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/30 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                      <ShieldAlert className="w-4 h-4" />
                      <span>Опасная зона: Принудительная отправка (Force Push)</span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Перезапишет историю удалённой ветки на GitHub. Используйте только если знаете,
                      что делаете.
                    </p>
                    <button
                      onClick={handleForcePushClick}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      {confirmForceStep === 0
                        ? 'Force Push (--force-with-lease)'
                        : 'Подтвердить перезапись истории на GitHub'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {statusMsg && (
            <div className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
              {statusMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
