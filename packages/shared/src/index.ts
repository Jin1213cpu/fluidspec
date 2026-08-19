import { Type } from '@sinclair/typebox'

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
  nodes: Type.Array(
    Type.Object({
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
    }),
  ),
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

// ── TemplateSpec（模板市场核心原子）──
// "剪同款"范式：可参数化、可版本化、可派生的 Agent 管线模板定义

export const TemplateInputSchema = Type.Object({
  key: Type.String(),
  label: Type.String(),
  type: Type.Union([
    Type.Literal('string'),
    Type.Literal('number'),
    Type.Literal('boolean'),
    Type.Literal('enum'),
  ]),
  options: Type.Optional(Type.Array(Type.String())),
  min: Type.Optional(Type.Number()),
  max: Type.Optional(Type.Number()),
  default: Type.Optional(Type.Any()),
  required: Type.Boolean({ default: false }),
})

export type TemplateInput = typeof TemplateInputSchema.static

export const GraphNodeSchema = Type.Object({
  id: Type.String(),
  agent: Type.String(),
  input: Type.Any(), // 支持 {{inputs}} / {{node.output}} 模板插值
  approval: Type.Optional(Type.Boolean({ default: false })),
  output: Type.Optional(Type.Any()),
})

export type GraphNode = typeof GraphNodeSchema.static

export const TemplatePricingSchema = Type.Object({
  mode: Type.Union([Type.Literal('free'), Type.Literal('credits'), Type.Literal('subscription')]),
  price: Type.Optional(Type.Number()), // 积分价（mode=credits 时）
  devShare: Type.Optional(Type.Number({ default: 0.7 })), // 开发者分成比例
})

export type TemplatePricing = typeof TemplatePricingSchema.static

export const TemplateSpecSchema = Type.Object({
  id: Type.String(),
  name: Type.String(),
  slug: Type.String(),
  version: Type.String({ default: '1.0.0' }),
  category: Type.String(), // video, design, code, ops, research...
  description: Type.Optional(Type.String()),
  author: Type.String(),
  status: Type.Union([
    Type.Literal('draft'),
    Type.Literal('pending_review'),
    Type.Literal('published'),
    Type.Literal('deprecated'),
    Type.Literal('rejected'),
    Type.Literal('unpublished'),
  ]),
  tags: Type.Array(Type.String()),
  inputs: Type.Array(TemplateInputSchema),
  graph: Type.Object({
    nodes: Type.Array(GraphNodeSchema),
  }),
  pricing: TemplatePricingSchema,
  stats: Type.Optional(
    Type.Object({
      uses: Type.Number({ default: 0 }),
      rating: Type.Number({ default: 0 }),
      reviews: Type.Number({ default: 0 }),
    }),
  ),
  derivedFrom: Type.Optional(Type.String()),
  createdAt: Type.String(),
  updatedAt: Type.String(),
})

export type TemplateSpec = typeof TemplateSpecSchema.static

export const TEMPLATE_CATEGORIES = [
  'video',
  'design',
  'code',
  'ops',
  'research',
  'marketing',
  'other',
] as const

export const TEMPLATE_STATUS = [
  'draft',
  'pending_review',
  'published',
  'deprecated',
  'rejected',
  'unpublished',
] as const
