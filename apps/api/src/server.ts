import { buildApp } from './app.js'

const PORT = Number.parseInt(process.env.PORT ?? '3000', 10)
const HOST = process.env.HOST ?? '0.0.0.0'

const app = await buildApp()

try {
  await app.listen({ port: PORT, host: HOST })
  app.log.info(`FluidSpec API running at http://${HOST}:${PORT}`)
} catch (err) {
  app.log.fatal(err)
  process.exit(1)
}
