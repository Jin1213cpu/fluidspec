import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import { TEMPLATE_CATEGORIES } from '@fluidspec/shared'
import { Type } from '@sinclair/typebox'
import { prisma } from '../lib/prisma.js'

// ── Schema ──
const Categories = TEMPLATE_CATEGORIES.map((c) => Type.Literal(c))
const TemplateIdParams = Type.Object({ id: Type.String() })

const ErrorResponse = Type.Object({ error: Type.String() })

const TemplateInputSchema = Type.Object({
  key: Type.String(),
  label: Type.String(),
  type: Type.Union([
    Type.Literal('string'),
    Type.Literal('number'),
    Type.Literal('boolean'),
    Type.Literal('enum'),
  ]),
  options: Type.Optional(Type.Array(Type.String())),
  default: Type.Optional(Type.Unknown()),
  required: Type.Optional(Type.Boolean()),
})

const GraphNodeSchema = Type.Object({
  id: Type.String(),
  agent: Type.String(),
  input: Type.Unknown(),
  approval: Type.Optional(Type.Boolean()),
})

const TemplateCreateBody = Type.Object({
  name: Type.String({ minLength: 1 }),
  slug: Type.String({ minLength: 1 }),
  description: Type.Optional(Type.String()),
  category: Type.Union(Categories),
  inputs: Type.Array(TemplateInputSchema),
  graph: Type.Object({ nodes: Type.Array(GraphNodeSchema) }),
  pricing: Type.Object({
    mode: Type.Union([Type.Literal('free'), Type.Literal('credits'), Type.Literal('subscription')]),
    price: Type.Optional(Type.Number()),
    devShare: Type.Optional(Type.Number()),
  }),
  derivedFrom: Type.Optional(Type.String()),
})

const TemplateUpdateBody = Type.Partial(TemplateCreateBody)

// 列表项（description 允许 null）
const TemplateListItem = Type.Object({
  id: Type.String(),
  name: Type.String(),
  slug: Type.String(),
  category: Type.String(),
  description: Type.Union([Type.String(), Type.Null()]),
  status: Type.String(),
  version: Type.String(),
  pricing: Type.Unknown(),
  stats: Type.Unknown(),
  createdAt: Type.String(),
})

// 详情项
const TemplateDetail = Type.Object({
  id: Type.String(),
  name: Type.String(),
  slug: Type.String(),
  category: Type.String(),
  description: Type.Union([Type.String(), Type.Null()]),
  authorId: Type.String(),
  status: Type.String(),
  version: Type.String(),
  inputs: Type.Unknown(),
  graph: Type.Unknown(),
  pricing: Type.Unknown(),
  stats: Type.Unknown(),
  derivedFrom: Type.Union([Type.String(), Type.Null()]),
  rejectReason: Type.Union([Type.String(), Type.Null()]),
  createdAt: Type.String(),
  updatedAt: Type.String(),
})

const StatusResult = Type.Object({ id: Type.String(), status: Type.String() })

// ── M2 响应 schema ──
const RejectBody = Type.Object({ reason: Type.String({ minLength: 1 }) })

const SmokeCheck = Type.Object({
  name: Type.String(),
  pass: Type.Boolean(),
  message: Type.Optional(Type.String()),
})
const SmokeResult = Type.Object({
  ok: Type.Boolean(),
  checks: Type.Array(SmokeCheck),
  templateId: Type.String(),
})

const ReviewItem = Type.Object({
  id: Type.String(),
  authorId: Type.String(),
  rating: Type.Number(),
  comment: Type.Union([Type.String(), Type.Null()]),
  createdAt: Type.String(),
})
const ReviewListResult = Type.Object({
  items: Type.Array(ReviewItem),
  total: Type.Number(),
})
const ReviewCreateResult = Type.Object({
  id: Type.String(),
  rating: Type.Number(),
  templateId: Type.String(),
})
const ReviewCreateBody = Type.Object({
  rating: Type.Integer({ minimum: 1, maximum: 5 }),
  comment: Type.Optional(Type.String()),
})

