import { getRuntimeHost } from '../../core/host/runtimeHost';

export function getActiveWorkspaceRootPath(): string | undefined {
  return getRuntimeHost().getWorkspaceRoot();
}
