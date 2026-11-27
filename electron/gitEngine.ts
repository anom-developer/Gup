import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type {
  BranchInfo,
  ChangedFile,
  CommitEntry,
  ConflictVersions,
  DiffLine,
  EnvironmentStatus,
  FileChangeKind,
  ProjectSummary,
  PushResult,
} from '../src/types';

const execFileAsync = promisify(execFile);

const LARGE_FILE_THRESHOLD_BYTES = 50 * 1024 * 1024; // 50 MB

export async function runGit(
  cwd: string,
  args: string[],
  timeoutMs = 30000
): Promise<{ stdout: string; stderr: string }> {
  const { stdout, stderr } = await execFileAsync('git', args, {
    cwd,
    timeout: timeoutMs,
    maxBuffer: 15 * 1024 * 1024,
    windowsHide: true,
  });
  return { stdout: stdout.toString(), stderr: stderr.toString() };
}

export async function checkEnvironment(): Promise<EnvironmentStatus> {
  let gitInstalled = false;
  let gitVersion: string | undefined;
  let userName: string | undefined;
  let userEmail: string | undefined;

  try {
    const { stdout } = await execFileAsync('git', ['--version'], { windowsHide: true });
    gitInstalled = true;
    gitVersion = stdout.trim().replace('git version ', '');
  } catch {
    gitInstalled = false;
  }

  if (gitInstalled) {
    try {
      const { stdout } = await execFileAsync('git', ['config', '--global', 'user.name'], {
        windowsHide: true,
      });
      userName = stdout.trim() || undefined;
    } catch {
      // Not set
    }
    try {
      const { stdout } = await execFileAsync('git', ['config', '--global', 'user.email'], {
        windowsHide: true,
      });
      userEmail = stdout.trim() || undefined;
    } catch {
      // Not set
    }
  }

  const sshDir = path.join(os.homedir(), '.ssh');
  const hasSshKey =
    fs.existsSync(path.join(sshDir, 'id_ed25519.pub')) ||
    fs.existsSync(path.join(sshDir, 'id_rsa.pub'));

  return {
    gitInstalled,
    gitVersion,
    userName,
    userEmail,
    hasSshKey,
  };
}

export async function configureGitIdentity(name: string, email: string): Promise<void> {
  if (name.trim()) {
    await execFileAsync('git', ['config', '--global', 'user.name', name.trim()], {
      windowsHide: true,
    });
  }
  if (email.trim()) {
    await execFileAsync('git', ['config', '--global', 'user.email', email.trim()], {
      windowsHide: true,
    });
  }
}

export function isGitRepository(folderPath: string): boolean {
  return fs.existsSync(path.join(folderPath, '.git'));
}

export function detectStackAndGitignore(folderPath: string): {
  stacks: string[];
  gitignoreContent: string;
} {
  const files = new Set<string>();
  try {
    for (const entry of fs.readdirSync(folderPath)) {
      files.add(entry.toLowerCase());
    }
  } catch {
    // Ignore read errors
  }

  const stacks: string[] = [];
  const sections: string[] = [
    '# OS & Editor files\n.DS_Store\nThumbs.db\n.vscode/\n.idea/\n*.swp\n',
  ];

  if (files.has('package.json')) {
    stacks.push('Node.js');
    sections.push('# Node.js\nnode_modules/\ndist/\nbuild/\n.env\n*.log\nnpm-debug.log*\n');
  }
  if (
    files.has('requirements.txt') ||
    files.has('pyproject.toml') ||
    files.has('setup.py') ||
    [...files].some((f) => f.endsWith('.py'))
  ) {
    stacks.push('Python');
    sections.push('# Python\n__pycache__/\n*.py[cod]\n.venv/\nvenv/\n.env\n*.egg-info/\n');
  }
  if (files.has('cargo.toml')) {
    stacks.push('Rust');
    sections.push('# Rust\ntarget/\n');
  }
  if (files.has('assets') && files.has('projectsettings')) {
    stacks.push('Unity');
    sections.push('# Unity\n[Ll]ibrary/\n[Tt]emp/\n[Oo]bj/\n[Bb]uild/\n[Bb]uilds/\n*.csproj\n*.sln\n');
  }
  if (files.has('cmakelists.txt') || [...files].some((f) => f.endsWith('.cpp') || f.endsWith('.c'))) {
    stacks.push('C/C++');
    sections.push('# C/C++\nbuild/\n*.o\n*.obj\n*.exe\n*.out\n');
  }
  if (files.has('go.mod')) {
    stacks.push('Go');
    sections.push('# Go\nbin/\n*.exe\n');
  }

  if (stacks.length === 0) {
    stacks.push('General');
  }

  return {
    stacks,
    gitignoreContent: sections.join('\n'),
  };
}

