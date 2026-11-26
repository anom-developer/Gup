export type ProjectStatusType = 'synced' | 'dirty' | 'behind' | 'conflict' | 'error';

export type ThemeMode = 'light' | 'dark' | 'system';

export interface ProjectEntry {
  id: string;
  name: string;
  path: string;
  lastOpened?: string;
}

export interface ProjectSummary extends ProjectEntry {
  status: ProjectStatusType;
  changedCount: number;
  ahead: number;
  behind: number;
  branch: string;
  hasRemote: boolean;
  remoteUrl?: string;
  errorMessage?: string;
}

export type FileChangeKind = 'added' | 'modified' | 'deleted' | 'renamed' | 'conflict';

export interface ChangedFile {
  path: string;
  kind: FileChangeKind;
  sizeBytes: number;
  isLarge: boolean; // > 50 MB
}

export interface DiffLine {
  type: 'add' | 'del' | 'ctx' | 'hunk';
  content: string;
  oldLine?: number;
  newLine?: number;
}

export interface CommitEntry {
  hash: string;
  shortHash: string;
  author: string;
  date: string;
  relativeDate: string;
  message: string;
}

export interface BranchInfo {
  current: string;
  branches: string[];
  mainBranch: string;
}

export interface EnvironmentStatus {
  gitInstalled: boolean;
  gitVersion?: string;
  userName?: string;
  userEmail?: string;
  hasSshKey: boolean;
}

export interface GitHubUser {
  login: string;
  name: string | null;
  avatar_url: string;
  email: string | null;
  html_url: string;
}

export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  html_url: string;
  clone_url: string;
  ssh_url: string;
  description: string | null;
  updated_at: string;
  default_branch: string;
}

export interface DeviceCodeResponse {
  device_code: string;
  user_code: string;
  verification_uri: string;
  expires_in: number;
  interval: number;
}

export interface AppSettings {
  theme: ThemeMode;
  githubToken?: string;
  githubUser?: GitHubUser;
  oauthClientId?: string;
  aiApiKey?: string;
  contextMenuInstalled?: boolean;
}

export interface ConflictVersions {
  filePath: string;
  ours: string;
  theirs: string;
  raw: string;
}

export interface PushResult {
  ok: boolean;
  message: string;
  needsConflictResolution?: boolean;
  largeFiles?: ChangedFile[];
}
