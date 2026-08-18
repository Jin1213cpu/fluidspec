import Fastify from 'fastify'
import { TypeBoxTypeProvider } from '@fastify/type-provider-typebox'
import cors from '@fastify/cors'
import { healthRoutes } from './routes/health.js'
import { projectRoutes } from './routes/projects.js'
import { authRoutes } from './routes/auth.js'

const server = Fastify({
  logger: {
    level: process.env.LOG_LEVEL ?? 'info',
    transport: {
      target: 'pino-pretty',
      options: { colorize: true },
    },
  },
}).withTypeProvider<TypeBoxTypeProvider>()

// ── Plugins ──
await server.register(cors, { origin: true })

// ── Routes ──
await server.register(healthRoutes, { prefix: '/api' })
await server.register(projectRoutes, { prefix: '/api/projects' })
await server.register(authRoutes, { prefix: '/api/auth' })

// ── Start ──
const PORT = parseInt(process.env.PORT ?? '3000', 10)
const HOST = process.env.HOST ?? '0.0.0.0'

try {
  await server.listen({ port: PORT, host: HOST })
  server.log.info(`FluidSpec API running at http://${HOST}:${PORT}`)
} catch (err) {
  server.log.fatal(err)
  process.exit(1)
}