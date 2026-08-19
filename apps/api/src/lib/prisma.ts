import { PrismaClient } from '@prisma/client'

// Prisma client 单例（dev 热重载时避免重复实例化）
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const prisma = globalForPrisma.prisma ?? new PrismaClient()

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}