export async function initRepository(
  folderPath: string,
  createGitignore = true
): Promise<{ stacks: string[] }> {
  await runGit(folderPath, ['init', '-b', 'main']).catch(async () => {
    await runGit(folderPath, ['init']);
  });

  const { stacks, gitignoreContent } = detectStackAndGitignore(folderPath);
  const gitignorePath = path.join(folderPath, '.gitignore');
  if (createGitignore && !fs.existsSync(gitignorePath)) {
    fs.writeFileSync(gitignorePath, gitignoreContent, 'utf-8');
  }

  return { stacks };
}

export async function getChangedFiles(folderPath: string): Promise<ChangedFile[]> {
  if (!isGitRepository(folderPath)) return [];

  const { stdout } = await runGit(folderPath, ['-c', 'core.quotepath=false', 'status', '--porcelain=v1', '-uall']);
  const lines = stdout.split(/\r?\n/).filter((l) => l.length > 0);
  const results: ChangedFile[] = [];

  const gitattributesPath = path.join(folderPath, '.gitattributes');
  const gitattributes = fs.existsSync(gitattributesPath)
    ? fs.readFileSync(gitattributesPath, 'utf-8')
    : '';
  const isLfsTracked = (relPath: string): boolean => {
    if (!gitattributes.includes('filter=lfs')) return false;
    const ext = path.extname(relPath);
    if (ext && gitattributes.includes(`*${ext}`) && gitattributes.includes('filter=lfs')) return true;
    return gitattributes.includes(relPath.replace(/\\/g, '/'));
  };

  for (const line of lines) {
    const x = line[0];
    const y = line[1];
    let filePath = line.slice(3).trim();
    if (filePath.includes(' -> ')) {
      filePath = filePath.split(' -> ').pop()!.trim();
    }
    if (filePath.startsWith('"') && filePath.endsWith('"')) {
      filePath = filePath.slice(1, -1);
    }

    let kind: FileChangeKind = 'modified';
    if (x === 'U' || y === 'U' || (x === 'A' && y === 'A') || (x === 'D' && y === 'D')) {
      kind = 'conflict';
    } else if (x === '?' || y === '?' || x === 'A') {
      kind = 'added';
    } else if (x === 'D' || y === 'D') {
      kind = 'deleted';
    } else if (x === 'R' || y === 'R') {
      kind = 'renamed';
    }

    let sizeBytes = 0;
    const fullPath = path.join(folderPath, filePath);
    try {
      if (kind !== 'deleted' && fs.existsSync(fullPath)) {
        const stat = fs.statSync(fullPath);
        if (stat.isFile()) {
          sizeBytes = stat.size;
        }
      }
    } catch {
      // Ignore stat errors
    }

    results.push({
      path: filePath,
      kind,
      sizeBytes,
      isLarge: sizeBytes > LARGE_FILE_THRESHOLD_BYTES && !isLfsTracked(filePath),
    });
  }

  return results;
}