// ── 路由 ──
export const templateRoutes: FastifyPluginAsyncTypebox = async (app) => {
  // GET /api/templates —— 市场列表
  app.get(
    '/',
    {
      schema: {
        querystring: Type.Object({
          category: Type.Optional(Type.String()),
          q: Type.Optional(Type.String()),
          status: Type.Optional(Type.String()),
          limit: Type.Optional(Type.Number({ default: 20 })),
          offset: Type.Optional(Type.Number({ default: 0 })),
        }),
        response: {
          200: Type.Object({
            items: Type.Array(TemplateListItem),
            total: Type.Number(),
          }),
        },
      },
    },
    async (req) => {
      const { category, q, status, limit, offset } = req.query
      const where: Record<string, unknown> = {}

      if (category) where.category = category
      if (status) where.status = status
      else where.status = 'published'

      if (q) {
        where.OR = [{ name: { contains: q } }, { description: { contains: q } }]
      }

      const [items, total] = await Promise.all([
        prisma.template.findMany({
          where,
          take: limit,
          skip: offset,
          orderBy: { createdAt: 'desc' },
        }),
        prisma.template.count({ where }),
      ])

      return {
        items: items.map((t) => ({
          id: t.id,
          name: t.name,
          slug: t.slug,
          category: t.category,
          description: t.description,
          status: t.status,
          version: t.version,
          pricing: t.pricing,
          stats: t.stats,
          createdAt: t.createdAt.toISOString(),
        })),
        total,
      }
    },
  )

  // GET /api/templates/:id —— 详情
  app.get(
    '/:id',
    {
      schema: {
        params: TemplateIdParams,
        response: {
          200: TemplateDetail,
          404: ErrorResponse,
        },
      },
    },
    async (req, reply) => {
      const t = await prisma.template.findUnique({ where: { id: req.params.id } })

      if (!t) {
        reply.code(404)
        return { error: 'template not found' }
      }

      return {
        id: t.id,
        name: t.name,
        slug: t.slug,
        category: t.category,
        description: t.description,
        authorId: t.authorId,
        status: t.status,
        version: t.version,
        inputs: t.inputs,
        graph: t.graph,
        pricing: t.pricing,
        stats: t.stats,
        derivedFrom: t.derivedFrom,
        rejectReason: t.rejectReason,
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
      }
    },
  )

  // POST /api/templates —— 创建草稿
  app.post(
    '/',
    {
      schema: {
        body: TemplateCreateBody,
        response: {
          201: StatusResult,
        },
      },
    },
    async (req, reply) => {
      const authorId = 'dev_demo' // TODO: 接入 Better Auth

      const t = await prisma.template.create({
        data: {
          name: req.body.name,
          slug: req.body.slug,
          description: req.body.description ?? null,
          category: req.body.category,
          authorId,
          inputs: req.body.inputs as object,
          graph: req.body.graph as object,
          pricing: req.body.pricing as object,
          derivedFrom: req.body.derivedFrom ?? null,
          status: 'draft',
        },
      })

      reply.code(201)
      return { id: t.id, status: t.status }
    },
  )

  // PATCH /api/templates/:id —— 更新草稿
  app.patch(
    '/:id',
    {
      schema: {
        params: TemplateIdParams,
        body: TemplateUpdateBody,
        response: {
          200: StatusResult,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
    },
    async (req, reply) => {
      const t = await prisma.template.findUnique({ where: { id: req.params.id } })

      if (!t) {
        reply.code(404)
        return { error: 'template not found' }
      }

      if (['published', 'pending_review'].includes(t.status)) {
        reply.code(409)
        return { error: `template is locked for editing (status: ${t.status})` }
      }

      const data: Record<string, unknown> = {}
      if (req.body.name !== undefined) data.name = req.body.name
      if (req.body.description !== undefined) data.description = req.body.description
      if (req.body.category !== undefined) data.category = req.body.category
      if (req.body.inputs !== undefined) data.inputs = req.body.inputs
      if (req.body.graph !== undefined) data.graph = req.body.graph
      if (req.body.pricing !== undefined) data.pricing = req.body.pricing

      const updated = await prisma.template.update({
        where: { id: req.params.id },
        data,
      })

      return { id: updated.id, status: updated.status }
    },
  )

  // POST /api/templates/:id/submit —— 提交审核
  app.post(
    '/:id/submit',
    {
      schema: {
        params: TemplateIdParams,
        response: {
          200: StatusResult,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
    },
    async (req, reply) => {
      const t = await prisma.template.findUnique({ where: { id: req.params.id } })

      if (!t) {
        reply.code(404)
        return { error: 'template not found' }
      }

      if (t.status !== 'draft' && t.status !== 'rejected') {
        reply.code(409)
        return { error: `cannot submit from status: ${t.status}` }
      }

      const updated = await prisma.template.update({
        where: { id: req.params.id },
        data: { status: 'pending_review' },
      })

      return { id: updated.id, status: updated.status }
    },
  )

  // POST /api/templates/:id/publish —— 上架（admin）
  app.post(
    '/:id/publish',
    {
      schema: {
        params: TemplateIdParams,
        response: {
          200: StatusResult,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
    },
    async (req, reply) => {
      const t = await prisma.template.findUnique({ where: { id: req.params.id } })

      if (!t) {
        reply.code(404)
        return { error: 'template not found' }
      }

      if (t.status !== 'pending_review') {
        reply.code(409)
        return { error: `cannot publish from status: ${t.status}` }
      }

      // TODO: 接入权限系统后必须是 admin

      const updated = await prisma.template.update({
        where: { id: req.params.id },
        data: { status: 'published' },
      })

      return { id: updated.id, status: updated.status }
    },
  )

  // POST /api/templates/:id/deprecate —— 下架
  app.post(
    '/:id/deprecate',
    {
      schema: {
        params: TemplateIdParams,
        response: {
          200: StatusResult,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
    },
    async (req, reply) => {
      const t = await prisma.template.findUnique({ where: { id: req.params.id } })

      if (!t) {
        reply.code(404)
        return { error: 'template not found' }
      }

      if (t.status !== 'published') {
        reply.code(409)
        return { error: `cannot deprecate from status: ${t.status}` }
      }

      const updated = await prisma.template.update({
        where: { id: req.params.id },
        data: { status: 'deprecated' },
      })

      return { id: updated.id, status: updated.status }
    },
  )

  // POST /api/templates/:id/reject —— 审核拒绝（admin）
  app.post(
    '/:id/reject',
    {
      schema: {
        params: TemplateIdParams,
        body: RejectBody,
        response: {
          200: StatusResult,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
    },
    async (req, reply) => {
      const t = await prisma.template.findUnique({ where: { id: req.params.id } })

      if (!t) {
        reply.code(404)
        return { error: 'template not found' }
      }

      if (t.status !== 'pending_review') {
        reply.code(409)
        return { error: `cannot reject from status: ${t.status}` }
      }

      // TODO: 接入权限系统后必须是 admin

      const updated = await prisma.template.update({
        where: { id: req.params.id },
        data: { status: 'rejected', rejectReason: req.body.reason },
      })

      return { id: updated.id, status: updated.status }
    },
  )

  // POST /api/templates/:id/unpublish —— 作者下架
  app.post(
    '/:id/unpublish',
    {
      schema: {
        params: TemplateIdParams,
        response: {
          200: StatusResult,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
    },
    async (req, reply) => {
      const t = await prisma.template.findUnique({ where: { id: req.params.id } })

      if (!t) {
        reply.code(404)
        return { error: 'template not found' }
      }

      if (t.status !== 'published') {
        reply.code(409)
        return { error: `cannot unpublish from status: ${t.status}` }
      }

      const updated = await prisma.template.update({
        where: { id: req.params.id },
        data: { status: 'unpublished' },
      })

      return { id: updated.id, status: updated.status }
    },
  )

  // POST /api/templates/:id/smoke-test —— 结构冒烟测试（纯校验，不执行）
  app.post(
    '/:id/smoke-test',
    {
      schema: {
        params: TemplateIdParams,
        response: {
          200: SmokeResult,
          404: ErrorResponse,
        },
      },
    },
    async (req, reply) => {
      const t = await prisma.template.findUnique({ where: { id: req.params.id } })

      if (!t) {
        reply.code(404)
        return { error: 'template not found' }
      }

      const checks: Array<{ name: string; pass: boolean; message?: string }> = []
      const inputs = (t.inputs ?? []) as Array<{
        key: string
        required?: boolean
        default?: unknown
      }>
      const nodes =
        (t.graph as { nodes?: Array<{ id: string; agent: string; input?: unknown }> })?.nodes ?? []
      const pricing = (t.pricing ?? {}) as { mode?: string; price?: number; devShare?: number }

      // 1. inputs: 唯一非空 key
      const keys = inputs.map((i) => i.key)
      const dupKeys = keys.filter((k, idx) => keys.indexOf(k) !== idx)
      const emptyKey = inputs.some((i) => !i.key || i.key.trim() === '')
      checks.push({
        name: 'inputs-keys-unique',
        pass: dupKeys.length === 0 && !emptyKey,
        message:
          dupKeys.length > 0
            ? `duplicate keys: ${dupKeys.join(', ')}`
            : emptyKey
              ? 'input with empty key'
              : undefined,
      })

      // 2. inputs: required 必须可满足（有 default 或非 required）
      const unresolvableRequired = inputs.filter((i) => i.required && i.default === undefined)
      checks.push({
        name: 'inputs-required-resolvable',
        pass: unresolvableRequired.length === 0,
        message:
          unresolvableRequired.length > 0
            ? `required inputs without default: ${unresolvableRequired.map((i) => i.key).join(', ')}`
            : undefined,
      })

      // 3. graph: 非空、节点 id/agent 非空、id 唯一
      const nodeIds = nodes.map((n) => n.id)
      const dupNodeIds = nodeIds.filter((id, idx) => nodeIds.indexOf(id) !== idx)
      const invalidNode = nodes.some(
        (n) => !n.id || n.id.trim() === '' || !n.agent || n.agent.trim() === '',
      )
      checks.push({
        name: 'graph-nodes-valid',
        pass: nodes.length > 0 && dupNodeIds.length === 0 && !invalidNode,
        message:
          nodes.length === 0
            ? 'graph has no nodes'
            : dupNodeIds.length > 0
              ? `duplicate node ids: ${dupNodeIds.join(', ')}`
              : invalidNode
                ? 'node with empty id or agent'
                : undefined,
      })

      // 4. graph: 输入引用必须指向存在的节点
      const refPattern = /^\{\{(\w+)\.output\}\}$/
      const missingRefs: string[] = []
      for (const n of nodes) {
        if (typeof n.input === 'string') {
          const m = n.input.match(refPattern)
          if (m && !nodeIds.includes(m[1])) missingRefs.push(`${n.id} -> {{${m[1]}.output}}`)
        }
      }
      checks.push({
        name: 'graph-input-references',
        pass: missingRefs.length === 0,
        message:
          missingRefs.length > 0 ? `missing node refs: ${missingRefs.join('; ')}` : undefined,
      })

      // 5. pricing: credits 必须有正价；devShare 0..1
      let pricingOk = true
      let pricingMsg: string | undefined
      if (pricing.mode === 'credits' && (typeof pricing.price !== 'number' || pricing.price <= 0)) {
        pricingOk = false
        pricingMsg = 'credits mode requires a positive price'
      }
      if (pricing.devShare !== undefined && (pricing.devShare < 0 || pricing.devShare > 1)) {
        pricingOk = false
        pricingMsg = pricingMsg ?? 'devShare must be between 0 and 1'
      }
      checks.push({
        name: 'pricing-valid',
        pass: pricingOk,
        message: pricingMsg,
      })

      return {
        ok: checks.every((c) => c.pass),
        checks,
        templateId: t.id,
      }
    },
  )

  // GET /api/templates/:id/reviews —— 评论列表
  app.get(
    '/:id/reviews',
    {
      schema: {
        params: TemplateIdParams,
        querystring: Type.Object({
          limit: Type.Optional(Type.Number({ default: 20 })),
          offset: Type.Optional(Type.Number({ default: 0 })),
        }),
        response: {
          200: ReviewListResult,
          404: ErrorResponse,
        },
      },
    },
    async (req, reply) => {
      const t = await prisma.template.findUnique({ where: { id: req.params.id } })

      if (!t) {
        reply.code(404)
        return { error: 'template not found' }
      }

      const { limit, offset } = req.query
      const [items, total] = await Promise.all([
        prisma.templateReview.findMany({
          where: { templateId: req.params.id },
          take: limit,
          skip: offset,
          orderBy: { createdAt: 'desc' },
        }),
        prisma.templateReview.count({ where: { templateId: req.params.id } }),
      ])

      return {
        items: items.map((r) => ({
          id: r.id,
          authorId: r.authorId,
          rating: r.rating,
          comment: r.comment,
          createdAt: r.createdAt.toISOString(),
        })),
        total,
      }
    },
  )

  // POST /api/templates/:id/reviews —— 提交评论 + 重算 stats
  app.post(
    '/:id/reviews',
    {
      schema: {
        params: TemplateIdParams,
        body: ReviewCreateBody,
        response: {
          201: ReviewCreateResult,
          404: ErrorResponse,
        },
      },
    },
    async (req, reply) => {
      const t = await prisma.template.findUnique({ where: { id: req.params.id } })

      if (!t) {
        reply.code(404)
        return { error: 'template not found' }
      }

      const review = await prisma.templateReview.create({
        data: {
          templateId: req.params.id,
          authorId: 'dev_demo', // TODO: 接入 Better Auth
          rating: req.body.rating,
          comment: req.body.comment ?? null,
        },
      })

      // 重算 stats
      const all = await prisma.templateReview.findMany({
        where: { templateId: req.params.id },
        select: { rating: true },
      })
      const count = all.length
      const avg =
        count > 0 ? Math.round((all.reduce((s, r) => s + r.rating, 0) / count) * 10) / 10 : 0
      const existingStats = (t.stats ?? {}) as { uses?: number }
      const stats = {
        uses: existingStats.uses ?? 0,
        rating: avg,
        reviews: count,
      }
      await prisma.template.update({
        where: { id: req.params.id },
        data: { stats: stats as object },
      })

      reply.code(201)
      return { id: review.id, rating: review.rating, templateId: review.templateId }
    },
  )
}
