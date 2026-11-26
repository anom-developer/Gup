import React from 'react';
import { AlertTriangle, FileX, HardDrive, X } from 'lucide-react';
import type { ChangedFile } from '../types';

interface LargeFileModalProps {
  files: ChangedFile[];
  onAddToGitignore: (filePath: string) => void;
  onEnableLfs: (filePath: string) => void;
  onClose: () => void;
}

export const LargeFileModal: React.FC<LargeFileModalProps> = ({
  files,
  onAddToGitignore,
  onEnableLfs,
  onClose,
}) => {
  if (files.length === 0) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-amber-50/70 dark:bg-amber-950/30">
          <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4" />
            <h2 className="font-semibold text-sm">Обнаружены большие файлы (&gt;50 МБ)</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            GitHub ограничивает размер одного файла до 100 МБ и предупреждает при превышении 50 МБ.
            Выберите действие для каждого файла перед отправкой:
          </p>

          <div className="space-y-2.5">
            {files.map((f) => (
              <div
                key={f.path}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium truncate">{f.path}</div>
                  <div className="text-[11px] text-slate-400">
                    {(f.sizeBytes / (1024 * 1024)).toFixed(1)} МБ
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => onAddToGitignore(f.path)}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium cursor-pointer"
                  >
                    <FileX className="w-3.5 h-3.5" />
                    <span>В .gitignore</span>
                  </button>
                  <button
                    onClick={() => onEnableLfs(f.path)}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-medium cursor-pointer"
                  >
                    <HardDrive className="w-3.5 h-3.5" />
                    <span>Git LFS</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
