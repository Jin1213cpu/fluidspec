import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import { Type } from '@sinclair/typebox'

export const healthRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.get(
    '/health',
    {
      schema: {
        response: {
          200: Type.Object({
            status: Type.String(),
            version: Type.String(),
            uptime: Type.Number(),
          }),
        },
      },
    },
    async () => ({
      status: 'ok',
      version: '0.1.0',
      uptime: process.uptime(),
    }),
  )

  app.get(
    '/health/db',
    {
      schema: {
        response: {
          200: Type.Object({ db: Type.String() }),
          503: Type.Object({ db: Type.String() }),
        },
      },
    },
    async () => {
      try {
        // 后续接入 Prisma 后检查数据库连接
        return { db: 'connected' }
      } catch {
        return { db: 'disconnected' }
      }
    },
  )
}
