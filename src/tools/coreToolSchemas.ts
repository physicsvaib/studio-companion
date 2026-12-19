import { ToolDefinition } from '../infra/llm/types';
import { CORE_EDIT_TOOLS } from './coreEditSchemas';
import { CORE_READ_TOOLS } from './coreReadSchemas';

export const CORE_TOOLS: ToolDefinition[] = [...CORE_READ_TOOLS, ...CORE_EDIT_TOOLS];
