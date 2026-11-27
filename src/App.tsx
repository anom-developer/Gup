import React, { useCallback, useEffect, useState } from 'react';
import { AddProjectModal } from './components/AddProjectModal';
import { DiffViewer } from './components/DiffViewer';
import { FileList } from './components/FileList';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LargeFileModal } from './components/LargeFileModal';
import { OnboardingModal } from './components/OnboardingModal';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { TimeMachineModal } from './components/TimeMachineModal';
import type {
  AppSettings,
  BranchInfo,
  ChangedFile,
  ConflictVersions,
  DiffLine,
  EnvironmentStatus,
  ProjectSummary,
  ThemeMode,
} from './types';

export function App() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [activeId, setActiveId] = useState<string | undefined>(undefined);
  const [settings, setSettings] = useState<AppSettings>({ theme: 'system' });
  const [env, setEnv] = useState<EnvironmentStatus | null>(null);

  const [changedFiles, setChangedFiles] = useState<ChangedFile[]>([]);
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [activeFile, setActiveFile] = useState<string | undefined>(undefined);
  const [diffLines, setDiffLines] = useState<DiffLine[]>([]);
  const [conflictVersions, setConflictVersions] = useState<ConflictVersions | undefined>(undefined);
  const [branches, setBranches] = useState<BranchInfo>({
    current: 'main',
    branches: ['main'],
    mainBranch: 'main',
  });

  const [commitMessage, setCommitMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Modals
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showAddProject, setShowAddProject] = useState(false);
  const [droppedFolder, setDroppedFolder] = useState<string | null>(null);
  const [showTimeMachine, setShowTimeMachine] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [largeFilesWarning, setLargeFilesWarning] = useState<ChangedFile[]>([]);

  const showToast = useCallback((text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4500);
  }, []);

  // Apply theme class to <html>
  useEffect(() => {
    const apply = (theme: ThemeMode) => {
      const root = document.documentElement;
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
      root.classList.toggle('dark', isDark);
    };
    apply(settings.theme);
  }, [settings.theme]);

  const activeProject = projects.find((p) => p.id === activeId);

  const loadWorkspaceData = useCallback(async (projectPath: string) => {
    const [files, branchInfo] = await Promise.all([
      window.gup.getChangedFiles(projectPath),
      window.gup.getBranches(projectPath),
    ]);
    setChangedFiles(files);
    setSelectedPaths(new Set(files.map((f) => f.path)));
    setBranches(branchInfo);

    if (files.length > 0) {
      const first = files[0];
      setActiveFile(first.path);
      if (first.kind === 'conflict') {
        const cv = await window.gup.getConflictVersions(projectPath, first.path);
        setConflictVersions(cv);
        setDiffLines([]);
      } else {
        setConflictVersions(undefined);
        const diff = await window.gup.getFileDiff(projectPath, first.path);
        setDiffLines(diff);
      }
    } else {
      setActiveFile(undefined);
      setDiffLines([]);
      setConflictVersions(undefined);
    }
  }, []);

  const refreshAll = useCallback(
    async (fetchRemote = false) => {
      const [list, savedActiveId, currentSettings, envInfo] = await Promise.all([
        window.gup.listProjects(fetchRemote),
        window.gup.getActiveProjectId(),
        window.gup.getSettings(),
        window.gup.checkEnvironment(),
      ]);
      setProjects(list);
      setSettings(currentSettings);
      setEnv(envInfo);

      const nextActive = list.find((p) => p.id === savedActiveId)?.id ?? list[0]?.id;
      setActiveId(nextActive);

      const targetProj = list.find((p) => p.id === nextActive);
      if (targetProj) {
        await loadWorkspaceData(targetProj.path);
      } else {
        setChangedFiles([]);
        setActiveFile(undefined);
        setDiffLines([]);
      }

      if (!envInfo.gitInstalled) {
        setShowOnboarding(true);
      }
    },
    [loadWorkspaceData]
  );

  useEffect(() => {
    void refreshAll(false);
    const unsub = window.gup.onRefreshRequested(() => {
      void refreshAll(false);
    });
    return unsub;
  }, [refreshAll]);

  const handleSelectProject = async (id: string) => {
    setActiveId(id);
    await window.gup.setActiveProjectId(id);
    const proj = projects.find((p) => p.id === id);
    if (proj) {
      await loadWorkspaceData(proj.path);
    }
  };

  const handleSelectFile = async (filePath: string) => {
    if (!activeProject) return;
    setActiveFile(filePath);
    const fileObj = changedFiles.find((f) => f.path === filePath);
    if (fileObj?.kind === 'conflict') {
      const cv = await window.gup.getConflictVersions(activeProject.path, filePath);
      setConflictVersions(cv);
      setDiffLines([]);
    } else {
      setConflictVersions(undefined);
      const diff = await window.gup.getFileDiff(activeProject.path, filePath);
      setDiffLines(diff);
    }
  };

  const handleToggleFile = (filePath: string) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(filePath)) next.delete(filePath);
      else next.add(filePath);
      return next;
    });
  };

  const handleToggleAll = () => {
    if (selectedPaths.size === changedFiles.length) {
      setSelectedPaths(new Set());
    } else {
      setSelectedPaths(new Set(changedFiles.map((f) => f.path)));
    }
  };

  const handleGenerateSmartMsg = async () => {
    if (!activeProject) return;
    const msg = await window.gup.generateSmartCommitMsg(activeProject.path);
    setCommitMessage(msg);
  };

  const handleSaveAndPush = async () => {
    if (!activeProject) return;
    setBusy(true);
    try {
      const res = await window.gup.saveAndPush(
        activeProject.path,
        Array.from(selectedPaths),
        commitMessage
      );
      if (res.largeFiles && res.largeFiles.length > 0) {
        setLargeFilesWarning(res.largeFiles);
      } else if (!res.ok) {
        showToast(res.message, 'err');
      } else {
        setCommitMessage('');
        showToast(res.message, 'ok');
      }
      await refreshAll(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), 'err');
    } finally {
      setBusy(false);
    }
  };

  const handlePullUpdates = async () => {
    if (!activeProject) return;
    setBusy(true);
    try {
      const res = await window.gup.pullUpdates(activeProject.path);
      showToast(res.message, res.ok ? 'ok' : 'err');
      await refreshAll(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), 'err');
    } finally {
      setBusy(false);
    }
  };

  const handlePanicUndo = async () => {
    if (!activeProject) return;
    setBusy(true);
    try {
      await window.gup.panicUndo(activeProject.path);
      showToast('Последний коммит отменён, все ваши файлы сохранены на диске.');
      await refreshAll(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const legacyPath = (file as File & { path?: string }).path;
    const resolvedPath =
      typeof window.gup.getPathForFile === 'function'
        ? window.gup.getPathForFile(file) || legacyPath
        : legacyPath;
    if (resolvedPath) {
      setDroppedFolder(resolvedPath);
      setShowAddProject(true);
    }
  };

  const activeFileObj = changedFiles.find((f) => f.path === activeFile);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className="h-screen w-screen flex overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 relative"
    >
      {isDragging && (
        <div className="absolute inset-0 z-40 bg-indigo-600/20 backdrop-blur-xs border-4 border-dashed border-indigo-500 flex items-center justify-center pointer-events-none">
          <div className="px-6 py-4 rounded-2xl bg-white dark:bg-slate-900 shadow-xl text-sm font-semibold">
            Отпустите папку, чтобы добавить проект в Gup
          </div>
        </div>
      )}

      <Sidebar
        projects={projects}
        activeId={activeId}
        user={settings.githubUser}
        onSelectProject={handleSelectProject}
        onRemoveProject={async (id) => {
          await window.gup.removeProject(id);
          await refreshAll(false);
        }}
        onOpenAddProject={() => {
          setDroppedFolder(null);
          setShowAddProject(true);
        }}
        onOpenSettings={() => setShowSettings(true)}
        onOpenOnboarding={() => setShowOnboarding(true)}
      />

      <main className="flex-1 flex flex-col min-w-0 h-full">
        <Header
          project={activeProject}
          branches={branches}
          busy={busy}
          onOpenExplorer={() => activeProject && window.gup.openInExplorer(activeProject.path)}
          onOpenVsCode={() => activeProject && window.gup.openInVsCode(activeProject.path)}
          onSwitchBranch={async (branch) => {
            if (!activeProject) return;
            setBusy(true);
            try {
              await window.gup.switchBranch(activeProject.path, branch);
              await refreshAll(false);
              showToast(`Переключено на ветку «${branch}»`);
            } finally {
              setBusy(false);
            }
          }}
          onCreateBranch={async (name) => {
            if (!activeProject) return;
            setBusy(true);
            try {
              await window.gup.createExperimentBranch(activeProject.path, name);
              await refreshAll(false);
              showToast(`Создана ветка для экспериментов «${name}»`);
            } finally {
              setBusy(false);
            }
          }}
          onMergeToMain={async () => {
            if (!activeProject) return;
            setBusy(true);
            try {
              const res = await window.gup.mergeIntoMain(activeProject.path);
              showToast(res.message, res.ok ? 'ok' : 'err');
              await refreshAll(false);
            } finally {
              setBusy(false);
            }
          }}
          onOpenTimeMachine={() => setShowTimeMachine(true)}
          onPullUpdates={handlePullUpdates}
          onRefresh={() => void refreshAll(true)}
        />

        <div className="flex-1 flex min-h-0">
          <FileList
            files={changedFiles}
            selectedPaths={selectedPaths}
            activeFile={activeFile}
            onToggleFile={handleToggleFile}
            onToggleAll={handleToggleAll}
            onSelectFile={handleSelectFile}
          />
          <DiffViewer
            file={activeFileObj}
            lines={diffLines}
            conflictVersions={conflictVersions}
            onResolveConflict={async (filePath, choice) => {
              if (!activeProject) return;
              await window.gup.resolveConflict(activeProject.path, filePath, choice);
              showToast(
                choice === 'ours'
                  ? `Оставлена ваша версия файла ${filePath}`
                  : `Принята версия с GitHub для ${filePath}`
              );
              await refreshAll(false);
            }}
          />
        </div>

        <Footer
          commitMessage={commitMessage}
          onChangeMessage={setCommitMessage}
          onGenerateSmartMessage={handleGenerateSmartMsg}
          onSaveAndPush={handleSaveAndPush}
          onPanicUndo={handlePanicUndo}
          disabled={!activeProject}
          busy={busy}
          hasRemote={Boolean(activeProject?.hasRemote)}
        />
      </main>

      {toast && (
        <div
          className={`fixed bottom-20 right-6 z-50 px-4 py-2.5 rounded-xl shadow-lg text-xs font-medium text-white transition ${
            toast.type === 'err' ? 'bg-rose-600' : 'bg-slate-900 dark:bg-indigo-600'
          }`}
        >
          {toast.text}
        </div>
      )}

      <OnboardingModal
        open={showOnboarding}
        env={env}
        user={settings.githubUser}
        onClose={() => setShowOnboarding(false)}
        onSuccess={async (user) => {
          setSettings((s) => ({ ...s, githubUser: user }));
          showToast(`Добро пожаловать, ${user.name || user.login}!`);
          await refreshAll(false);
        }}
        onLogout={async () => {
          await window.gup.logoutGitHub();
          setSettings((s) => ({ ...s, githubUser: undefined, githubToken: undefined }));
        }}
        onRefreshEnv={() => void refreshAll(false)}
      />

      <AddProjectModal
        open={showAddProject}
        initialFolder={droppedFolder}
        hasGitHubAuth={Boolean(settings.githubUser)}
        onClose={() => {
          setShowAddProject(false);
          setDroppedFolder(null);
        }}
        onProjectAdded={() => void refreshAll(false)}
      />

      <TimeMachineModal
        open={showTimeMachine}
        folderPath={activeProject?.path}
        onClose={() => setShowTimeMachine(false)}
        onActionDone={(msg) => {
          showToast(msg);
          void refreshAll(false);
        }}
      />

      <LargeFileModal
        files={largeFilesWarning}
        onAddToGitignore={async (filePath) => {
          if (!activeProject) return;
          await window.gup.addToGitignore(activeProject.path, filePath);
          setLargeFilesWarning((prev) => prev.filter((f) => f.path !== filePath));
          await refreshAll(false);
          showToast(`${filePath} добавлен в .gitignore`);
        }}
        onEnableLfs={async (filePath) => {
          if (!activeProject) return;
          await window.gup.enableGitLfs(activeProject.path, filePath);
          setLargeFilesWarning((prev) => prev.filter((f) => f.path !== filePath));
          await refreshAll(false);
          showToast(`Git LFS подключен для ${filePath}`);
        }}
        onClose={() => setLargeFilesWarning([])}
      />

      <SettingsModal
        open={showSettings}
        settings={settings}
        env={env}
        activeProjectPath={activeProject?.path}
        onClose={() => setShowSettings(false)}
        onChangeTheme={async (theme) => {
          const updated = await window.gup.updateSettings({ theme });
          setSettings(updated);
        }}
        onSaveGitIdentity={async (name, email) => {
          await window.gup.configureGit(name, email);
          await refreshAll(false);
        }}
        onInstallContextMenu={() => window.gup.installContextMenu()}
        onForcePush={async () => {
          if (!activeProject) return;
          await window.gup.forcePushWithLease(activeProject.path);
          await refreshAll(false);
        }}
      />
    </div>
  );
}

export default App;
