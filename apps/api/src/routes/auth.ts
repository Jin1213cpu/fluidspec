import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import { Type } from '@sinclair/typebox'

export const authRoutes: FastifyPluginAsyncTypebox = async (app) => {
  // GET /api/auth/me
  app.get(
    '/me',
    {
      schema: {
        response: {
          200: Type.Object({
            user: Type.Optional(
              Type.Object({
                id: Type.String(),
                email: Type.String(),
                name: Type.String(),
              }),
            ),
          }),
        },
      },
    },
    async () => {
      // TODO: 接入 Better Auth
      return { user: undefined }
    },
  )
}
