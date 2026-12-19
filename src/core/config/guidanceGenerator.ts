import * as fs from 'fs';
import * as path from 'path';
import { LMStudioClient } from '../../infra/llm/client';
import { ChatMessage } from '../../infra/llm/types';
import { writeScratchFile } from '../../infra/storage/scratchpad';
import { getRuntimeHost } from '../host/runtimeHost';
import { logInfo, logWarn } from '../logging/logger';
import { readRulesTextSync } from './designRules';
import { clearGuidanceCache, readRulesetTextSync } from './ruleset';

function detectWorkspaceStackSummary(): string {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return 'Unknown workspace stack';
  const markers = ['package.json', 'tsconfig.json', 'Cargo.toml', 'pyproject.toml', 'requirements.txt', 'go.mod', 'pom.xml', 'build.gradle'];
  const found = markers.filter((m) => fs.existsSync(path.join(root, m)));
  return found.length > 0 ? `Detected project files: ${found.join(', ')}` : 'General workspace';
}

function buildGuidanceMessages(stackInfo: string, rulesetText: string): ChatMessage[] {
  return [
    {
      role: 'system',
      content: [
        'You are a pre-processing rule distiller for a coding agent.',
        'Convert the user\'s free-flowing natural language ruleset (if provided) AND appropriate engineering best practices for the detected project stack into a crisp, balanced guidance.md document.',
        'Length target: MEDIUM (neither too tiny nor bloated—around 12 to 22 concise bullet rules grouped into 3–4 short sections, ~250–450 words total).',
        'Preserve the exact intent of every user rule (such as file line-count caps, approval gates, style, or testing rules).',
        'If the user specifies a maximum file line count (e.g. 100 lines), include an exact metadata comment at the top: <!-- max_file_lines: 100 --> and state that exceeding it requires human approval with a strong justification.',
        'Return ONLY clean Markdown for guidance.md (no <think> tags, no outer code fences).',
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        stackInfo,
        rulesetText
          ? `User Ruleset (.studio_companion/config/ruleset.md):\n${rulesetText}`
          : 'No custom user ruleset provided; generate sensible, balanced default best-practice guidance for this stack.',
      ].join('\n\n'),
    },
  ];
}

function buildFallbackGuidance(stackInfo: string, rulesetText: string): string {
  return [
    '# Project Guidance',
    '',
    '## Stack & Structure',
    `- ${stackInfo}`,
    '- Keep modules focused, cohesive, and easy to review.',
    '',
    '## User Rules',
    rulesetText || '- Follow clean code and language best practices.',
    '',
    '## Verification',
    '- Run relevant tests/typechecks before finishing.',
  ].join('\n');
}

export async function generateGuidanceFromRuleset(
  client: LMStudioClient,
  modelId: string,
  signal?: AbortSignal,
): Promise<string> {
  const rulesetText = [readRulesTextSync(), readRulesetTextSync()].filter(Boolean).join('\n\n');
  const stackInfo = detectWorkspaceStackSummary();
  const messages = buildGuidanceMessages(stackInfo, rulesetText);

  let distilled = '';
  if (rulesetText) {
    try {
      const timeoutSig = AbortSignal.timeout(30000);
      const sig = signal ? AbortSignal.any([signal, timeoutSig]) : timeoutSig;
      distilled = (await client.completeOnce(modelId, messages, sig))
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .trim();
    } catch (err) {
      logWarn('Ruleset', 'LLM guidance distillation failed; using structured fallback', err);
    }
  }

  if (!distilled) distilled = buildFallbackGuidance(stackInfo, rulesetText);

  await writeScratchFile('guidance.md', distilled);
  clearGuidanceCache();
  logInfo('Ruleset', 'Generated .studio_companion/scratch_pad/guidance.md');
  return distilled;
}
