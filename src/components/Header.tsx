import React, { useState } from 'react';
import {
  CloudDownload,
  Code2,
  FolderOpen,
  GitBranch,
  GitMerge,
  History,
  Plus,
  RefreshCw,
} from 'lucide-react';
import type { BranchInfo, ProjectSummary } from '../types';

interface HeaderProps {
  project?: ProjectSummary;
  branches: BranchInfo;
  busy: boolean;
  onOpenExplorer: () => void;
  onOpenVsCode: () => void;
  onSwitchBranch: (branch: string) => void;
  onCreateBranch: (name: string) => void;
  onMergeToMain: () => void;
  onOpenTimeMachine: () => void;
  onPullUpdates: () => void;
  onRefresh: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  project,
  branches,
  busy,
  onOpenExplorer,
  onOpenVsCode,
  onSwitchBranch,
  onCreateBranch,
  onMergeToMain,
  onOpenTimeMachine,
  onPullUpdates,
  onRefresh,
}) => {
  const [creatingBranch, setCreatingBranch] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');

  if (!project) {
    return (
      <header className="h-14 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 flex items-center justify-between">
        <span className="text-sm text-slate-500 dark:text-slate-400">
          Выберите или перетащите папку проекта для начала работы
        </span>
      </header>
    );
  }

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newBranchName.trim()) {
      onCreateBranch(newBranchName.trim());
      setNewBranchName('');
      setCreatingBranch(false);
    }
  };

  return (
    <header className="h-14 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 flex items-center justify-between gap-4 shrink-0">
      {/* Left: Project Name & Quick Open */}
      <div className="flex items-center gap-2.5 min-w-0">
        <h1 className="font-semibold text-sm truncate">{project.name}</h1>
        <button
          onClick={onOpenExplorer}
          title="Открыть папку в Проводнике"
          className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition cursor-pointer"
        >
          <FolderOpen className="w-4 h-4" />
        </button>
        <button
          onClick={onOpenVsCode}
          title="Открыть в VS Code"
          className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition cursor-pointer"
        >
          <Code2 className="w-4 h-4" />
        </button>
        <button
          onClick={onRefresh}
          disabled={busy}
          title="Обновить статус"
          className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Right: Branches, Time Machine, Pull */}
      <div className="flex items-center gap-2">
        {creatingBranch ? (
          <form onSubmit={handleCreateSubmit} className="flex items-center gap-1.5">
            <input
              autoFocus
              value={newBranchName}
              onChange={(e) => setNewBranchName(e.target.value)}
              placeholder="experiment-1"
              className="px-2.5 py-1 text-xs rounded-md border border-indigo-400 bg-slate-50 dark:bg-slate-800 outline-none w-32"
            />
            <button
              type="submit"
              className="px-2.5 py-1 text-xs rounded-md bg-indigo-600 text-white font-medium hover:bg-indigo-700 cursor-pointer"
            >
              Создать
            </button>
            <button
              type="button"
              onClick={() => setCreatingBranch(false)}
              className="px-2 py-1 text-xs rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Отмена
            </button>
          </form>
        ) : (
          <>
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-lg px-2 py-1">
              <GitBranch className="w-3.5 h-3.5 text-slate-500" />
              <select
                value={branches.current}
                onChange={(e) => onSwitchBranch(e.target.value)}
                disabled={busy}
                className="bg-transparent text-xs font-medium outline-none cursor-pointer pr-1"
                title="Переключить ветку"
              >
                {branches.branches.map((b) => (
                  <option key={b} value={b} className="bg-white dark:bg-slate-900">
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={() => setCreatingBranch(true)}
              disabled={busy}
              title="Создать копию для экспериментов (новую ветку)"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Новая ветка</span>
            </button>

            {branches.current !== branches.mainBranch && (
              <button
                onClick={onMergeToMain}
                disabled={busy}
                title={`Объединить с основной веткой (${branches.mainBranch})`}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800 hover:bg-violet-100 text-xs font-medium transition cursor-pointer"
              >
                <GitMerge className="w-3.5 h-3.5" />
                <span>В {branches.mainBranch}</span>
              </button>
            )}
          </>
        )}

        <button
          onClick={onOpenTimeMachine}
          disabled={busy}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition cursor-pointer"
          title="Машина времени — история изменений"
        >
          <History className="w-3.5 h-3.5" />
          <span>История</span>
        </button>

        {project.hasRemote && (
          <button
            onClick={onPullUpdates}
            disabled={busy}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              project.behind > 0
                ? 'bg-sky-500 hover:bg-sky-600 text-white shadow-sm animate-pulse'
                : 'border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
            title="Скачать обновления с GitHub"
          >
            <CloudDownload className="w-3.5 h-3.5" />
            <span>
              {project.behind > 0
                ? `Скачать обновления (${project.behind})`
                : 'Синхронизировать'}
            </span>
          </button>
        )}
      </div>
    </header>
  );
};
