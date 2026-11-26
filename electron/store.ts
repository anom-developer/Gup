import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import type { AppSettings, ProjectEntry } from '../src/types';

export interface StoreData {
  projects: ProjectEntry[];
  activeProjectId?: string;
  settings: AppSettings;
}

const DEFAULT_STORE: StoreData = {
  projects: [],
  settings: {
    theme: 'system',
    oauthClientId: '178c6fc778ccc68e1d6a', // GitHub CLI public OAuth Device Flow Client ID fallback
  },
};

export class AppStore {
  private filePath: string;
  private data: StoreData;

  constructor(customPath?: string) {
    this.filePath = customPath ?? path.join(app.getPath('userData'), 'gup-config.json');
    this.data = this.load();
  }

  private load(): StoreData {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<StoreData>;
        return {
          projects: Array.isArray(parsed.projects) ? parsed.projects : [],
          activeProjectId: parsed.activeProjectId,
          settings: {
            ...DEFAULT_STORE.settings,
            ...(parsed.settings ?? {}),
          },
        };
      }
    } catch {
      // Fallback to default store if corrupted
    }
    return structuredClone(DEFAULT_STORE);
  }

  private save(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf-8');
  }

  getProjects(): ProjectEntry[] {
    return this.data.projects;
  }

  getActiveProjectId(): string | undefined {
    return this.data.activeProjectId;
  }

  setActiveProjectId(id: string | undefined): void {
    this.data.activeProjectId = id;
    this.save();
  }

  addProject(project: ProjectEntry): ProjectEntry[] {
    const existing = this.data.projects.find(
      (p) => p.path.toLowerCase() === project.path.toLowerCase()
    );
    if (!existing) {
      this.data.projects.push(project);
    }
    this.data.activeProjectId = existing ? existing.id : project.id;
    this.save();
    return this.data.projects;
  }

  removeProject(id: string): ProjectEntry[] {
    this.data.projects = this.data.projects.filter((p) => p.id !== id);
    if (this.data.activeProjectId === id) {
      this.data.activeProjectId = this.data.projects[0]?.id;
    }
    this.save();
    return this.data.projects;
  }

  getSettings(): AppSettings {
    return this.data.settings;
  }

  updateSettings(patch: Partial<AppSettings>): AppSettings {
    this.data.settings = { ...this.data.settings, ...patch };
    this.save();
    return this.data.settings;
  }
}
