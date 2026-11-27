import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  nativeTheme,
  Notification,
  shell,
  Tray,
} from 'electron';
import * as git from './gitEngine';
import * as gh from './githubApi';
import { AppStore } from './store';

const execFileAsync = promisify(execFile);

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let store: AppStore;
let isQuitting = false;

function getIconPath(): string {
  const devIcon = path.join(__dirname, '..', '..', 'assets', 'icon.png');
  if (fs.existsSync(devIcon)) return devIcon;
  const prodIcon = path.join(process.resourcesPath ?? '', 'assets', 'icon.png');
  return prodIcon;
}

function createWindow(): void {
  const iconPath = getIconPath();
  const icon = fs.existsSync(iconPath) ? nativeImage.createFromPath(iconPath) : undefined;

  mainWindow = new BrowserWindow({
    width: 1220,
    height: 780,
    minWidth: 960,
    minHeight: 640,
    title: 'Gup — Git Up',
    icon,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0f172a' : '#f8fafc',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (!targetUrl.startsWith('http://localhost:5173') && !targetUrl.startsWith('file://')) {
      event.preventDefault();
    }
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL || (process.argv.includes('--dev') ? 'http://localhost:5173' : '');
  if (devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '..', '..', 'dist', 'index.html'));
  }

  mainWindow.on('close', (event) => {
    if (!isQuitting && tray) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });
}

async function quickPushActiveProject(): Promise<void> {
  const activeId = store.getActiveProjectId();
  const projects = store.getProjects();
  const project = projects.find((p) => p.id === activeId) ?? projects[0];
  if (!project) {
    new Notification({ title: 'Gup', body: 'Нет активного проекта для быстрого пуша.' }).show();
    return;
  }

  try {
    const changed = await git.getChangedFiles(project.path);
    const msg = git.generateSmartCommitMessage(changed);
    const res = await git.saveAndPush(
      project.path,
      changed.map((c) => c.path),
      msg
    );
    new Notification({
      title: res.ok ? `Gup — ${project.name}` : 'Gup — Требуется внимание',
      body: res.message,
    }).show();
    mainWindow?.webContents.send('gup:refresh-requested');
  } catch (err) {
    new Notification({
      title: 'Gup — Ошибка быстрого пуша',
      body: err instanceof Error ? err.message : String(err),
    }).show();
  }
}

function createTray(): void {
  const iconPath = getIconPath();
  let trayIcon = fs.existsSync(iconPath)
    ? nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })
    : nativeImage.createEmpty();

  tray = new Tray(trayIcon);
  tray.setToolTip('Gup — Git Up');

  const updateTrayMenu = () => {
    const projects = store.getProjects();
    const active = projects.find((p) => p.id === store.getActiveProjectId()) ?? projects[0];
    const menu = Menu.buildFromTemplate([
      {
        label: active ? `Активный: ${active.name}` : 'Нет открытых проектов',
        enabled: false,
      },
      { type: 'separator' },
      {
        label: 'Быстрый пуш текущего проекта',
        enabled: Boolean(active),
        click: () => void quickPushActiveProject(),
      },
      {
        label: 'Открыть Gup',
        click: () => {
          mainWindow?.show();
          mainWindow?.focus();
        },
      },
      { type: 'separator' },
      {
        label: 'Выход',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]);
    tray?.setContextMenu(menu);
  };

  updateTrayMenu();
  tray.on('double-click', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });
}

function applyTheme(theme: 'light' | 'dark' | 'system'): void {
  nativeTheme.themeSource = theme;
}

