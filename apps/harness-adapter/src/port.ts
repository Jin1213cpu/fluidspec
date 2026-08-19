import type { ExecutionGraph, TaskSpec } from '@fluidspec/shared'

// ── AgentRuntimePort 接口 ──
// 业务服务只依赖此接口，不依赖任何具体 runtime 实现。
// 这是隔离 DeepSeek Harness / 其他 runtime 的关键抽象。

export interface Policy {
  maxCost: number
  requiresApprovalFor: string[]
  workspaceScope: string
}

export interface ToolCallProposal {
  tool: string
  args: Record<string, unknown>
  estimatedCost: number
  requiresApproval: boolean
}

export interface ApprovalDecision {
  approved: boolean
  reason?: string
  approvedBy: string
}

export type RunId = string

export interface AgentEvent {
  type: 'system' | 'model' | 'tool_call' | 'tool_result' | 'subagent' | 'error'
  timestamp: string
  data: Record<string, unknown>
}

export interface Trajectory {
  events: AgentEvent[]
  totalCost: number
}

export interface Evidence {
  runId: RunId
  trajectory: Trajectory
  contextInjected: string[]
}

// 首批稳定能力（来自 software-development-strategy.md §2.1）
export interface AgentRuntimePort {
  startRun(spec: TaskSpec, policy: Policy): Promise<RunId>
  streamEvents(runId: RunId): AsyncIterable<AgentEvent>
  proposeToolCall(runId: RunId): Promise<ToolCallProposal>
  approveOrDeny(runId: RunId, decision: ApprovalDecision): Promise<void>
  cancelRun(runId: RunId): Promise<void>
  resumeRun(runId: RunId): Promise<void>
  readTrajectory(runId: RunId): Promise<Trajectory>
  exportRunEvidence(runId: RunId): Promise<Evidence>
  executeGraph(graph: ExecutionGraph, policy: Policy): Promise<RunId>
}
