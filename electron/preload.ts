import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type {
  AppSettings,
  BranchInfo,
  ChangedFile,
  CommitEntry,
  ConflictVersions,
  DeviceCodeResponse,
  DiffLine,
  EnvironmentStatus,
  GitHubRepo,
  GitHubUser,
  ProjectSummary,
  PushResult,
} from '../src/types';

const gupApi = {
  checkEnvironment: (): Promise<EnvironmentStatus> => ipcRenderer.invoke('gup:check-env'),
  configureGit: (name: string, email: string): Promise<void> =>
    ipcRenderer.invoke('gup:configure-git', name, email),
  openExternal: (url: string): Promise<void> => ipcRenderer.invoke('gup:open-external', url),

  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke('gup:get-settings'),
  updateSettings: (patch: Partial<AppSettings>): Promise<AppSettings> =>
    ipcRenderer.invoke('gup:update-settings', patch),

  requestDeviceCode: (clientId?: string): Promise<DeviceCodeResponse> =>
    ipcRenderer.invoke('gup:gh-device-code', clientId),
  pollDeviceToken: (deviceCode: string, clientId?: string) =>
    ipcRenderer.invoke('gup:gh-poll-token', deviceCode, clientId),
  loginWithToken: (token: string): Promise<GitHubUser> =>
    ipcRenderer.invoke('gup:gh-login-token', token),
  loginWithSystemGit: (): Promise<GitHubUser> =>
    ipcRenderer.invoke('gup:gh-login-system-git'),
  logoutGitHub: (): Promise<void> => ipcRenderer.invoke('gup:gh-logout'),
  setupSshKey: (): Promise<string> => ipcRenderer.invoke('gup:gh-setup-ssh'),
  listGitHubRepos: (): Promise<GitHubRepo[]> => ipcRenderer.invoke('gup:gh-list-repos'),
  createGitHubRepo: (name: string, isPrivate: boolean, description?: string): Promise<GitHubRepo> =>
    ipcRenderer.invoke('gup:gh-create-repo', name, isPrivate, description),

  listProjects: (fetchRemote = false): Promise<ProjectSummary[]> =>
    ipcRenderer.invoke('gup:list-projects', fetchRemote),
  getActiveProjectId: (): Promise<string | undefined> =>
    ipcRenderer.invoke('gup:get-active-project-id'),
  setActiveProjectId: (id?: string): Promise<void> =>
    ipcRenderer.invoke('gup:set-active-project-id', id),
  pickFolder: (): Promise<string | null> => ipcRenderer.invoke('gup:pick-folder'),
  addProjectFolder: (folderPath: string) =>
    ipcRenderer.invoke('gup:add-project-folder', folderPath),
  removeProject: (id: string) => ipcRenderer.invoke('gup:remove-project', id),
  initAndPublish: (
    folderPath: string,
    repoName: string,
    isPrivate: boolean,
    createGitignore: boolean,
    publishToGitHub: boolean
  ): Promise<{ stacks: string[] }> =>
    ipcRenderer.invoke(
      'gup:init-and-publish',
      folderPath,
      repoName,
      isPrivate,
      createGitignore,
      publishToGitHub
    ),
  cloneRepo: (cloneUrl: string, targetParentDir: string, repoName: string): Promise<string> =>
    ipcRenderer.invoke('gup:clone-repo', cloneUrl, targetParentDir, repoName),

  getChangedFiles: (folderPath: string): Promise<ChangedFile[]> =>
    ipcRenderer.invoke('gup:get-changed-files', folderPath),
  getFileDiff: (folderPath: string, filePath: string): Promise<DiffLine[]> =>
    ipcRenderer.invoke('gup:get-file-diff', folderPath, filePath),
  generateSmartCommitMsg: (folderPath: string): Promise<string> =>
    ipcRenderer.invoke('gup:smart-commit-msg', folderPath),
  saveAndPush: (
    folderPath: string,
    selectedFiles: string[],
    commitMessage: string
  ): Promise<PushResult> =>
    ipcRenderer.invoke('gup:save-and-push', folderPath, selectedFiles, commitMessage),
  pullUpdates: (folderPath: string): Promise<PushResult> =>
    ipcRenderer.invoke('gup:pull-updates', folderPath),

  getHistory: (folderPath: string): Promise<CommitEntry[]> =>
    ipcRenderer.invoke('gup:get-history', folderPath),
  previewCommit: (folderPath: string, hash: string): Promise<void> =>
    ipcRenderer.invoke('gup:preview-commit', folderPath, hash),
  revertToCommit: (folderPath: string, hash: string): Promise<void> =>
    ipcRenderer.invoke('gup:revert-to-commit', folderPath, hash),

  getBranches: (folderPath: string): Promise<BranchInfo> =>
    ipcRenderer.invoke('gup:get-branches', folderPath),
  switchBranch: (folderPath: string, branch: string): Promise<void> =>
    ipcRenderer.invoke('gup:switch-branch', folderPath, branch),
  createExperimentBranch: (folderPath: string, branchName: string): Promise<void> =>
    ipcRenderer.invoke('gup:create-branch', folderPath, branchName),
  mergeIntoMain: (folderPath: string): Promise<PushResult> =>
    ipcRenderer.invoke('gup:merge-into-main', folderPath),

  panicUndo: (folderPath: string): Promise<void> => ipcRenderer.invoke('gup:panic-undo', folderPath),
  addToGitignore: (folderPath: string, filePath: string): Promise<void> =>
    ipcRenderer.invoke('gup:add-to-gitignore', folderPath, filePath),
  enableGitLfs: (folderPath: string, filePath: string): Promise<void> =>
    ipcRenderer.invoke('gup:enable-git-lfs', folderPath, filePath),
  getConflictVersions: (folderPath: string, filePath: string): Promise<ConflictVersions> =>
    ipcRenderer.invoke('gup:get-conflict-versions', folderPath, filePath),
  resolveConflict: (
    folderPath: string,
    filePath: string,
    choice: 'ours' | 'theirs'
  ): Promise<void> => ipcRenderer.invoke('gup:resolve-conflict', folderPath, filePath, choice),
  forcePushWithLease: (folderPath: string): Promise<void> =>
    ipcRenderer.invoke('gup:force-push-lease', folderPath),
  discardFile: (folderPath: string, filePath: string): Promise<void> =>
    ipcRenderer.invoke('gup:discard-file', folderPath, filePath),
  getPathForFile: (file: File): string => webUtils.getPathForFile(file),

  openInExplorer: (folderPath: string): Promise<void> =>
    ipcRenderer.invoke('gup:open-in-explorer', folderPath),
  openInVsCode: (folderPath: string): Promise<void> =>
    ipcRenderer.invoke('gup:open-in-vscode', folderPath),
  installContextMenu: (): Promise<void> => ipcRenderer.invoke('gup:install-context-menu'),

  onRefreshRequested: (callback: () => void) => {
    const listener = () => callback();
    ipcRenderer.on('gup:refresh-requested', listener);
    return () => {
      ipcRenderer.removeListener('gup:refresh-requested', listener);
    };
  },
};

contextBridge.exposeInMainWorld('gup', gupApi);

export type GupApi = typeof gupApi;
