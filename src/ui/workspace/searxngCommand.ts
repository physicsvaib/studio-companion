import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { commandExists } from '../../core/config/sttConfig';

const SEARXNG_PORT = 8080;

function ensureSearxngConfigDir(): string {
  const cfgDir = path.join(os.homedir(), '.studio_companion', 'searxng');
  fs.mkdirSync(cfgDir, { recursive: true });
  const settingsPath = path.join(cfgDir, 'settings.yml');
  if (!fs.existsSync(settingsPath)) {
    const secret = crypto.randomBytes(24).toString('hex');
    const yml = [
      'use_default_settings: true',
      'server:',
      `  secret_key: "${secret}"`,
      '  limiter: false',
      'search:',
      '  formats:',
      '    - html',
      '    - json',
      '',
    ].join('\n');
    fs.writeFileSync(settingsPath, yml, 'utf8');
  }
  return cfgDir;
}

export async function setupSearxngCommand(): Promise<void> {
  const hasDocker = await commandExists('docker');
  if (!hasDocker) {
    const pick = await vscode.window.showWarningMessage(
      'Studio Companion: Docker is required to run self-hosted SearXNG locally. Install Docker or keep Web Search on DuckDuckGo (default).',
      'Get Docker',
      'Use DuckDuckGo'
    );
    if (pick === 'Get Docker') void vscode.env.openExternal(vscode.Uri.parse('https://docs.docker.com/get-docker/'));
    return;
  }
  const cfgDir = ensureSearxngConfigDir();
  const mountPath = cfgDir.replace(/\\/g, '/');
  const term = vscode.window.terminals.find((t) => t.name === 'SearXNG') ?? vscode.window.createTerminal('SearXNG');
  term.show(true);
  const startCmd = process.platform === 'win32'
    ? `docker rm -f searxng 2>nul & docker run -d --name searxng -p ${SEARXNG_PORT}:8080 -v "${mountPath}:/etc/searxng:rw" searxng/searxng`
    : `docker rm -f searxng 2>/dev/null || true; docker run -d --name searxng -p ${SEARXNG_PORT}:8080 -v "${mountPath}:/etc/searxng:rw" searxng/searxng`;
  term.sendText(startCmd);
  const pick = await vscode.window.showInformationMessage(
    `Studio Companion: Starting SearXNG on http://localhost:${SEARXNG_PORT} (JSON API enabled).`,
    'Switch to SearXNG',
    'Open Browser'
  );
  if (pick === 'Switch to SearXNG') {
    const cfg = vscode.workspace.getConfiguration('studioCompanion');
    await cfg.update('webSearchProvider', 'searxng', vscode.ConfigurationTarget.Global);
    await cfg.update('searxngUrl', `http://localhost:${SEARXNG_PORT}`, vscode.ConfigurationTarget.Global);
    vscode.window.showInformationMessage('Studio Companion: Web Search switched to SearXNG.');
  } else if (pick === 'Open Browser') {
    void vscode.env.openExternal(vscode.Uri.parse(`http://localhost:${SEARXNG_PORT}`));
  }
}
