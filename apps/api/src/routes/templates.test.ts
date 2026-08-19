import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { buildApp } from '../app.js'

// 模板市场测试需要 PostgreSQL。本地没装 Docker/DB 时优雅跳过，
// CI 里 services.postgres 已启动，会完整运行。
// 检测方式：尝试连接数据库，失败则整体 skip。

const dbAvailable = await (async () => {
  try {
    const { prisma } = await import('../lib/prisma.js')
    await prisma.$queryRaw`SELECT 1`
    return true
  } catch {
    return false
  }
})()

describe.skipIf(!dbAvailable)('Template Marketplace API', () => {
  let app: Awaited<ReturnType<typeof buildApp>>
  let createdTemplateId: string

  beforeAll(async () => {
    app = await buildApp()
  })

  afterAll(async () => {
    await app.close()
  })

  it('GET /api/templates returns list', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/templates' })
    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    expect(body.items).toBeInstanceOf(Array)
  })

  it('POST /api/templates creates a draft template', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/templates',
      payload: {
        name: '咖啡店探店视频',
        slug: 'coffee-shop-review',
        category: 'video',
        description: '咖啡店探店短视频模板',
        inputs: [
          { key: 'shopName', label: '店名', type: 'string', required: true },
          { key: 'budget', label: '预算', type: 'number', default: 500 },
        ],
        graph: {
          nodes: [
            { id: 'n1', agent: 'socratic-spec', input: '{{inputs}}' },
            { id: 'n2', agent: 'video-planner', input: '{{n1.output}}' },
          ],
        },
        pricing: { mode: 'credits', price: 50, devShare: 0.7 },
      },
    })

    expect(res.statusCode).toBe(201)
    const body = JSON.parse(res.body)
    expect(body.status).toBe('draft')
    createdTemplateId = body.id
  })

  it('GET /api/templates/:id returns created template', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/templates/${createdTemplateId}`,
    })
    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    expect(body.name).toBe('咖啡店探店视频')
    expect(body.category).toBe('video')
  })

  it('submit → publish lifecycle works', async () => {
    const submitRes = await app.inject({
      method: 'POST',
      url: `/api/templates/${createdTemplateId}/submit`,
    })
    expect(submitRes.statusCode).toBe(200)
    expect(JSON.parse(submitRes.body).status).toBe('pending_review')

    const publishRes = await app.inject({
      method: 'POST',
      url: `/api/templates/${createdTemplateId}/publish`,
    })
    expect(publishRes.statusCode).toBe(200)
    expect(JSON.parse(publishRes.body).status).toBe('published')
  })

  it('published template appears in market list', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/templates' })
    const body = JSON.parse(res.body)
    const found = body.items.some((t: { id: string }) => t.id === createdTemplateId)
    expect(found).toBe(true)
  })

  it('deprecate removes from published list', async () => {
    const depRes = await app.inject({
      method: 'POST',
      url: `/api/templates/${createdTemplateId}/deprecate`,
    })
    expect(depRes.statusCode).toBe(200)

    const res = await app.inject({ method: 'GET', url: '/api/templates' })
    const body = JSON.parse(res.body)
    const found = body.items.some((t: { id: string }) => t.id === createdTemplateId)
    expect(found).toBe(false)
  })
})
