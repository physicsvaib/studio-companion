import * as fs from 'fs';
import * as path from 'path';
import { resolveTerminalCommandAndCwd } from './terminalCwd';
import { runStreamingTerminal } from './terminalExec';
import { parseTestOutput } from './testOutputParser';

export { parseTestOutput };

export interface DetectedRunner {
  stack: 'rust' | 'node' | 'python' | 'go' | 'unknown';
  runner: string;
  testCommand: string | null;
  checkCommand: string | null;
  cwd: string;
}

export function detectRunnerInDir(cwd: string): DetectedRunner {
  if (fs.existsSync(path.join(cwd, 'Cargo.toml'))) {
    return { stack: 'rust', runner: 'cargo test', testCommand: 'cargo test', checkCommand: 'cargo check --message-format=short', cwd };
  }
  const pkgPath = path.join(cwd, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { scripts?: Record<string, string>; devDependencies?: Record<string, string> };
      const hasTsc = fs.existsSync(path.join(cwd, 'tsconfig.json')) || Boolean(pkg.devDependencies?.typescript);
      const testCmd = pkg.scripts?.test ? 'npm test' : null;
      return { stack: 'node', runner: testCmd || 'node --test', testCommand: testCmd, checkCommand: hasTsc ? 'npx tsc --noEmit' : null, cwd };
    } catch (err) {
      void err;
      return { stack: 'node', runner: 'npm test', testCommand: 'npm test', checkCommand: null, cwd };
    }
  }
  if (fs.existsSync(path.join(cwd, 'pyproject.toml')) || fs.existsSync(path.join(cwd, 'pytest.ini')) || fs.existsSync(path.join(cwd, 'uv.lock'))) {
    const useUv = fs.existsSync(path.join(cwd, 'uv.lock'));
    return { stack: 'python', runner: useUv ? 'uv run pytest' : 'pytest', testCommand: useUv ? 'uv run pytest -q' : 'pytest -q', checkCommand: 'python3 -m compileall -q .', cwd };
  }
  if (fs.existsSync(path.join(cwd, 'go.mod'))) {
    return { stack: 'go', runner: 'go test', testCommand: 'go test ./...', checkCommand: 'go vet ./...', cwd };
  }
  return { stack: 'unknown', runner: 'none', testCommand: null, checkCommand: null, cwd };
}

export async function runTestTool(
  toolName: 'detect_test_runner' | 'run_tests' | 'check_build',
  workspaceRoot: string,
  args: Record<string, unknown>,
  callId: string,
  onOutput?: (chunk: string) => void,
  timeoutMs = 45000,
): Promise<string> {
  const subdir = typeof args.subdir === 'string' && args.subdir.trim() ? args.subdir.trim() : undefined;
  const resolved = resolveTerminalCommandAndCwd(workspaceRoot, subdir, 'echo ok');
  if (resolved.error || !resolved.cwd) return resolved.error || 'Tool error: Invalid subdir.';

  const detected = detectRunnerInDir(resolved.cwd);
  if (toolName === 'detect_test_runner') {
    return JSON.stringify({ ...detected, subdir: subdir || '.' }, null, 2);
  }

  if (toolName === 'check_build') {
    if (!detected.checkCommand) return `No build/typecheck command detected for stack "${detected.stack}" in ${subdir || '.'}.`;
    const out = await runStreamingTerminal(callId, detected.checkCommand, detected.cwd, onOutput, timeoutMs);
    const errLines = out.split('\n').filter((l) => /\berror\b|\bwarning\b|error\[E/i.test(l)).slice(0, 30);
    return /^Tool error:/i.test(out)
      ? `Build check failed (${detected.checkCommand}):\n${(errLines.length ? errLines.join('\n') : out).slice(0, 3500)}`
      : `Build check passed (${detected.checkCommand}).${errLines.length ? `\nWarnings:\n${errLines.slice(0, 10).join('\n')}` : ''}`;
  }

  if (!detected.testCommand) return `No test runner detected in ${subdir || '.'}. Use run_terminal with a custom command.`;
  const filter = typeof args.filter === 'string' && args.filter.trim() ? args.filter.trim().replace(/["'`;&|$]/g, '') : '';
  let cmd = detected.testCommand;
  if (filter) {
    if (detected.stack === 'rust') cmd = `cargo test ${filter}`;
    else if (detected.stack === 'python') cmd = `pytest -q -k "${filter}"`;
    else if (detected.stack === 'go') cmd = `go test -run "${filter}" ./...`;
    else if (detected.stack === 'node') cmd = `${detected.testCommand} -- "${filter}"`;
  }
  const out = await runStreamingTerminal(callId, cmd, detected.cwd, onOutput, timeoutMs);
  const parsed = parseTestOutput(detected.stack, out);
  return JSON.stringify({ command: cmd, subdir: subdir || '.', ...parsed }, null, 2).slice(0, 4000);
}