export async function getProjectSummary(
  id: string,
  name: string,
  folderPath: string,
  fetchRemote = false
): Promise<ProjectSummary> {
  if (!fs.existsSync(folderPath)) {
    return {
      id,
      name,
      path: folderPath,
      status: 'error',
      changedCount: 0,
      ahead: 0,
      behind: 0,
      branch: '-',
      hasRemote: false,
      errorMessage: 'Папка не найдена на диске',
    };
  }

  if (!isGitRepository(folderPath)) {
    return {
      id,
      name,
      path: folderPath,
      status: 'dirty',
      changedCount: 0,
      ahead: 0,
      behind: 0,
      branch: 'Нет Git',
      hasRemote: false,
      errorMessage: 'Не инициализирован Git',
    };
  }

  let branch = 'main';
  try {
    const { stdout } = await runGit(folderPath, ['rev-parse', '--abbrev-ref', 'HEAD']);
    branch = stdout.trim() || 'main';
  } catch {
    branch = 'main';
  }

  let remoteUrl: string | undefined;
  try {
    const { stdout } = await runGit(folderPath, ['remote', 'get-url', 'origin']);
    remoteUrl = stdout.trim() || undefined;
  } catch {
    remoteUrl = undefined;
  }

  if (fetchRemote && remoteUrl) {
    try {
      await runGit(folderPath, ['fetch', '--quiet'], 15000);
    } catch {
      // Offline or auth error should not crash summary
    }
  }

  let ahead = 0;
  let behind = 0;
  if (remoteUrl) {
    try {
      const { stdout } = await runGit(folderPath, [
        'rev-list',
        '--left-right',
        '--count',
        `HEAD...@{upstream}`,
      ]);
      const parts = stdout.trim().split(/\s+/);
      ahead = Number(parts[0] ?? 0) || 0;
      behind = Number(parts[1] ?? 0) || 0;
    } catch {
      // Upstream may not exist yet
    }
  }

  const changed = await getChangedFiles(folderPath);
  const hasConflicts = changed.some((c) => c.kind === 'conflict');

  let status: ProjectSummary['status'] = 'synced';
  if (hasConflicts) {
    status = 'conflict';
  } else if (behind > 0) {
    status = 'behind';
  } else if (changed.length > 0 || ahead > 0) {
    status = 'dirty';
  }

  return {
    id,
    name,
    path: folderPath,
    status,
    changedCount: changed.length,
    ahead,
    behind,
    branch,
    hasRemote: Boolean(remoteUrl),
    remoteUrl,
  };
}

export function parseDiffOutput(rawDiff: string): DiffLine[] {
  const lines = rawDiff.split(/\r?\n/);
  const parsed: DiffLine[] = [];
  let oldLine = 0;
  let newLine = 0;
  let inHunk = false;

  for (const line of lines) {
    if (line.startsWith('@@')) {
      inHunk = true;
      const match = /@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
      if (match) {
        oldLine = Number(match[1]);
        newLine = Number(match[2]);
      }
      parsed.push({ type: 'hunk', content: line });
      continue;
    }

    if (!inHunk) continue;

    if (line.startsWith('+')) {
      parsed.push({ type: 'add', content: line.slice(1), newLine: newLine++ });
    } else if (line.startsWith('-')) {
      parsed.push({ type: 'del', content: line.slice(1), oldLine: oldLine++ });
    } else if (line.startsWith(' ')) {
      parsed.push({
        type: 'ctx',
        content: line.slice(1),
        oldLine: oldLine++,
        newLine: newLine++,
      });
    }
  }

  return parsed;
}

export async function getFileDiff(folderPath: string, filePath: string): Promise<DiffLine[]> {
  const fullPath = path.join(folderPath, filePath);

  // Check if untracked
  try {
    const { stdout: statusOut } = await runGit(folderPath, ['status', '--porcelain', '--', filePath]);
    if (statusOut.startsWith('??')) {
      if (fs.existsSync(fullPath)) {
        const stat = fs.statSync(fullPath);
        if (stat.size > 512 * 1024) {
          return [{ type: 'hunk', content: 'Новый файл слишком велик для предпросмотра (>512 КБ)' }];
        }
        const content = fs.readFileSync(fullPath, 'utf-8');
        if (content.includes('\0')) {
          return [{ type: 'hunk', content: 'Бинарный файл' }];
        }
        return content.split(/\r?\n/).map((l, idx) => ({
          type: 'add',
          content: l,
          newLine: idx + 1,
        }));
      }
    }
  } catch {
    // Fallback to git diff
  }

  try {
    const { stdout } = await runGit(folderPath, ['diff', 'HEAD', '--', filePath]);
    if (stdout.trim()) {
      return parseDiffOutput(stdout);
    }
    const { stdout: unstaged } = await runGit(folderPath, ['diff', '--', filePath]);
    if (unstaged.trim()) {
      return parseDiffOutput(unstaged);
    }
  } catch {
    // Possibly initial commit with no HEAD
    try {
      const { stdout } = await runGit(folderPath, ['diff', '--cached', '--', filePath]);
      if (stdout.trim()) return parseDiffOutput(stdout);
    } catch {
      // Ignore
    }
  }

  return [{ type: 'hunk', content: 'Нет текстовых изменений для отображения' }];
}

