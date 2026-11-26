import React from 'react';
import { Rocket, RotateCcw, Sparkles } from 'lucide-react';

interface FooterProps {
  commitMessage: string;
  onChangeMessage: (val: string) => void;
  onGenerateSmartMessage: () => void;
  onSaveAndPush: () => void;
  onPanicUndo: () => void;
  disabled: boolean;
  busy: boolean;
  hasRemote: boolean;
}

export const Footer: React.FC<FooterProps> = ({
  commitMessage,
  onChangeMessage,
  onGenerateSmartMessage,
  onSaveAndPush,
  onPanicUndo,
  disabled,
  busy,
  hasRemote,
}) => {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !disabled && !busy) {
      e.preventDefault();
      onSaveAndPush();
    }
  };

  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-3.5 flex items-center gap-3 shrink-0">
      <div className="flex-1 relative flex items-center">
        <input
          type="text"
          value={commitMessage}
          onChange={(e) => onChangeMessage(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled || busy}
          placeholder="Что было сделано? (необязательно)"
          className="w-full pl-3.5 pr-10 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition disabled:opacity-50"
        />
        <button
          type="button"
          onClick={onGenerateSmartMessage}
          disabled={disabled || busy}
          title="Сгенерировать описание изменений автоматически"
          className="absolute right-2 p-1.5 rounded-lg text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/50 transition cursor-pointer disabled:opacity-40"
        >
          <Sparkles className="w-4 h-4" />
        </button>
      </div>

      <button
        type="button"
        onClick={onPanicUndo}
        disabled={disabled || busy}
        title="Паника: отменить последнее локальное сохранение (файлы на диске останутся)"
        className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-medium transition cursor-pointer disabled:opacity-40"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span className="hidden md:inline">Отменить последнее</span>
      </button>

      <button
        type="button"
        onClick={onSaveAndPush}
        disabled={disabled || busy}
        title="Ctrl + Enter"
        className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-xs font-semibold shadow-md shadow-indigo-500/20 transition cursor-pointer disabled:opacity-50"
      >
        <Rocket className="w-4 h-4" />
        <span>
          {busy
            ? 'Выполняется...'
            : hasRemote
              ? 'Сохранить и отправить на GitHub'
              : 'Зафиксировать изменения'}
        </span>
      </button>
    </footer>
  );
};
