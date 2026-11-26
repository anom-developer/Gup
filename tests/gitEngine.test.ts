import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  addToGitignore,
  checkEnvironment,
  createExperimentBranch,
  detectStackAndGitignore,
  formatDefaultCommitDate,
  generateSmartCommitMessage,
  getBranches,
  getChangedFiles,
  getCommitHistory,
  getFileDiff,
  getProjectSummary,
  initRepository,
  mergeIntoMain,
  panicUndoLastCommit,
  parseDiffOutput,
  revertToCommitSafely,
  runGit,
  saveAndPush,
} from '../electron/gitEngine';

describe('Gup Git Engine', () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gup-test-'));
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('checks git environment', async () => {
    const env = await checkEnvironment();
    expect(env.gitInstalled).toBe(true);
    expect(env.gitVersion).toBeTruthy();
  });

  it('detects Node.js and Python stacks and generates .gitignore', () => {
    fs.writeFileSync(path.join(tempDir, 'package.json'), '{}');
    fs.writeFileSync(path.join(tempDir, 'main.py'), 'print(1)');
    const { stacks, gitignoreContent } = detectStackAndGitignore(tempDir);
    expect(stacks).toContain('Node.js');
    expect(stacks).toContain('Python');
    expect(gitignoreContent).toContain('node_modules/');
    expect(gitignoreContent).toContain('__pycache__/');
  });

  it('initializes repo, tracks changes, commits, branches, merges, and safely reverts', async () => {
    fs.writeFileSync(path.join(tempDir, 'index.html'), '<h1>Hello</h1>\n');
    await initRepository(tempDir, true);
    await runGit(tempDir, ['config', 'user.name', 'Gup Tester']);
    await runGit(tempDir, ['config', 'user.email', 'tester@gup.dev']);

    const changed = await getChangedFiles(tempDir);
    expect(changed.some((f) => f.path === 'index.html' && f.kind === 'added')).toBe(true);

    const smartMsg = generateSmartCommitMessage(changed);
    expect(smartMsg).toContain('index.html');

    const diff = await getFileDiff(tempDir, 'index.html');
    expect(diff.some((d) => d.type === 'add' && d.content.includes('<h1>Hello</h1>'))).toBe(true);

    const pushRes = await saveAndPush(
      tempDir,
      changed.map((c) => c.path),
      'Initial commit'
    );
    expect(pushRes.ok).toBe(true);

    // Modify file and create experiment branch
    fs.writeFileSync(path.join(tempDir, 'index.html'), '<h1>Hello Gup</h1>\n');
    await createExperimentBranch(tempDir, 'feature-test');
    const branchInfo = await getBranches(tempDir);
    expect(branchInfo.current).toBe('feature-test');

    await saveAndPush(tempDir, ['index.html'], 'Update title');
    const mergeRes = await mergeIntoMain(tempDir);
    expect(mergeRes.ok).toBe(true);

    const history = await getCommitHistory(tempDir);
    expect(history.length).toBeGreaterThanOrEqual(2);

    // Safe revert to initial commit
    const initialCommit = history[history.length - 1];
    await revertToCommitSafely(tempDir, initialCommit.hash);
    const contentAfterRevert = fs.readFileSync(path.join(tempDir, 'index.html'), 'utf-8');
    expect(contentAfterRevert.trim()).toBe('<h1>Hello</h1>');

    // Panic undo last commit
    await panicUndoLastCommit(tempDir);
    const historyAfterPanic = await getCommitHistory(tempDir);
    expect(historyAfterPanic.length).toBe(history.length);

    // Summary check
    const summary = await getProjectSummary('1', 'Test', tempDir, false);
    expect(summary.branch).toBe(branchInfo.mainBranch);
  }, 20000);

  it('adds file to .gitignore and parses diff output', async () => {
    await addToGitignore(tempDir, 'big-video.mp4');
    const content = fs.readFileSync(path.join(tempDir, '.gitignore'), 'utf-8');
    expect(content).toContain('big-video.mp4');

    const lines = parseDiffOutput('@@ -1,2 +1,2 @@\n-old\n+new\n ctx');
    expect(lines.map((l) => l.type)).toEqual(['hunk', 'del', 'add', 'ctx']);
    expect(formatDefaultCommitDate(new Date(2026, 10, 26, 14, 5))).toBe('Update 26.11.2026 14:05');
  });
});
