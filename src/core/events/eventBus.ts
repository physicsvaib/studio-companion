import { EscalationInfo } from '../../engine/loop/loopHelpers';
import { ToolCall } from '../../infra/llm/types';

export interface AgentEventMap {
  'tool:start': { call: ToolCall; requiresApproval: boolean; isEscalation?: boolean };
  'tool:finish': { callId: string; output: string };
  'file:mutated': { filePath: string; tool: string };
  'escalation:needed': EscalationInfo;
  'session:updated': { sessionId: string | null };
  'status:changed': { status: string; phase?: string };
}

export type AgentEventName = keyof AgentEventMap;
type Listener<K extends AgentEventName> = (payload: AgentEventMap[K]) => void;

export class AgentEventBus {
  private readonly listeners = new Map<AgentEventName, Set<Listener<never>>>();

  on<K extends AgentEventName>(event: K, fn: Listener<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(fn as Listener<never>);
    return () => this.off(event, fn);
  }

  off<K extends AgentEventName>(event: K, fn: Listener<K>): void {
    this.listeners.get(event)?.delete(fn as Listener<never>);
  }

  emit<K extends AgentEventName>(event: K, payload: AgentEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of Array.from(set)) {
      try { (fn as Listener<K>)(payload); } catch { /* isolate subscriber errors */ }
    }
  }

  listenerCount(event: AgentEventName): number {
    return this.listeners.get(event)?.size ?? 0;
  }
}

export const agentEventBus = new AgentEventBus();