export function formatDefaultCommitDate(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const d = pad(date.getDate());
  const m = pad(date.getMonth() + 1);
  const y = date.getFullYear();
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  return `Update ${d}.${m}.${y} ${hh}:${mm}`;
}

export function generateSmartCommitMessage(files: ChangedFile[]): string {
  if (files.length === 0) return formatDefaultCommitDate();

  const added = files.filter((f) => f.kind === 'added');
  const modified = files.filter((f) => f.kind === 'modified');
  const deleted = files.filter((f) => f.kind === 'deleted');

  const names = (arr: ChangedFile[]) =>
    arr
      .slice(0, 3)
      .map((f) => path.basename(f.path))
      .join(', ') + (arr.length > 3 ? ` и ещё ${arr.length - 3}` : '');

  const parts: string[] = [];
  if (modified.length > 0) parts.push(`Обновлены ${names(modified)}`);
  if (added.length > 0) parts.push(`Добавлены ${names(added)}`);
  if (deleted.length > 0) parts.push(`Удалены ${names(deleted)}`);

  return parts.join('; ');
}

export async function saveAndPush(
  folderPath: string,
  selectedFiles: string[],
  commitMessage: string
): Promise<PushResult> {
  const changed = await getChangedFiles(folderPath);
  const selectedSet = new Set(selectedFiles);
  const largeFiles = changed.filter((f) => selectedSet.has(f.path) && f.isLarge);

  if (largeFiles.length > 0) {
    return {
      ok: false,
      message: `Обнаружены файлы больше 50 МБ (${largeFiles.map((f) => f.path).join(', ')}). Добавьте их в .gitignore или используйте Git LFS.`,
      largeFiles,
    };
  }

  if (changed.some((c) => c.kind === 'conflict')) {
    return {
      ok: false,
      message: 'Сначала разрешите конфликты в файлах.',
      needsConflictResolution: true,
    };
  }

  const finalMessage = commitMessage.trim() || formatDefaultCommitDate();

  if (selectedFiles.length > 0) {
    await runGit(folderPath, ['add', '--', ...selectedFiles]);
    const { stdout: staged } = await runGit(folderPath, ['diff', '--cached', '--name-only']);
    if (staged.trim()) {
      await runGit(folderPath, ['commit', '-m', finalMessage]);
    }
  }

  // Check remote
  let hasRemote = false;
  try {
    const { stdout } = await runGit(folderPath, ['remote', 'get-url', 'origin']);
    hasRemote = Boolean(stdout.trim());
  } catch {
    hasRemote = false;
  }

  if (!hasRemote) {
    return {
      ok: true,
      message: 'Изменения сохранены локально (удалённый репозиторий GitHub ещё не привязан).',
    };
  }

  const { stdout: branchOut } = await runGit(folderPath, ['rev-parse', '--abbrev-ref', 'HEAD']);
  const branch = branchOut.trim() || 'main';

  // Safe pull --rebase if remote branch exists
  try {
    await runGit(folderPath, ['pull', '--rebase', 'origin', branch], 45000);
  } catch (err) {
    const errText = err instanceof Error ? err.message : String(err);
    if (errText.toLowerCase().includes('conflict')) {
      return {
        ok: false,
        message: 'Возник конфликт с версией на GitHub. Выберите нужную версию для каждого файла.',
        needsConflictResolution: true,
      };
    }
    // If remote branch doesn't exist yet, ignore pull error and proceed to push
  }

  await runGit(folderPath, ['push', '-u', 'origin', branch], 60000);
  return {
    ok: true,
    message: `Успешно отправлено на GitHub (ветка ${branch})!`,
  };
}

export async function pullUpdates(folderPath: string): Promise<PushResult> {
  const { stdout: branchOut } = await runGit(folderPath, ['rev-parse', '--abbrev-ref', 'HEAD']);
  const branch = branchOut.trim() || 'main';

  try {
    await runGit(folderPath, ['pull', '--rebase', 'origin', branch], 45000);
    return { ok: true, message: 'Обновления с GitHub успешно загружены!' };
  } catch (err) {
    const errText = err instanceof Error ? err.message : String(err);
    if (errText.toLowerCase().includes('conflict')) {
      return {
        ok: false,
        message: 'Возник конфликт при обновлении. Выберите, какую версию оставить.',
        needsConflictResolution: true,
      };
    }
    return { ok: false, message: `Ошибка обновления: ${errText}` };
  }
}

