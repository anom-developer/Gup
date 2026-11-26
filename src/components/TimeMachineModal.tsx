import React, { useEffect, useState } from 'react';
import { Clock, Eye, RotateCcw, X } from 'lucide-react';
import type { CommitEntry } from '../types';

interface TimeMachineModalProps {
  open: boolean;
  folderPath?: string;
  onClose: () => void;
  onActionDone: (msg: string) => void;
}

export const TimeMachineModal: React.FC<TimeMachineModalProps> = ({
  open,
  folderPath,
  onClose,
  onActionDone,
}) => {
  const [commits, setCommits] = useState<CommitEntry[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open && folderPath) {
      window.gup.getHistory(folderPath).then(setCommits).catch(() => setCommits([]));
    }
  }, [open, folderPath]);

  if (!open || !folderPath) return null;

  const handlePreview = async (hash: string) => {
    setBusy(true);
    try {
      await window.gup.previewCommit(folderPath, hash);
      onActionDone(`Открыто состояние проекта на момент ${hash.slice(0, 7)}`);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleRevert = async (hash: string) => {
    setBusy(true);
    try {
      await window.gup.revertToCommit(folderPath, hash);
      onActionDone(`Проект безопасно возвращён к точке ${hash.slice(0, 7)} (создан новый коммит)`);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-500" />
            <h2 className="font-semibold text-sm">Машина времени — история сохранений</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {commits.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-400">
              В этом проекте ещё нет сохранённых версий.
            </div>
          ) : (
            commits.map((c, idx) => (
              <div
                key={c.hash}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 transition flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold truncate">{c.message}</span>
                    {idx === 0 && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-medium">
                        Текущая
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-2">
                    <span className="font-mono">{c.shortHash}</span>
                    <span>•</span>
                    <span>{c.author}</span>
                    <span>•</span>
                    <span title={c.date}>{c.relativeDate}</span>
                  </div>
                </div>

                {idx > 0 && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => handlePreview(c.hash)}
                      disabled={busy}
                      title="Временный просмотр старой версии файлов"
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Посмотреть</span>
                    </button>
                    <button
                      onClick={() => handleRevert(c.hash)}
                      disabled={busy}
                      title="Безопасно вернуть проект к этой точке (создаёт новый коммит)"
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-medium cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Вернуть к этой точке</span>
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
