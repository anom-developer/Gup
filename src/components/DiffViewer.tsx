import React from 'react';
import { AlertCircle, Check, FileCode2 } from 'lucide-react';
import type { ChangedFile, ConflictVersions, DiffLine } from '../types';

interface DiffViewerProps {
  file?: ChangedFile;
  lines: DiffLine[];
  conflictVersions?: ConflictVersions;
  onResolveConflict: (filePath: string, choice: 'ours' | 'theirs') => void;
}

export const DiffViewer: React.FC<DiffViewerProps> = ({
  file,
  lines,
  conflictVersions,
  onResolveConflict,
}) => {
  if (!file) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-slate-400 bg-slate-50/50 dark:bg-slate-950/50 p-6">
        <FileCode2 className="w-10 h-10 mb-2 opacity-40" />
        <p className="text-xs">Выберите файл слева, чтобы посмотреть изменения</p>
      </div>
    );
  }

  if (file.kind === 'conflict' && conflictVersions) {
    return (
      <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-950 overflow-hidden">
        <div className="px-4 py-3 bg-rose-50 dark:bg-rose-950/40 border-b border-rose-200 dark:border-rose-900 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <div>
              <div className="text-xs font-semibold">
                Конфликт версий в файле {file.path}
              </div>
              <div className="text-[11px] opacity-80">
                Выберите, какой вариант сохранить — без ручного редактирования маркеров
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => onResolveConflict(file.path, 'ours')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Оставить мою версию</span>
            </button>
            <button
              onClick={() => onResolveConflict(file.path, 'theirs')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Взять версию с GitHub</span>
            </button>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-2 divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden">
          <div className="flex flex-col overflow-hidden">
            <div className="px-3 py-1.5 text-[11px] font-semibold bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 border-b border-slate-200 dark:border-slate-800">
              Моя локальная версия
            </div>
            <pre className="flex-1 overflow-auto p-3 text-xs font-mono leading-relaxed text-slate-800 dark:text-slate-200">
              {conflictVersions.ours}
            </pre>
          </div>
          <div className="flex flex-col overflow-hidden">
            <div className="px-3 py-1.5 text-[11px] font-semibold bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-b border-slate-200 dark:border-slate-800">
              Версия с GitHub
            </div>
            <pre className="flex-1 overflow-auto p-3 text-xs font-mono leading-relaxed text-slate-800 dark:text-slate-200">
              {conflictVersions.theirs}
            </pre>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-slate-50/60 dark:bg-slate-950 overflow-hidden">
      <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex items-center justify-between">
        <span className="text-xs font-mono font-medium text-slate-700 dark:text-slate-300 truncate">
          {file.path}
        </span>
        <span className="text-[11px] text-slate-400">Предпросмотр изменений</span>
      </div>

      <div className="flex-1 overflow-auto font-mono text-xs leading-5">
        {lines.map((line, idx) => {
          if (line.type === 'hunk') {
            return (
              <div
                key={idx}
                className="px-4 py-1 bg-slate-200/60 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 text-[11px] select-none"
              >
                {line.content}
              </div>
            );
          }

          const rowCls =
            line.type === 'add'
              ? 'bg-emerald-500/15 text-emerald-900 dark:text-emerald-200'
              : line.type === 'del'
                ? 'bg-rose-500/15 text-rose-900 dark:text-rose-200'
                : 'text-slate-700 dark:text-slate-300';

          const sign = line.type === 'add' ? '+' : line.type === 'del' ? '-' : ' ';

          return (
            <div key={idx} className={`flex px-2 ${rowCls}`}>
              <span className="w-10 shrink-0 text-right pr-2 text-slate-400 select-none text-[11px]">
                {line.oldLine ?? ''}
              </span>
              <span className="w-10 shrink-0 text-right pr-2 text-slate-400 select-none text-[11px]">
                {line.newLine ?? ''}
              </span>
              <span className="w-4 shrink-0 select-none opacity-70">{sign}</span>
              <span className="whitespace-pre-wrap break-all">{line.content}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
