import { Type } from '@sinclair/typebox'
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import { prisma } from '../lib/prisma.js'
import { TEMPLATE_CATEGORIES } from '@fluidspec/shared'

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
    mode: Type.Union([
      Type.Literal('free'),
      Type.Literal('credits'),
      Type.Literal('subscription'),
    ]),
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
  createdAt: Type.String(),
  updatedAt: Type.String(),
})

const StatusResult = Type.Object({ id: Type.String(), status: Type.String() })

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
        where.OR = [
          { name: { contains: q } },
          { description: { contains: q } },
        ]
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
}