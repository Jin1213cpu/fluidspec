import { describe, expect, it } from 'vitest'
import { buildApp } from '../app.js'

describe('GET /api/health', () => {
  it('returns ok status with version', async () => {
    const app = await buildApp()

    const res = await app.inject({
      method: 'GET',
      url: '/api/health',
    })

    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    expect(body.status).toBe('ok')
    expect(body.version).toBe('0.1.0')
    expect(typeof body.uptime).toBe('number')
  })
})

describe('GET /api/health/db', () => {
  it('returns db status', async () => {
    const app = await buildApp()

    const res = await app.inject({
      method: 'GET',
      url: '/api/health/db',
    })

    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    // 没有 DB 时返回 disconnected
    expect(body).toHaveProperty('db')
  })
})
