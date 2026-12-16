export type LogLevel = 'INFO' | 'WARN' | 'ERROR';

export interface EditorHost {
  getDiagnostics?(filterPath?: string): string[];
  getSymbols?(relPath: string): Promise<string[]>;
  findReferences?(relPath: string, line: number, symbol?: string): Promise<string>;
  getDefinition?(relPath: string, line: number, symbol?: string): Promise<string>;
  findFiles?(glob: string, exclude: string, limit: number): Promise<string[]>;
  openDiff?(leftId: string, leftText: string, rightPath: string, title: string): Promise<void>;
  openDiffProposed?(leftPath: string | null, rightId: string, rightText: string, title: string): Promise<void>;
  getActiveEditorContext?(): { relPath?: string; languageId?: string; selection?: string; openFiles: string[] };
  runInTerminal?(command: string): void;
}

export interface RuntimeHost {
  getWorkspaceRoot(): string | undefined;
  getSetting<T>(key: string, defaultValue?: T): T | undefined;
  updateSetting(key: string, value: unknown): Promise<void>;
  log(level: LogLevel, line: string): void;
  showLogs(): void;
  notifyError(message: string, actionLabel?: string, onAction?: () => void): void;
  editor?: EditorHost;
}

export function createNodeRuntimeHost(opts?: {
  workspaceRoot?: string;
  settings?: Record<string, unknown>;
  onLog?: (level: LogLevel, line: string) => void;
  editor?: EditorHost;
}): RuntimeHost {
  const settings = opts?.settings ?? {};
  return {
    getWorkspaceRoot: () => opts?.workspaceRoot ?? process.cwd(),
    getSetting: <T>(key: string, defaultValue?: T): T | undefined =>
      key in settings ? (settings[key] as T) : defaultValue,
    updateSetting: async (key, value) => { settings[key] = value; },
    log: (level, line) => {
      if (opts?.onLog) opts.onLog(level, line);
      else if (level === 'ERROR') console.error(line);
      else if (level === 'WARN') console.warn(line);
      else console.log(line);
    },
    showLogs: () => {},
    notifyError: (message) => { console.error(`[Notify] ${message}`); },
    editor: opts?.editor,
  };
}

let activeHost: RuntimeHost = createNodeRuntimeHost();

export function setRuntimeHost(host: RuntimeHost): void {
  activeHost = host;
}

export function getRuntimeHost(): RuntimeHost {
  return activeHost;
}
