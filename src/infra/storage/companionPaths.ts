import * as fs from 'fs';
import * as path from 'path';
import { getRuntimeHost } from '../../core/host/runtimeHost';

export function getWorkspaceRootPath(): string | null {
  return getRuntimeHost().getWorkspaceRoot() ?? null;
}

export function getConfigDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'config');
}

export function getScratchDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'scratch_pad');
}

export function getExtensionsDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'extensions');
}

export function getMcpsDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'extensions', 'mcps');
}

export function getMcpConfigPath(root: string): string {
  return path.join(root, '.studio_companion', 'extensions', 'mcps', 'mcp.json');
}

export function getSkillsDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'extensions', 'skills');
}

export function getPromptsDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'extensions', 'prompts');
}

export function getPersonasDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'config', 'personas');
}

export function getLegacyPersonasDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'personas');
}

export function getPipelinesDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'config', 'pipelines');
}

export function getLegacyPipelinesDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'pipelines');
}

export function getSessionsDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'scratch_pad', 'sessions');
}

export function getLegacySessionsDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'sessions');
}

export function getProjectPadDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'scratch_pad', 'project_pad');
}

export function getHarnessDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'scratch_pad', 'harness');
}

export function getExportsDirPath(root: string): string {
  return path.join(root, '.studio_companion', 'scratch_pad', 'exports');
}

export function ensureDirSync(dirPath: string): void {
  if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });
}
