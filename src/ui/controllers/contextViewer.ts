import * as vscode from 'vscode';
import { AgentMode, ChatMessage, MethodologyMode, getMessageTextContent } from '../../infra/llm/types';
import { estimateTextTokens } from '../../engine/context/context';
import { estimateHistoryTokens } from '../../engine/context/compactor';
import { buildSystemPrompt } from '../../engine/loop/loop';

export interface ContextInspectorInput {
  modelId: string;
  mode: AgentMode;
  methodology: MethodologyMode;
  maxTokens: number;
  attachmentTokens: number;
  lastPromptTokens: number | null;
  history: ChatMessage[];
}

export function formatContextInspectorMarkdown(input: ContextInspectorInput): string {
  const sysText = getMessageTextContent(buildSystemPrompt(input.mode, input.methodology).content);
  const sysTokens = estimateTextTokens(sysText);
  const histTokens = estimateHistoryTokens(input.history);
  const estimated = sysTokens + histTokens + input.attachmentTokens;
  const total = input.lastPromptTokens !== null ? Math.max(input.lastPromptTokens, estimated) : estimated;
  const pct = input.maxTokens > 0 ? Math.round((total / input.maxTokens) * 100) : 0;
  const lines: string[] = [
    '# Context Window Inspector',
    '',
    '| Metric | Value |',
    '| --- | --- |',
    `| Model | \`${input.modelId || 'none'}\` |`,
    `| Mode / Methodology | \`${input.mode}\` / \`${input.methodology}\` |`,
    `| Used / Limit | ${total} / ${input.maxTokens} tokens (${pct}%) |`,
    `| System Prompt | ~${sysTokens} tokens |`,
    `| Conversation History | ~${histTokens} tokens (${input.history.length} messages) |`,
    `| Attachments | ~${input.attachmentTokens} tokens |`,
    `| Last Provider Prompt Tokens | ${input.lastPromptTokens ?? 'n/a'} |`,
    '',
    `## System Prompt (~${sysTokens} tokens)`,
    '',
    '```markdown',
    sysText.trim(),
    '```',
    '',
    `## Messages (${input.history.length})`,
    '',
  ];
  if (input.history.length === 0) {
    lines.push('_No messages in history yet._');
  } else {
    input.history.forEach((msg, idx) => {
      const body = getMessageTextContent(msg.content);
      const tok = estimateTextTokens(body);
      const calls = msg.tool_calls?.map((tc) => tc.function?.name).filter(Boolean).join(', ');
      const meta = calls ? ` · tools: ${calls}` : '';
      lines.push(`### ${idx + 1}. ${msg.role.toUpperCase()} (~${tok} tokens${meta})`, '');
      if (body.trim()) lines.push('```text', body.trim(), '```', '');
      else lines.push('_Empty text content._', '');
    });
  }
  return lines.join('\n');
}

export async function openContextInspectorDocument(input: ContextInspectorInput): Promise<void> {
  const content = formatContextInspectorMarkdown(input);
  const doc = await vscode.workspace.openTextDocument({ language: 'markdown', content });
  await vscode.window.showTextDocument(doc, { preview: true });
}
