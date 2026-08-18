# FluidSpec — AI Native 意图到执行工作流平台

## 快速开始

```bash
# 1. 装 WSL2 + Docker Desktop（首次）
wsl --install -d Ubuntu-22.04
# 然后安装 Docker Desktop for Windows

# 2. 启动基础设施
docker compose -f docker/docker-compose.yml up -d

# 3. 安装依赖
pnpm install

# 4. 初始化数据库
cd apps/api
pnpm prisma db push
pnpm prisma db seed

# 5. 启动开发服务器
pnpm dev
```

## 项目结构

```
FluidSpec/
├── apps/
│   ├── api/              # 后端 (Fastify + TypeScript)
│   ├── web/              # 前端 (React + Vite + Tailwind)
│   └── harness-adapter/  # DeepSeek Harness 集成层
├── packages/
│   └── shared/           # 共享类型/工具
├── docker/               # Docker Compose 编排
├── workers/              # 沙箱 worker（GPU 推理等）
├── infra/                # 部署配置
└── .github/workflows/    # CI/CD
```

## AI 辅助开发流水线

1. **你在对话里描述需求**
2. **我写代码 + 提交**
3. **你 review / 测试**
4. **我根据反馈迭代**
5. **验证通过后合并**

## 技术栈

| 层 | 选型 |
|----|------|
| 前端 | React 19 + Vite + Tailwind + TS |
| 后端 | Node 24 + Fastify + TypeBox |
| 数据库 | PostgreSQL 16 + Prisma |
| Auth | Better Auth |
| 队列 | Redis + BullMQ |
| Agent Runtime | DeepSeek Harness |