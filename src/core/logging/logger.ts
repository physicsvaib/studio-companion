import { getRuntimeHost } from '../host/runtimeHost';

export function showLogs(): void {
  getRuntimeHost().showLogs();
}

export function formatErrorDetails(err: unknown): { message: string; detail: string } {
  if (err instanceof Error) {
    const cause = (err as Error & { cause?: unknown }).cause;
    let causeStr = '';
    if (cause instanceof Error) {
      const code = (cause as Error & { code?: string }).code;
      causeStr = code ? `${code}: ${cause.message}` : cause.message;
    } else if (cause && typeof cause === 'object') {
      const rec = cause as Record<string, unknown>;
      causeStr = [rec.code, rec.message].filter(Boolean).join(': ') || JSON.stringify(cause);
    } else if (cause !== undefined) {
      causeStr = String(cause);
    }

    const message = causeStr && !err.message.includes(causeStr)
      ? `${err.message} (${causeStr})`
      : err.message;
    const detail = [
      message,
      err.stack ? `Stack:\n${err.stack}` : '',
      cause instanceof Error && cause.stack ? `Cause stack:\n${cause.stack}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    return { message, detail };
  }

  const text = String(err);
  return { message: text, detail: text };
}

function writeLine(level: 'INFO' | 'WARN' | 'ERROR', scope: string, message: string, err?: unknown): void {
  const ts = new Date().toISOString();
  const host = getRuntimeHost();
  host.log(level, `[${ts}] [${level}] [${scope}] ${message}`);
  if (err !== undefined) {
    const { detail } = formatErrorDetails(err);
    for (const line of detail.split('\n')) {
      host.log(level, `  ${line}`);
    }
  }
}

export function logInfo(scope: string, message: string): void {
  writeLine('INFO', scope, message);
}

export function logWarn(scope: string, message: string, err?: unknown): void {
  writeLine('WARN', scope, message, err);
}

export function logError(scope: string, message: string, err?: unknown): void {
  writeLine('ERROR', scope, message, err);
}

export function failLoudly(
  scope: string,
  title: string,
  err: unknown,
  options?: {
    notify?: boolean;
    postToWebview?: (msg: unknown) => void;
  }
): string {
  const { message } = formatErrorDetails(err);
  const fullMessage = message ? `${title}: ${message}` : title;
  logError(scope, title, err);

  if (options?.postToWebview) {
    options.postToWebview({ type: 'error', message: fullMessage });
  }

  if (options?.notify !== false) {
    getRuntimeHost().notifyError(fullMessage, 'Open Logs', () => showLogs());
  }

  return fullMessage;
}
