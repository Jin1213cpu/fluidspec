import { Type, type TSchema } from '@sinclair/typebox'

// ── TaskSpec ──
export const TaskSpecSchema = Type.Object({
  goal: Type.String(),
  audience: Type.Array(Type.String()),
  deliverables: Type.Array(Type.String()),
  constraints: Type.Object({
    budget: Type.Optional(Type.Number()),
    deadline: Type.Optional(Type.String()),
    privacy: Type.String({ default: 'standard' }),
    platforms: Type.Array(Type.String()),
  }),
  successCriteria: Type.Array(Type.String()),
  assumptions: Type.Array(Type.String()),
  unknowns: Type.Array(Type.String()),
  nonGoals: Type.Array(Type.String()),
  approvalState: Type.Union([
    Type.Literal('draft'),
    Type.Literal('awaiting_approval'),
    Type.Literal('approved'),
    Type.Literal('rejected'),
  ]),
})

export type TaskSpec = typeof TaskSpecSchema.static

// ── ExecutionGraph ──
export const ExecutionGraphSchema = Type.Object({
  nodes: Type.Array(Type.Object({
    id: Type.String(),
    type: Type.String(),
    agent: Type.String(),
    input: Type.Any(),
    output: Type.Optional(Type.Any()),
    status: Type.Union([
      Type.Literal('pending'),
      Type.Literal('running'),
      Type.Literal('completed'),
      Type.Literal('failed'),
      Type.Literal('awaiting_approval'),
    ]),
    dependsOn: Type.Array(Type.String()),
    cost: Type.Optional(Type.Number()),
  })),
})

export type ExecutionGraph = typeof ExecutionGraphSchema.static

// ── UISchema ──
export const UISchemaBlockSchema = Type.Object({
  type: Type.Union([
    Type.Literal('question_card'),
    Type.Literal('spec_card'),
    Type.Literal('script_editor'),
    Type.Literal('storyboard_grid'),
    Type.Literal('provider_comparison'),
    Type.Literal('cost_meter'),
    Type.Literal('approval_gate'),
    Type.Literal('artifact_preview'),
    Type.Literal('job_timeline'),
  ]),
  dataRef: Type.String(),
})

export const UISchemaSchema = Type.Object({
  surface: Type.String(),
  layout: Type.String(),
  blocks: Type.Array(UISchemaBlockSchema),
})

export type UISchema = typeof UISchemaSchema.static

// ── ProviderRoute ──
export const ProviderRouteSchema = Type.Object({
  provider: Type.String(),
  capability: Type.String(),
  model: Type.Optional(Type.String()),
  region: Type.Optional(Type.String()),
  pricing: Type.Object({
    unit: Type.String(),
    costPerUnit: Type.Number(),
    currency: Type.String({ default: 'CNY' }),
  }),
  quality: Type.Optional(Type.String()),
  subsidyEligible: Type.Boolean({ default: false }),
})

export type ProviderRoute = typeof ProviderRouteSchema.static

// ── ComputeRecord ──
export const ComputeRecordSchema = Type.Object({
  tenantId: Type.String(),
  projectId: Type.String(),
  taskId: Type.Optional(Type.String()),
  provider: Type.String(),
  capability: Type.String(),
  model: Type.Optional(Type.String()),
  inputUnits: Type.Number(),
  unitType: Type.Union([
    Type.Literal('tokens'),
    Type.Literal('gpu-hours'),
    Type.Literal('api-calls'),
  ]),
  rawCost: Type.Number(),
  contractId: Type.Optional(Type.String()),
  invoiceId: Type.Optional(Type.String()),
  subsidyEligible: Type.Boolean({ default: false }),
})

export type ComputeRecord = typeof ComputeRecordSchema.static