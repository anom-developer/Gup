import React from 'react';
import { FolderPlus, Settings, Trash2, User } from 'lucide-react';
import type { GitHubUser, ProjectSummary } from '../types';

interface SidebarProps {
  projects: ProjectSummary[];
  activeId?: string;
  user?: GitHubUser;
  onSelectProject: (id: string) => void;
  onRemoveProject: (id: string) => void;
  onOpenAddProject: () => void;
  onOpenSettings: () => void;
  onOpenOnboarding: () => void;
}

const STATUS_DOT: Record<ProjectSummary['status'], { color: string; title: string }> = {
  synced: { color: 'bg-emerald-500', title: 'Синхронизировано' },
  dirty: { color: 'bg-amber-400', title: 'Есть несохранённые изменения' },
  behind: { color: 'bg-sky-500', title: 'Есть обновления на GitHub' },
  conflict: { color: 'bg-rose-500', title: 'Конфликт' },
  error: { color: 'bg-rose-500', title: 'Ошибка' },
};

export const Sidebar: React.FC<SidebarProps> = ({
  projects,
  activeId,
  user,
  onSelectProject,
  onRemoveProject,
  onOpenAddProject,
  onOpenSettings,
  onOpenOnboarding,
}) => {
  return (
    <aside className="w-[240px] shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col h-full select-none">
      {/* Brand + Add button */}
      <div className="p-3.5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2.5 mb-3 px-1">
          <svg
            width="28"
            height="28"
            viewBox="0 0 256 256"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-7 h-7 shrink-0 rounded-lg shadow-sm"
          >
            <defs>
              <linearGradient id="gupSidebarBg" x1="0" y1="0" x2="256" y2="256" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#4F46E5" />
                <stop offset="100%" stopColor="#7C3AED" />
              </linearGradient>
              <linearGradient id="gupSidebarArrow" x1="128" y1="52" x2="128" y2="204" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor="#E0E7FF" />
              </linearGradient>
            </defs>
            <rect width="256" height="256" rx="56" fill="url(#gupSidebarBg)" />
            <path
              d="M128 54L184 114H148V186C148 194.837 140.837 202 132 202H124C115.163 202 108 194.837 108 186V114H72L128 54Z"
              fill="url(#gupSidebarArrow)"
            />
            <circle cx="188" cy="184" r="22" fill="#10B981" stroke="#FFFFFF" strokeWidth="8" />
          </svg>
          <div>
            <div className="font-bold text-sm leading-tight tracking-tight">Gup</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
              Git Up
            </div>
          </div>
        </div>

        <button
          onClick={onOpenAddProject}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-xs font-semibold transition shadow-sm cursor-pointer"
        >
          <FolderPlus className="w-4 h-4" />
          <span>+ Добавить проект</span>
        </button>
      </div>

      {/* Project List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {projects.length === 0 ? (
          <div className="text-center px-3 py-8 text-xs text-slate-400 dark:text-slate-500">
            Перетащите папку с проектом сюда или нажмите «+ Добавить проект»
          </div>
        ) : (
          projects.map((p) => {
            const isActive = p.id === activeId;
            const dot = STATUS_DOT[p.status];
            return (
              <div
                key={p.id}
                onClick={() => onSelectProject(p.id)}
                className={`group flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer transition ${
                  isActive
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-medium'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${dot.color}`}
                    title={dot.title}
                  />
                  <div className="min-w-0">
                    <div className="text-xs truncate">{p.name}</div>
                    <div className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                      {p.status === 'dirty' && p.changedCount > 0
                        ? `${p.changedCount} изм.`
                        : p.status === 'behind'
                          ? `↓ ${p.behind} обновл.`
                          : p.branch}
                    </div>
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveProject(p.id);
                  }}
                  title="Убрать из списка"
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-rose-500 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Profile + Settings */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <button
          onClick={onOpenOnboarding}
          className="flex items-center gap-2 min-w-0 flex-1 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition text-left cursor-pointer"
          title={user ? `GitHub: @${user.login}` : 'Войти в GitHub'}
        >
          {user?.avatar_url ? (
            <img
              src={user.avatar_url}
              alt={user.login}
              className="w-7 h-7 rounded-full border border-slate-200 dark:border-slate-700 shrink-0"
            />
          ) : (
            <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-500 shrink-0">
              <User className="w-4 h-4" />
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-medium truncate">
              {user ? user.name || user.login : 'Войти в GitHub'}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {user ? `@${user.login}` : 'Не подключен'}
            </div>
          </div>
        </button>

        <button
          onClick={onOpenSettings}
          className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition cursor-pointer"
          title="Настройки"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
};
