import React from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { ChangedFile, FileChangeKind } from '../types';

interface FileListProps {
  files: ChangedFile[];
  selectedPaths: Set<string>;
  activeFile?: string;
  onToggleFile: (path: string) => void;
  onToggleAll: () => void;
  onSelectFile: (path: string) => void;
}

const KIND_BADGE: Record<FileChangeKind, { label: string; cls: string }> = {
  added: {
    label: 'Новый',
    cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
  },
  modified: {
    label: 'Изменён',
    cls: 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300',
  },
  deleted: {
    label: 'Удалён',
    cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
  },
  renamed: {
    label: 'Переименован',
    cls: 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300',
  },
  conflict: {
    label: 'Конфликт',
    cls: 'bg-rose-600 text-white',
  },
};

export const FileList: React.FC<FileListProps> = ({
  files,
  selectedPaths,
  activeFile,
  onToggleFile,
  onToggleAll,
  onSelectFile,
}) => {
  const allSelected = files.length > 0 && selectedPaths.size === files.length;

  return (
    <div className="w-[340px] shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex flex-col h-full">
      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={onToggleAll}
            disabled={files.length === 0}
            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>Изменённые файлы ({files.length})</span>
        </label>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
        {files.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12 text-slate-400">
            <CheckCircle2 className="w-10 h-10 text-emerald-500/80 mb-2.5" />
            <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Всё синхронизировано
            </div>
            <div className="text-xs mt-1">
              Нет несохранённых изменений в рабочей папке.
            </div>
          </div>
        ) : (
          files.map((file) => {
            const badge = KIND_BADGE[file.kind];
            const isActive = file.path === activeFile;
            const isChecked = selectedPaths.has(file.path);

            return (
              <div
                key={file.path}
                onClick={() => onSelectFile(file.path)}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 cursor-pointer transition ${
                  isActive
                    ? 'bg-indigo-50/80 dark:bg-indigo-950/40'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={(e) => {
                      e.stopPropagation();
                      onToggleFile(file.path);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate text-slate-800 dark:text-slate-200">
                      {file.path}
                    </div>
                    {file.isLarge && (
                      <div className="flex items-center gap-1 text-[10px] text-rose-500 font-medium mt-0.5">
                        <AlertTriangle className="w-3 h-3" />
                        <span>Файл &gt; 50 МБ</span>
                      </div>
                    )}
                  </div>
                </div>

                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${badge.cls}`}
                >
                  {badge.label}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