export async function getCommitHistory(folderPath: string, limit = 40): Promise<CommitEntry[]> {
  if (!isGitRepository(folderPath)) return [];
  try {
    const SEP = '|||GUP|||';
    const { stdout } = await runGit(folderPath, [
      'log',
      `-n`,
      String(limit),
      `--pretty=format:%H${SEP}%h${SEP}%an${SEP}%ad${SEP}%ar${SEP}%s`,
      '--date=short',
    ]);
    return stdout
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => {
        const [hash, shortHash, author, date, relativeDate, ...msgParts] = line.split(SEP);
        return {
          hash,
          shortHash,
          author,
          date,
          relativeDate,
          message: msgParts.join(SEP),
        };
      });
  } catch {
    return [];
  }
}

function assertSafeRef(ref: string, label = 'ref'): string {
  const trimmed = ref.trim();
  if (!trimmed || trimmed.startsWith('-')) {
    throw new Error(`Некорректное значение ${label}: ${ref}`);
  }
  return trimmed;
}

function resolveInsideRepo(folderPath: string, filePath: string): string {
  const root = path.resolve(folderPath);
  const target = path.resolve(root, filePath);
  if (target !== root && !target.startsWith(root + path.sep)) {
    throw new Error(`Недопустимый путь вне репозитория: ${filePath}`);
  }
  return target;
}

export async function previewCommit(folderPath: string, hash: string): Promise<void> {
  const safeHash = assertSafeRef(hash, 'commit');
  const dirty = await getChangedFiles(folderPath);
  if (dirty.length > 0) {
    await runGit(folderPath, ['stash', 'push', '-u', '-m', 'Gup auto-stash before preview']);
  }
  await runGit(folderPath, ['checkout', safeHash]);
}

export async function revertToCommitSafely(folderPath: string, targetHash: string): Promise<void> {
  const safeHash = assertSafeRef(targetHash, 'commit');
  // Creates a local backup branch point, then restores tree to targetHash and creates a new safe commit
  const backupTag = `gup-backup-${Date.now()}`;
  await runGit(folderPath, ['branch', backupTag]).catch(() => undefined);
  await runGit(folderPath, ['checkout', safeHash, '--', '.']);
  await runGit(folderPath, ['add', '-A']);
  await runGit(folderPath, ['commit', '-m', `Откат проекта к версии ${safeHash.slice(0, 7)}`]);
}

export async function getBranches(folderPath: string): Promise<BranchInfo> {
  if (!isGitRepository(folderPath)) {
    return { current: 'main', branches: ['main'], mainBranch: 'main' };
  }
  const { stdout } = await runGit(folderPath, ['branch', '--format=%(refname:short)']);
  const branches = stdout.split(/\r?\n/).filter(Boolean);
  let current = 'main';
  try {
    const { stdout: cur } = await runGit(folderPath, ['rev-parse', '--abbrev-ref', 'HEAD']);
    current = cur.trim();
  } catch {
    // ignore
  }
  const mainBranch = branches.includes('main')
    ? 'main'
    : branches.includes('master')
      ? 'master'
      : branches[0] ?? 'main';
  return { current, branches: branches.length ? branches : [current], mainBranch };
}

export async function switchBranch(folderPath: string, targetBranch: string): Promise<void> {
  const dirty = await getChangedFiles(folderPath);
  if (dirty.length > 0) {
    await runGit(folderPath, ['stash', 'push', '-u', '-m', `Gup auto-stash (${Date.now()})`]);
  }
  await runGit(folderPath, ['checkout', targetBranch]);
}

export async function createExperimentBranch(folderPath: string, branchName: string): Promise<void> {
  const cleanName = branchName.trim().replace(/\s+/g, '-');
  const dirty = await getChangedFiles(folderPath);
  if (dirty.length > 0) {
    await runGit(folderPath, ['stash', 'push', '-u', '-m', `Gup experiment stash (${Date.now()})`]);
    await runGit(folderPath, ['checkout', '-b', cleanName]);
    await runGit(folderPath, ['stash', 'pop']).catch(() => undefined);
  } else {
    await runGit(folderPath, ['checkout', '-b', cleanName]);
  }
}

