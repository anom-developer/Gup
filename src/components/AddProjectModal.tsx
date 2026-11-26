import React, { useEffect, useState } from 'react';
import { CloudDownload, FolderOpen, Globe, Lock, Search, Sparkles, X } from 'lucide-react';
import type { GitHubRepo } from '../types';

interface AddProjectModalProps {
  open: boolean;
  initialFolder?: string | null;
  hasGitHubAuth: boolean;
  onClose: () => void;
  onProjectAdded: (projectId?: string) => void;
}

export const AddProjectModal: React.FC<AddProjectModalProps> = ({
  open,
  initialFolder,
  hasGitHubAuth,
  onClose,
  onProjectAdded,
}) => {
  const [tab, setTab] = useState<'local' | 'clone'>('local');
  const [folderPath, setFolderPath] = useState<string>('');
  const [needsInit, setNeedsInit] = useState(false);
  const [detectedStacks, setDetectedStacks] = useState<string[]>([]);
  const [repoName, setRepoName] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);
  const [createGitignore, setCreateGitignore] = useState(true);
  const [publishToGitHub, setPublishToGitHub] = useState(true);

  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initialFolder) {
      void inspectFolder(initialFolder);
    } else {
      setFolderPath('');
      setNeedsInit(false);
    }
  }, [open, initialFolder]);

  useEffect(() => {
    if (open && tab === 'clone' && hasGitHubAuth && repos.length === 0) {
      window.gup
        .listGitHubRepos()
        .then(setRepos)
        .catch((err) => setError(err instanceof Error ? err.message : String(err)));
    }
  }, [open, tab, hasGitHubAuth, repos.length]);

  if (!open) return null;

  const inspectFolder = async (chosenPath: string) => {
    setError(null);
    const info = await window.gup.addProjectFolder(chosenPath);
    setFolderPath(info.path);
    setRepoName(info.name.replace(/\s+/g, '-'));
    setDetectedStacks(info.detected.stacks);
    if (info.isGit) {
      onProjectAdded(info.id);
      onClose();
    } else {
      setNeedsInit(true);
    }
  };

  const handlePickFolder = async () => {
    const picked = await window.gup.pickFolder();
    if (picked) {
      await inspectFolder(picked);
    }
  };

  const handleInitWizard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderPath) return;
    setBusy(true);
    setError(null);
    try {
      await window.gup.initAndPublish(
        folderPath,
        repoName.trim() || 'my-project',
        isPrivate,
        createGitignore,
        publishToGitHub && hasGitHubAuth
      );
      onProjectAdded();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleClone = async (repo: GitHubRepo) => {
    const parent = await window.gup.pickFolder();
    if (!parent) return;
    setBusy(true);
    setError(null);
    try {
      const id = await window.gup.cloneRepo(repo.clone_url, parent, repo.name);
      onProjectAdded(id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const filteredRepos = repos.filter((r) =>
    r.full_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-semibold text-sm">Добавить проект</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              onClick={() => setTab('local')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                tab === 'local' ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              Локальная папка
            </button>
            <button
              onClick={() => setTab('clone')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                tab === 'clone' ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              Скачать с GitHub
            </button>
          </div>

          {tab === 'local' ? (
            needsInit ? (
              <form onSubmit={handleInitWizard} className="space-y-4">
                <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                    <Sparkles className="w-4 h-4" />
                    <span>Мастер: превратить папку в проект GitHub</span>
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">{folderPath}</div>
                  {detectedStacks.length > 0 && (
                    <div className="text-[11px] text-indigo-600 dark:text-indigo-400">
                      Определён стек: {detectedStacks.join(', ')}
                    </div>
                  )}
                </div>

                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createGitignore}
                    onChange={(e) => setCreateGitignore(e.target.checked)}
                    className="rounded text-indigo-600"
                  />
                  <span>Автоматически создать .gitignore ({detectedStacks.join(', ')})</span>
                </label>

                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={publishToGitHub}
                    disabled={!hasGitHubAuth}
                    onChange={(e) => setPublishToGitHub(e.target.checked)}
                    className="rounded text-indigo-600"
                  />
                  <span>
                    Создать репозиторий на GitHub и привязать{' '}
                    {!hasGitHubAuth && '(сначала войдите в GitHub)'}
                  </span>
                </label>

                {publishToGitHub && hasGitHubAuth && (
                  <div className="space-y-3 pl-5 border-l-2 border-indigo-200 dark:border-indigo-800">
                    <input
                      type="text"
                      value={repoName}
                      onChange={(e) => setRepoName(e.target.value)}
                      placeholder="Название репозитория"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setIsPrivate(true)}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg border text-xs font-medium cursor-pointer ${
                          isPrivate
                            ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Приватный</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsPrivate(false)}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg border text-xs font-medium cursor-pointer ${
                          !isPrivate
                            ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>Публичный</span>
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Настройка...' : 'Инициализировать и открыть'}
                </button>
              </form>
            ) : (
              <div className="text-center py-6 space-y-3">
                <p className="text-xs text-slate-500">
                  Выберите существующую папку с проектом или перетащите её прямо в окно Gup.
                </p>
                <button
                  onClick={handlePickFolder}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4" />
                  <span>Выбрать папку на компьютере</span>
                </button>
              </div>
            )
          ) : !hasGitHubAuth ? (
            <div className="text-center py-8 text-xs text-slate-500">
              Войдите в аккаунт GitHub (слева внизу), чтобы видеть и скачивать свои репозитории.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Поиск по вашим репозиториям..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                />
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                {filteredRepos.map((repo) => (
                  <div
                    key={repo.id}
                    className="flex items-center justify-between px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="text-xs font-medium truncate flex items-center gap-1.5">
                        {repo.private ? (
                          <Lock className="w-3 h-3 text-amber-500 shrink-0" />
                        ) : (
                          <Globe className="w-3 h-3 text-slate-400 shrink-0" />
                        )}
                        <span className="truncate">{repo.full_name}</span>
                      </div>
                      {repo.description && (
                        <div className="text-[11px] text-slate-400 truncate">{repo.description}</div>
                      )}
                    </div>
                    <button
                      onClick={() => handleClone(repo)}
                      disabled={busy}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-medium shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <CloudDownload className="w-3.5 h-3.5" />
                      <span>Скачать</span>
                    </button>
                  </div>
                ))}
              </div>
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
