import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { DeviceCodeResponse, GitHubRepo, GitHubUser } from '../src/types';

const execFileAsync = promisify(execFile);

export async function requestDeviceCode(clientId: string): Promise<DeviceCodeResponse> {
  const res = await fetch('https://github.com/login/device/code', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      client_id: clientId,
      scope: 'repo user read:public_key write:public_key',
    }),
  });
  if (!res.ok) {
    throw new Error(`GitHub Device Flow error: ${res.status} ${res.statusText}`);
  }
  return (await res.json()) as DeviceCodeResponse;
}

export async function pollDeviceAccessToken(
  clientId: string,
  deviceCode: string
): Promise<{
  status: 'pending' | 'slow_down' | 'authorized' | 'expired' | 'error';
  access_token?: string;
  interval?: number;
  error?: string;
}> {
  const res = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      client_id: clientId,
      device_code: deviceCode,
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
    }),
  });

  const data = (await res.json()) as {
    access_token?: string;
    interval?: number;
    error?: string;
    error_description?: string;
  };

  if (data.access_token) {
    return { status: 'authorized', access_token: data.access_token };
  }
  if (data.error === 'slow_down') {
    return { status: 'slow_down', interval: data.interval };
  }
  if (data.error === 'authorization_pending') {
    return { status: 'pending' };
  }
  if (data.error === 'expired_token') {
    return { status: 'expired', error: 'Код авторизации истёк. Попробуйте снова.' };
  }
  return { status: 'error', error: data.error_description ?? data.error ?? 'Ошибка авторизации' };
}

export async function readGitCredentialToken(): Promise<string | null> {
  return new Promise((resolve) => {
    const { spawn } = require('node:child_process') as typeof import('node:child_process');
    const child = spawn('git', ['credential', 'fill'], { windowsHide: true });
    let out = '';
    child.stdout.on('data', (chunk: Buffer) => {
      out += chunk.toString();
    });
    child.on('error', () => resolve(null));
    child.on('close', () => {
      const match = /^password=(.+)$/m.exec(out);
      resolve(match ? match[1].trim() : null);
    });
    child.stdin.write('protocol=https\nhost=github.com\n\n');
    child.stdin.end();
  });
}

export async function fetchGitHubUser(token: string): Promise<GitHubUser> {
  const res = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Gup-Desktop-App',
    },
  });
  if (!res.ok) {
    throw new Error('Неверный токен GitHub или ошибка сети');
  }
  return (await res.json()) as GitHubUser;
}

export async function fetchUserRepos(token: string): Promise<GitHubRepo[]> {
  const res = await fetch(
    'https://api.github.com/user/repos?sort=updated&per_page=100&affiliation=owner,collaborator',
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'Gup-Desktop-App',
      },
    }
  );
  if (!res.ok) {
    throw new Error(`Не удалось загрузить список репозиториев (${res.status})`);
  }
  return (await res.json()) as GitHubRepo[];
}

export async function createGitHubRepo(
  token: string,
  name: string,
  isPrivate: boolean,
  description = ''
): Promise<GitHubRepo> {
  const res = await fetch('https://api.github.com/user/repos', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'Gup-Desktop-App',
    },
    body: JSON.stringify({
      name,
      private: isPrivate,
      description,
      auto_init: false,
    }),
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(errBody.message ?? `Ошибка создания репозитория (${res.status})`);
  }
  return (await res.json()) as GitHubRepo;
}

export async function ensureAndUploadSshKey(token: string, email: string): Promise<string> {
  const sshDir = path.join(os.homedir(), '.ssh');
  if (!fs.existsSync(sshDir)) {
    fs.mkdirSync(sshDir, { recursive: true });
  }

  const privKey = path.join(sshDir, 'id_ed25519');
  const pubKeyPath = `${privKey}.pub`;

  if (!fs.existsSync(pubKeyPath)) {
    await execFileAsync(
      'ssh-keygen',
      ['-t', 'ed25519', '-C', email || 'gup@users.noreply.github.com', '-f', privKey, '-N', ''],
      { windowsHide: true }
    );
  }

  const pubKey = fs.readFileSync(pubKeyPath, 'utf-8').trim();
  const title = `Gup (${os.hostname()})`;

  const res = await fetch('https://api.github.com/user/keys', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'Gup-Desktop-App',
    },
    body: JSON.stringify({ title, key: pubKey }),
  });

  if (!res.ok && res.status !== 422) {
    // 422 means key is already registered on GitHub
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(body.message ?? `Ошибка добавления SSH-ключа (${res.status})`);
  }

  return pubKey;
}
