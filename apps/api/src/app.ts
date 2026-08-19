import cors from '@fastify/cors'
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox'
import Fastify from 'fastify'
import { authRoutes } from './routes/auth.js'
import { healthRoutes } from './routes/health.js'
import { projectRoutes } from './routes/projects.js'
import { templateRoutes } from './routes/templates.js'

export async function buildApp() {
  const isTest = process.env.NODE_ENV === 'test'

  const app = Fastify({
    logger: isTest
      ? false // 测试环境不用 pino-pretty，避免 transport 报错
      : {
          level: process.env.LOG_LEVEL ?? 'info',
          transport: {
            target: 'pino-pretty',
            options: { colorize: true },
          },
        },
  }).withTypeProvider<TypeBoxTypeProvider>()

  // Plugins
  await app.register(cors, { origin: true })

  // Routes
  await app.register(healthRoutes, { prefix: '/api' })
  await app.register(projectRoutes, { prefix: '/api/projects' })
  await app.register(authRoutes, { prefix: '/api/auth' })
  await app.register(templateRoutes, { prefix: '/api/templates' })

  return app
}