function registerIpcHandlers(): void {
  ipcMain.handle('gup:check-env', () => git.checkEnvironment());
  ipcMain.handle('gup:configure-git', (_e, name: string, email: string) =>
    git.configureGitIdentity(name, email)
  );
  ipcMain.handle('gup:open-external', (_e, url: string) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return shell.openExternal(url);
      }
    } catch {
      // Ignore invalid URL
    }
    return Promise.resolve();
  });

  // Settings & Theme
  ipcMain.handle('gup:get-settings', () => store.getSettings());
  ipcMain.handle('gup:update-settings', (_e, patch) => {
    const updated = store.updateSettings(patch);
    if (patch.theme) applyTheme(patch.theme);
    return updated;
  });

  // GitHub Auth & API
  ipcMain.handle('gup:gh-device-code', (_e, clientId?: string) =>
    gh.requestDeviceCode(clientId || store.getSettings().oauthClientId || '178c6fc778ccc68e1d6a')
  );
  ipcMain.handle('gup:gh-poll-token', (_e, deviceCode: string, clientId?: string) =>
    gh.pollDeviceAccessToken(
      clientId || store.getSettings().oauthClientId || '178c6fc778ccc68e1d6a',
      deviceCode
    )
  );
  ipcMain.handle('gup:gh-login-token', async (_e, token: string) => {
    const user = await gh.fetchGitHubUser(token.trim());
    store.updateSettings({ githubToken: token.trim(), githubUser: user });
    const env = await git.checkEnvironment();
    if (!env.userName || !env.userEmail) {
      await git.configureGitIdentity(
        user.name || user.login,
        user.email || `${user.login}@users.noreply.github.com`
      );
    }
    return user;
  });
  ipcMain.handle('gup:gh-login-system-git', async () => {
    const token = await gh.readGitCredentialToken();
    if (!token) {
      throw new Error('В системном Git Credential Manager не найден сохранённый токен GitHub.');
    }
    const user = await gh.fetchGitHubUser(token);
    store.updateSettings({ githubToken: token, githubUser: user });
    return user;
  });
  ipcMain.handle('gup:gh-logout', () => {
    store.updateSettings({ githubToken: undefined, githubUser: undefined });
  });
  ipcMain.handle('gup:gh-setup-ssh', async () => {
    const settings = store.getSettings();
    if (!settings.githubToken || !settings.githubUser) {
      throw new Error('Сначала войдите в GitHub');
    }
    return gh.ensureAndUploadSshKey(
      settings.githubToken,
      settings.githubUser.email || `${settings.githubUser.login}@users.noreply.github.com`
    );
  });
  ipcMain.handle('gup:gh-list-repos', async () => {
    const token = store.getSettings().githubToken;
    if (!token) throw new Error('Необходима авторизация в GitHub');
    return gh.fetchUserRepos(token);
  });
  ipcMain.handle(
    'gup:gh-create-repo',
    async (_e, name: string, isPrivate: boolean, description?: string) => {
      const token = store.getSettings().githubToken;
      if (!token) throw new Error('Необходима авторизация в GitHub');
      return gh.createGitHubRepo(token, name, isPrivate, description);
    }
  );

  // Projects
  ipcMain.handle('gup:list-projects', async (_e, fetchRemote = false) => {
    const projects = store.getProjects();
    return Promise.all(
      projects.map((p) => git.getProjectSummary(p.id, p.name, p.path, fetchRemote))
    );
  });
  ipcMain.handle('gup:get-active-project-id', () => store.getActiveProjectId());
  ipcMain.handle('gup:set-active-project-id', (_e, id?: string) => store.setActiveProjectId(id));

  ipcMain.handle('gup:pick-folder', async () => {
    const result = await dialog.showOpenDialog(mainWindow!, {
      properties: ['openDirectory'],
      title: 'Выберите папку проекта',
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return result.filePaths[0];
  });

  ipcMain.handle('gup:add-project-folder', async (_e, folderPath: string) => {
    const normalized = path.resolve(folderPath);
    const id = crypto.createHash('md5').update(normalized.toLowerCase()).digest('hex').slice(0, 12);
    const name = path.basename(normalized);
    store.addProject({ id, name, path: normalized, lastOpened: new Date().toISOString() });
    return {
      id,
      name,
      path: normalized,
      isGit: git.isGitRepository(normalized),
      detected: git.detectStackAndGitignore(normalized),
    };
  });

  ipcMain.handle('gup:remove-project', (_e, id: string) => store.removeProject(id));

  ipcMain.handle(
    'gup:init-and-publish',
    async (
      _e,
      folderPath: string,
      repoName: string,
      isPrivate: boolean,
      createGitignore: boolean,
      publishToGitHub: boolean
    ) => {
      const { stacks } = await git.initRepository(folderPath, createGitignore);
      if (publishToGitHub) {
        const token = store.getSettings().githubToken;
        if (!token) throw new Error('Войдите в GitHub для публикации');
        const repo = await gh.createGitHubRepo(token, repoName, isPrivate);
        const authedUrl = repo.clone_url.replace('https://', `https://x-access-token:${token}@`);
        await git.setRemoteOrigin(folderPath, authedUrl);
      }
      return { stacks };
    }
  );

  ipcMain.handle('gup:clone-repo', async (_e, cloneUrl: string, targetParentDir: string, repoName: string) => {
    const token = store.getSettings().githubToken;
    const targetDir = path.join(targetParentDir, repoName);
    const authedUrl =
      token && cloneUrl.startsWith('https://')
        ? cloneUrl.replace('https://', `https://x-access-token:${token}@`)
        : cloneUrl;
    await git.cloneRepository(authedUrl, targetDir);
    const id = crypto.createHash('md5').update(targetDir.toLowerCase()).digest('hex').slice(0, 12);
    store.addProject({ id, name: repoName, path: targetDir, lastOpened: new Date().toISOString() });
    return id;
  });

  // Git Workspace Actions
  ipcMain.handle('gup:get-changed-files', (_e, folderPath: string) =>
    git.getChangedFiles(folderPath)
  );
  ipcMain.handle('gup:get-file-diff', (_e, folderPath: string, filePath: string) =>
    git.getFileDiff(folderPath, filePath)
  );
  ipcMain.handle('gup:smart-commit-msg', async (_e, folderPath: string) => {
    const changed = await git.getChangedFiles(folderPath);
    return git.generateSmartCommitMessage(changed);
  });
  ipcMain.handle(
    'gup:save-and-push',
    (_e, folderPath: string, selectedFiles: string[], commitMessage: string) =>
      git.saveAndPush(folderPath, selectedFiles, commitMessage)
  );
  ipcMain.handle('gup:pull-updates', (_e, folderPath: string) => git.pullUpdates(folderPath));

  // Time Machine & Branches
  ipcMain.handle('gup:get-history', (_e, folderPath: string) => git.getCommitHistory(folderPath));
  ipcMain.handle('gup:preview-commit', (_e, folderPath: string, hash: string) =>
    git.previewCommit(folderPath, hash)
  );
  ipcMain.handle('gup:revert-to-commit', (_e, folderPath: string, hash: string) =>
    git.revertToCommitSafely(folderPath, hash)
  );
  ipcMain.handle('gup:get-branches', (_e, folderPath: string) => git.getBranches(folderPath));
  ipcMain.handle('gup:switch-branch', (_e, folderPath: string, branch: string) =>
    git.switchBranch(folderPath, branch)
  );
  ipcMain.handle('gup:create-branch', (_e, folderPath: string, branchName: string) =>
    git.createExperimentBranch(folderPath, branchName)
  );
  ipcMain.handle('gup:merge-into-main', (_e, folderPath: string) => git.mergeIntoMain(folderPath));

  // Foolproof & Conflicts
  ipcMain.handle('gup:panic-undo', (_e, folderPath: string) => git.panicUndoLastCommit(folderPath));
  ipcMain.handle('gup:add-to-gitignore', (_e, folderPath: string, filePath: string) =>
    git.addToGitignore(folderPath, filePath)
  );
  ipcMain.handle('gup:enable-git-lfs', (_e, folderPath: string, filePath: string) =>
    git.enableGitLfsForFile(folderPath, filePath)
  );
  ipcMain.handle('gup:get-conflict-versions', (_e, folderPath: string, filePath: string) =>
    git.getConflictVersions(folderPath, filePath)
  );
  ipcMain.handle(
    'gup:resolve-conflict',
    (_e, folderPath: string, filePath: string, choice: 'ours' | 'theirs') =>
      git.resolveConflict(folderPath, filePath, choice)
  );
  ipcMain.handle('gup:force-push-lease', (_e, folderPath: string) =>
    git.forcePushWithLease(folderPath)
  );
  ipcMain.handle('gup:discard-file', (_e, folderPath: string, filePath: string) =>
    git.discardFileChanges(folderPath, filePath)
  );

  // OS Helpers
  ipcMain.handle('gup:open-in-explorer', (_e, folderPath: string) => shell.openPath(folderPath));
  ipcMain.handle('gup:open-in-vscode', async (_e, folderPath: string) => {
    try {
      await execFileAsync('code', [folderPath], { windowsHide: true });
    } catch {
      await shell.openPath(folderPath);
    }
  });
  ipcMain.handle('gup:install-context-menu', async () => {
    if (process.platform !== 'win32') {
      throw new Error('Контекстное меню через реестр доступно только на Windows');
    }
    const exePath = process.execPath;
    const regKey = 'HKCU\\Software\\Classes\\Directory\\shell\\OpenInGup';
    await execFileAsync('reg', ['add', regKey, '/ve', '/d', 'Открыть в Gup', '/f'], {
      windowsHide: true,
    });
    await execFileAsync(
      'reg',
      ['add', `${regKey}\\command`, '/ve', '/d', `"${exePath}" "%V"`, '/f'],
      { windowsHide: true }
    );
    store.updateSettings({ contextMenuInstalled: true });
  });
}

app.whenReady().then(() => {
  store = new AppStore();
  applyTheme(store.getSettings().theme);
  registerIpcHandlers();
  createWindow();
  createTray();

  // Handle folder passed via CLI argument (e.g., Explorer context menu)
  const cwdResolved = path.resolve(process.cwd());
  const cliArg = process.argv
    .slice(1)
    .find(
      (arg) =>
        arg &&
        !arg.startsWith('-') &&
        path.resolve(arg) !== cwdResolved &&
        fs.existsSync(arg) &&
        fs.statSync(arg).isDirectory()
    );
  if (cliArg) {
    const normalized = path.resolve(cliArg);
    const id = crypto.createHash('md5').update(normalized.toLowerCase()).digest('hex').slice(0, 12);
    store.addProject({ id, name: path.basename(normalized), path: normalized });
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
    else mainWindow?.show();
  });
});

app.on('before-quit', () => {
  isQuitting = true;
});