export async function mergeIntoMain(folderPath: string): Promise<PushResult> {
  const info = await getBranches(folderPath);
  if (info.current === info.mainBranch) {
    return { ok: false, message: `Вы уже находитесь в основной ветке (${info.mainBranch}).` };
  }
  const sourceBranch = info.current;
  await runGit(folderPath, ['checkout', info.mainBranch]);
  try {
    await runGit(folderPath, ['merge', sourceBranch]);
    return { ok: true, message: `Ветка «${sourceBranch}» успешно объединена с «${info.mainBranch}»!` };
  } catch {
    return {
      ok: false,
      message: 'При объединении веток возникли конфликты. Разрешите их в редакторе.',
      needsConflictResolution: true,
    };
  }
}

export async function panicUndoLastCommit(folderPath: string): Promise<void> {
  try {
    await runGit(folderPath, ['reset', '--soft', 'HEAD~1']);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('HEAD~1') || msg.includes('unknown revision')) {
      throw new Error('Нельзя отменить самый первый (корневой) коммит в репозитории.');
    }
    throw err;
  }
}

export async function discardFileChanges(folderPath: string, filePath: string): Promise<void> {
  const target = resolveInsideRepo(folderPath, filePath);
  try {
    await runGit(folderPath, ['ls-files', '--error-unmatch', '--', filePath]);
    await runGit(folderPath, ['checkout', '--', filePath]);
  } catch {
    if (fs.existsSync(target)) {
      fs.rmSync(target, { recursive: true, force: true });
    }
  }
}

export async function addToGitignore(folderPath: string, filePath: string): Promise<void> {
  const gitignorePath = path.join(folderPath, '.gitignore');
  const existing = fs.existsSync(gitignorePath) ? fs.readFileSync(gitignorePath, 'utf-8') : '';
  const normalized = filePath.replace(/\\/g, '/');
  if (!existing.split(/\r?\n/).includes(normalized)) {
    const prefix = existing && !existing.endsWith('\n') ? '\n' : '';
    fs.writeFileSync(gitignorePath, `${existing}${prefix}${normalized}\n`, 'utf-8');
  }
}

export async function enableGitLfsForFile(folderPath: string, filePath: string): Promise<void> {
  await runGit(folderPath, ['lfs', 'install']);
  const ext = path.extname(filePath);
  const pattern = ext ? `*${ext}` : filePath;
  await runGit(folderPath, ['lfs', 'track', pattern]);
}

export async function getConflictVersions(
  folderPath: string,
  filePath: string
): Promise<ConflictVersions> {
  const fullPath = path.join(folderPath, filePath);
  const raw = fs.existsSync(fullPath) ? fs.readFileSync(fullPath, 'utf-8') : '';

  let ours = '';
  let theirs = '';
  try {
    const { stdout } = await runGit(folderPath, ['show', `:2:${filePath}`]);
    ours = stdout;
  } catch {
    ours = raw;
  }
  try {
    const { stdout } = await runGit(folderPath, ['show', `:3:${filePath}`]);
    theirs = stdout;
  } catch {
    theirs = raw;
  }

  return { filePath, ours, theirs, raw };
}

export async function resolveConflict(
  folderPath: string,
  filePath: string,
  choice: 'ours' | 'theirs'
): Promise<void> {
  await runGit(folderPath, ['checkout', `--${choice}`, '--', filePath]);
  await runGit(folderPath, ['add', '--', filePath]);
}

export async function cloneRepository(cloneUrl: string, targetDir: string): Promise<void> {
  await execFileAsync('git', ['clone', cloneUrl, targetDir], {
    timeout: 120000,
    windowsHide: true,
  });
}

export async function setRemoteOrigin(folderPath: string, remoteUrl: string): Promise<void> {
  try {
    await runGit(folderPath, ['remote', 'get-url', 'origin']);
    await runGit(folderPath, ['remote', 'set-url', 'origin', remoteUrl]);
  } catch {
    await runGit(folderPath, ['remote', 'add', 'origin', remoteUrl]);
  }
}

export async function forcePushWithLease(folderPath: string): Promise<void> {
  const { stdout: branchOut } = await runGit(folderPath, ['rev-parse', '--abbrev-ref', 'HEAD']);
  const branch = branchOut.trim() || 'main';
  await runGit(folderPath, ['push', '--force-with-lease', 'origin', branch], 60000);
}
