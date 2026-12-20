import { formatPulseMarkdown, generatePulsePackForDir, PulseKind, resolvePulseTargetDir } from '../../engine/context/loadingCompanionTarget';
import { getActiveWorkspaceRootPath } from '../../infra/storage/workspaceRoot';
import { SlashCommandHost } from './slashCommandTypes';

async function handlePulseSlash(kind: PulseKind, host: SlashCommandHost, arg: string): Promise<void> {
  const root = getActiveWorkspaceRootPath();
  if (!root) {
    host.post({ type: 'error', message: 'Open a workspace folder before running this command.' });
    return;
  }
  const target = resolvePulseTargetDir(arg, root);
  if (!target.ok) {
    host.post({ type: 'error', message: target.error });
    return;
  }
  const label = kind === 'insights' ? 'insights' : kind === 'quiz' ? 'quiz' : 'facts';
  host.post({ type: 'agentStatus', status: `Generating ${label} for ${target.label}...`, phase: 'PULSE' });
  try {
    const client = host.getLlmClient?.();
    const pack = await generatePulsePackForDir({
      client,
      modelId: client && host.selectedModelId ? host.selectedModelId : undefined,
      targetDir: target.dir,
      label: target.label,
      kind,
    });
    host.post({ type: 'loadingGamePack', pack });
    host.post({ type: 'info', message: formatPulseMarkdown(kind, target.label, pack) });
  } catch (err) {
    host.post({ type: 'error', message: `Failed to generate ${label}: ${err instanceof Error ? err.message : String(err)}` });
  } finally {
    host.post({ type: 'agentStatus', status: '', phase: '' });
  }
}

export async function handleInsightsSlash(host: SlashCommandHost, arg: string): Promise<void> {
  await handlePulseSlash('insights', host, arg);
}

export async function handleQuizSlash(host: SlashCommandHost, arg: string): Promise<void> {
  await handlePulseSlash('quiz', host, arg);
}

export async function handleFactsSlash(host: SlashCommandHost, arg: string): Promise<void> {
  await handlePulseSlash('facts', host, arg);
}
