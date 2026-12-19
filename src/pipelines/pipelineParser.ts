import { PipelineDefinition, PipelineStage } from './pipelineTypes';

function normalizeStage(stage: Partial<PipelineStage>, idx: number): PipelineStage {
  const id = String(stage.id || `stage_${idx + 1}`).trim();
  const state = stage.state ? String(stage.state).trim() : id.toUpperCase();
  const onFailure = stage.onFailure === 'retry' || stage.onFailure === 'loop_prev' ? stage.onFailure : 'stop';
  const maxRetries = typeof stage.maxRetries === 'number'
    ? Math.max(0, Math.min(5, Math.floor(stage.maxRetries)))
    : 1;
  return {
    id,
    state,
    name: String(stage.name || `Stage ${idx + 1}`).trim(),
    persona: stage.persona ? String(stage.persona).trim() : undefined,
    modelTier: stage.modelTier === 'fast' ? 'fast' : 'primary',
    prompt: String(stage.prompt || '{{request}}'),
    sandbox: stage.sandbox,
    gate: stage.gate === 'approval' ? 'approval' : 'none',
    onFailure,
    maxRetries,
  };
}

export function parsePipelineFile(id: string, raw: string): PipelineDefinition | null {
  try {
    const parsed = JSON.parse(raw) as Partial<PipelineDefinition>;
    if (!parsed || !Array.isArray(parsed.stages) || parsed.stages.length === 0) return null;
    return {
      id: String(parsed.id || id).trim(),
      name: String(parsed.name || id).trim(),
      description: String(parsed.description || '').trim(),
      stateMachine: parsed.stateMachine?.states?.length ? parsed.stateMachine : undefined,
      stages: parsed.stages.map((s, idx) => normalizeStage(s, idx)),
    };
  } catch {
    return null;
  }
}
