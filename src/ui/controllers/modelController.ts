import * as vscode from 'vscode';
import { LMStudioClient } from '../../infra/llm/client';
import { AgentMode, ChatMessage, LMStudioModel, MethodologyMode, getMessageTextContent } from '../../infra/llm/types';
import { estimateTextTokens } from '../../engine/context/context';
import { estimateHistoryTokens } from '../../engine/context/compactor';
import { buildSystemPrompt } from '../../engine/loop/loop';
import {
  ContextConfig,
  DEFAULT_CONTEXT_CONFIG,
  ensureContextConfigPath,
  readContextConfig,
  resolveEffectiveContextLength,
  syncModelsInContextConfig,
} from '../../core/config/contextConfig';
import { failLoudly, logInfo } from '../../core/logging/logger';
import { readUiSettingsPayload } from '../sidebar/settingsSync';

export class ModelController {
  public models: LMStudioModel[] = [];
  public selectedModelId = '';
  public contextConfig: ContextConfig = { ...DEFAULT_CONTEXT_CONFIG };
  public lastTokensPerSec: number | null = null;

  constructor(
    private readonly client: LMStudioClient,
    private readonly post: (msg: unknown) => void
  ) {}

  public async reloadConfig(): Promise<void> {
    this.contextConfig = await readContextConfig();
  }

  public getSelectedModel(): LMStudioModel | undefined {
    return this.models.find((m) => m.id === this.selectedModelId);
  }

  public getActiveContextLength(): number {
    const model = this.getSelectedModel();
    return resolveEffectiveContextLength(
      this.selectedModelId,
      model?.active_context_length ?? null,
      this.contextConfig
    );
  }

  public async refreshModels(emitUsage: () => void): Promise<void> {
    try {
      this.models = await this.client.listModels();
      if (!this.selectedModelId && this.models.length > 0) {
        const defModel = (vscode.workspace.getConfiguration('studioCompanion').get<string>('defaultModel') || '').trim();
        const preferred = defModel ? this.models.find((m) => m.id === defModel) : undefined;
        const loaded = this.models.find((m) => m.state === 'loaded');
        this.selectedModelId = (preferred || loaded || this.models[0]).id;
      }
      this.contextConfig = await syncModelsInContextConfig(this.models);
      this.post({ type: 'models', models: this.models, selectedModelId: this.selectedModelId });
      this.post({ type: 'uiSettings', settings: readUiSettingsPayload() });
      emitUsage();
    } catch (err) {
      this.post({ type: 'uiSettings', settings: readUiSettingsPayload() });
      failLoudly('RefreshModels', 'Could not refresh local LLM models', err, {
        postToWebview: this.post,
      });
    }
  }

  public async loadModel(modelId: string, emitUsage: () => void): Promise<void> {
    try {
      this.post({ type: 'modelBusy', busy: true });
      this.contextConfig = await readContextConfig();
      const perModel = this.contextConfig.model_context_limits[modelId] ?? null;
      const targetCtx =
        perModel ??
        this.contextConfig.manual_context_limit ??
        this.contextConfig.lmstudio_load_defaults.context_length ??
        this.contextConfig.default_context_limit;
      await this.client.loadModel(modelId, targetCtx, this.contextConfig.lmstudio_load_defaults);
      this.selectedModelId = modelId;
      logInfo('LoadModel', `Loaded ${modelId}`);
      await this.refreshModels(emitUsage);
    } catch (err) {
      failLoudly('LoadModel', `Failed to load model "${modelId}"`, err, {
        postToWebview: this.post,
      });
    } finally {
      this.post({ type: 'modelBusy', busy: false });
    }
  }

  public async unloadModel(instanceId: string, emitUsage: () => void): Promise<void> {
    try {
      this.post({ type: 'modelBusy', busy: true });
      await this.client.unloadModel(instanceId);
      logInfo('UnloadModel', `Unloaded ${instanceId}`);
      await this.refreshModels(emitUsage);
    } catch (err) {
      failLoudly('UnloadModel', `Failed to unload model "${instanceId}"`, err, {
        postToWebview: this.post,
      });
    } finally {
      this.post({ type: 'modelBusy', busy: false });
    }
  }

  public emitContextUsage(opts: {
    mode: AgentMode;
    methodology: MethodologyMode;
    history: ChatMessage[];
    attachmentTokens: number;
    lastPromptTokens: number | null;
  }): void {
    const model = this.getSelectedModel();
    const maxTokens = this.getActiveContextLength();
    const perModelLimit = this.selectedModelId
      ? (this.contextConfig.model_context_limits[this.selectedModelId] ?? null)
      : null;
    const manualLimit = perModelLimit ?? this.contextConfig.manual_context_limit;
    const sysTokens = estimateTextTokens(
      getMessageTextContent(buildSystemPrompt(opts.mode, opts.methodology).content)
    );
    const historyTokens = estimateHistoryTokens(opts.history);
    const estimatedTotal = sysTokens + historyTokens + opts.attachmentTokens;
    const totalTokens =
      opts.lastPromptTokens !== null
        ? Math.max(opts.lastPromptTokens, estimatedTotal)
        : estimatedTotal;

    this.post({
      type: 'contextUsage',
      totalTokens,
      maxTokens,
      modelMaxTokens: model?.max_context_length ?? null,
      manualLimit,
      systemTokens: sysTokens,
      historyTokens,
      attachmentTokens: opts.attachmentTokens,
      tokensPerSec: this.lastTokensPerSec,
    });
  }

  public async openContextConfig(): Promise<void> {
    const cfgPath = await ensureContextConfigPath();
    if (!cfgPath) {
      vscode.window.showInformationMessage(
        'Open a workspace folder to edit .studio_companion/config/context_config.json.'
      );
      return;
    }
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(cfgPath));
    await vscode.window.showTextDocument(doc, { preview: false });
  }
}
