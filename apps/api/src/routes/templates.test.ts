import { afterAll, beforeAll, describe, expect, it } from 'vitest'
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

  it('submit → reject sets rejected with reason', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/templates',
      payload: {
        name: '待驳回模板',
        slug: 'to-be-rejected',
        category: 'video',
        inputs: [{ key: 'name', label: '名称', type: 'string', required: true }],
        graph: { nodes: [{ id: 'n1', agent: 'socratic-spec', input: '{{inputs}}' }] },
        pricing: { mode: 'free' },
      },
    })
    const { id } = JSON.parse(res.body)

    await app.inject({ method: 'POST', url: `/api/templates/${id}/submit` })

    const rejectRes = await app.inject({
      method: 'POST',
      url: `/api/templates/${id}/reject`,
      payload: { reason: '缺少数值校验规则' },
    })
    expect(rejectRes.statusCode).toBe(200)
    expect(JSON.parse(rejectRes.body).status).toBe('rejected')

    const detailRes = await app.inject({ method: 'GET', url: `/api/templates/${id}` })
    expect(JSON.parse(detailRes.body).rejectReason).toBe('缺少数值校验规则')
  })

  it('submit → publish → unpublish sets unpublished', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/templates',
      payload: {
        name: '待下架模板',
        slug: 'to-be-unpublished',
        category: 'video',
        inputs: [{ key: 'name', label: '名称', type: 'string' }],
        graph: { nodes: [{ id: 'n1', agent: 'socratic-spec', input: '{{inputs}}' }] },
        pricing: { mode: 'free' },
      },
    })
    const { id } = JSON.parse(res.body)

    await app.inject({ method: 'POST', url: `/api/templates/${id}/submit` })
    await app.inject({ method: 'POST', url: `/api/templates/${id}/publish` })

    const unpubRes = await app.inject({ method: 'POST', url: `/api/templates/${id}/unpublish` })
    expect(unpubRes.statusCode).toBe(200)
    expect(JSON.parse(unpubRes.body).status).toBe('unpublished')
  })

  it('smoke-test passes on valid template', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/templates',
      payload: {
        name: '冒烟通过模板',
        slug: 'smoke-pass',
        category: 'video',
        inputs: [{ key: 'name', label: '名称', type: 'string', required: true, default: '测试' }],
        graph: {
          nodes: [
            { id: 'n1', agent: 'socratic-spec', input: '{{inputs}}' },
            { id: 'n2', agent: 'video-planner', input: '{{n1.output}}' },
          ],
        },
        pricing: { mode: 'credits', price: 50, devShare: 0.7 },
      },
    })
    const { id } = JSON.parse(res.body)

    const smokeRes = await app.inject({ method: 'POST', url: `/api/templates/${id}/smoke-test` })
    expect(smokeRes.statusCode).toBe(200)
    const body = JSON.parse(smokeRes.body)
    expect(body.ok).toBe(true)
    expect(body.checks.length).toBeGreaterThan(0)
  })

  it('smoke-test fails on missing node reference', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/templates',
      payload: {
        name: '冒烟失败模板',
        slug: 'smoke-fail',
        category: 'video',
        inputs: [{ key: 'name', label: '名称', type: 'string' }],
        graph: {
          nodes: [{ id: 'n1', agent: 'socratic-spec', input: '{{n9.output}}' }],
        },
        pricing: { mode: 'free' },
      },
    })
    const { id } = JSON.parse(res.body)

    const smokeRes = await app.inject({ method: 'POST', url: `/api/templates/${id}/smoke-test` })
    const body = JSON.parse(smokeRes.body)
    expect(body.ok).toBe(false)
    const graphCheck = body.checks.find(
      (c: { name: string }) => c.name === 'graph-input-references',
    )
    expect(graphCheck.pass).toBe(false)
  })

  it('reviews: post then list returns it, stats updated', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/templates',
      payload: {
        name: '评论模板',
        slug: 'with-reviews',
        category: 'video',
        inputs: [{ key: 'name', label: '名称', type: 'string' }],
        graph: { nodes: [{ id: 'n1', agent: 'socratic-spec', input: '{{inputs}}' }] },
        pricing: { mode: 'free' },
      },
    })
    const { id } = JSON.parse(res.body)

    const postRes = await app.inject({
      method: 'POST',
      url: `/api/templates/${id}/reviews`,
      payload: { rating: 5, comment: '很好用' },
    })
    expect(postRes.statusCode).toBe(201)

    const postRes2 = await app.inject({
      method: 'POST',
      url: `/api/templates/${id}/reviews`,
      payload: { rating: 4, comment: '不错' },
    })
    expect(postRes2.statusCode).toBe(201)

    const listRes = await app.inject({ method: 'GET', url: `/api/templates/${id}/reviews` })
    const list = JSON.parse(listRes.body)
    expect(list.total).toBe(2)
    expect(list.items[0].rating).toBe(4)

    const detailRes = await app.inject({ method: 'GET', url: `/api/templates/${id}` })
    const detail = JSON.parse(detailRes.body)
    expect(detail.stats.reviews).toBe(2)
    expect(detail.stats.rating).toBe(4.5)
  })
})
