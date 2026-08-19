import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import { Type } from '@sinclair/typebox'

export const projectRoutes: FastifyPluginAsyncTypebox = async (app) => {
  // GET /api/projects
  app.get(
    '/',
    {
      schema: {
        response: {
          200: Type.Array(
            Type.Object({
              id: Type.String(),
              name: Type.String(),
              createdAt: Type.String(),
            }),
          ),
        },
      },
    },
    async () => {
      // TODO: 接入 Prisma
      return []
    },
  )

  // POST /api/projects
  app.post(
    '/',
    {
      schema: {
        body: Type.Object({
          name: Type.String({ minLength: 1 }),
          description: Type.Optional(Type.String()),
        }),
        response: {
          201: Type.Object({
            id: Type.String(),
            name: Type.String(),
          }),
        },
      },
    },
    async (req, reply) => {
      // TODO: 接入 Prisma
      reply.code(201)
      return { id: 'pending', name: req.body.name }
    },
  )
}
