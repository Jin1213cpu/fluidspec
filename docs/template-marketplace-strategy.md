# FluidSpec 模板市场经济战略

**版本：** v1.0  
**日期：** 2026-08-18  
**状态：** 架构基线（决策已确认）  
**前置：** [ai-native-saas-strategy.md](ai-native-saas-strategy.md)、[software-development-strategy.md](software-development-strategy.md)

---

## 1. 战略定位：从"工具"到"市场"

### 1.1 一句话定义

FluidSpec 最终形态是 **Agent 管线模板的"剪同款"市场**：把复杂能力固化为精品、可参数化的场景级 Agent 管线模板，让优秀开发者创作并上架到模板市场，终端用户一键"剪同款"式复用与改编，平台通过分成和订阅运营整个生态。

### 1.2 与剪映"剪同款"的范式对照

| 剪映范式 | FluidSpec 对应 |
|---------|----------------|
| 剪映模板（视频特效模板） | **Agent 管线模板**（执行图 + 参数化规格） |
| 模板创作者上传 | 开发者创作 TemplateSpec 上传 |
| 用户"剪同款"一键应用 | 用户选模板 → 填参数 → 一键跑管线 |
| 模板市场分类/搜索/热度 | TemplateStore 分类/搜索/评分/使用量 |
| 创作者分成 | 开发者积分分成（70/30） |
| 模板可改编 | TemplateSpec 参数化 + 版本化，支持派生 |

**核心洞察：** 剪映证明了"范式固化 + 模板生态"能把复杂创作能力卖给不会创作的普通人。FluidSpec 把这套逻辑搬到 Agent 管线：**每个垂直领域（视频/设计/代码/运营）都是"剪映"，模板市场是共同的中枢。**

### 1.3 双环飞轮

```
供给环（开发者）                   需求环（终端用户）
┌──────────────┐                  ┌──────────────┐
│ 创作模板      │ ──上传/审核/上架──▶ │ 浏览/搜索     │
│ TemplateSpec │                  │ TemplateStore│
└──────┬───────┘                  └──────┬───────┘
       │ 分成回馈                          │ 一键"剪同款"
       ▲                                  ▼
       │  ┌─────────────────────────────┐  │
       │  │     使用量/评分/口碑         │  │
       │  └─────────────────────────────┘  │
       └──────── 回馈开发者继续创作 ◀───────┘
```

**冷启动路径（先证明单环）：** 视频管线作为**第一个"剪映"**。平台自己产出 3-5 个精品视频模板打样 → 吸引开发者看到"能赚钱" → 引入第三方开发者 → 用户量起来 → 平台抽成 → 更多开发者。**先小闭环，再扩领域。**

## 2. 核心概念：TemplateSpec（模板的原子）

模板的原子**不是**整个 ExecutionGraph（太死，无法改编），而是 **TemplateSpec**：一个可参数化、可版本化、可派生的模板定义。

```json
{
  "id": "tpl_video_promo_basic",
  "name": "商户推广视频 · 基础版",
  "slug": "merchant-promo-basic",
  "version": "1.2.0",
  "category": "video",
  "description": "餐饮/零售商户推广视频的标准管线",
  "author": "dev_zhangyantjin",
  "status": "published",
  "tags": ["推广", "抖音", "30秒"],

  "inputs": [
    { "key": "businessType", "label": "商户类型",
      "type": "enum", "options": ["餐饮", "零售", "美业", "亲子"] },
    { "key": "budget", "label": "预算（积分）",
      "type": "number", "min": 100, "max": 10000, "default": 500 },
    { "key": "platform", "label": "投放平台",
      "type": "enum", "options": ["抖音", "视频号", "小红书"] }
  ],

  "graph": {
    "nodes": [
      { "id": "n1", "agent": "socratic-spec", "input": "{{inputs}}" },
      { "id": "n2", "agent": "video-planner", "input": "{{n1.output}}" },
      { "id": "n3", "agent": "production", "input": "{{n2.output}}", "approval": true }
    ]
  },

  "pricing": { "mode": "credits", "price": 50, "devShare": 0.7 },
  "stats": { "uses": 1284, "rating": 4.6, "reviews": 89 },
  "createdAt": "2026-08-18T00:00:00Z",
  "derivedFrom": null
}
```

### 2.1 为什么 TemplateSpec 而不是裸 ExecutionGraph

| | 裸 ExecutionGraph | TemplateSpec |
|---|---|---|
| 改编（剪同款） | ❌ 改一处全崩 | ✅ 改 inputs/graph 重新上架新版本 |
| 复用 | ❌ 死模板 | ✅ 参数化，不同输入不同输出 |
| 版本化 | ❌ 无法追溯 | ✅ version + derivedFrom 派生链 |
| 审核/安全 | ❌ 黑盒 | ✅ 结构可验证、参数可校验 |
| 市场化 | ❌ 无定价挂点 | ✅ pricing 内置 |

### 2.2 模板生命周期状态机

```
draft → pending_review → published → deprecated
  └→ rejected                └→ unpublished（作者主动下架）
```

## 3. 系统架构（新增子系统）

```
┌────────────────────────────────────────────────────────────┐
│                  模板市场子系统（本次新增）                   │
│                                                            │
│  TemplateRegistry（注册表服务）                              │
│    - Template CRUD / 版本 / 审核状态 / 上架下线              │
│    - TemplateSpec schema 验证                              │
│                                                            │
│  TemplateAuthoringStudio（创作工作室）                       │
│    - 内嵌苏格拉底 Agent：帮开发者把想法变成 TemplateSpec      │
│    - 可视化编辑 ExecutionGraph 骨架                          │
│    - 本地预览 + 沙箱测试（不污染生产）                       │
│                                                            │
│  TemplateStore（市场前端）                                  │
│    - 分类 / 搜索 / 排序（热度/评分/新）                       │
│    - 模板详情（预览、参数表单、定价、评论）                    │
│    - "剪同款"一键克隆 + 参数填充 → 直接跑                    │
│                                                            │
│  Sandbox（沙箱，已有）                                      │
│    - 模板运行强制隔离（模板不可信）                           │
│                                                            │
│  Billing（积分分成，已有积分体系扩展）                        │
│    - 用户扣积分 → 平台留 30% → 开发者得 70%                  │
│    - 使用量/结算/提现记录                                    │
└────────────────────────────────────────────────────────────┘
```

### 3.1 新增数据模型

```prisma
model Template {
  id          String   @id @default(cuid())
  name        String
  slug        String   @unique
  description String?
  category    String   // video, design, code, ops, research...
  authorId    String
  status      String   @default("draft") // draft, pending_review, published, deprecated, rejected, unpublished
  inputs      Json     // TemplateInput[]
  graph       Json     // ExecutionGraph skeleton
  pricing     Json     // { mode, price, devShare }
  version     String   @default("1.0.0")
  derivedFrom String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

model TemplateReview {
  id        String   @id @default(cuid())
  templateId String
  authorId  String
  rating    Int      // 1-5
  comment   String?
  createdAt DateTime @default(now())
}

model TemplateUsage {
  id         String   @id @default(cuid())
  templateId String
  userId     String
  inputs     Json
  runId      String?
  status     String   @default("started") // started, running, completed, failed
  creditsCharged Float
  createdAt  DateTime @default(now())
}
```

### 3.2 TemplateAuthoringStudio 的内嵌 Agent

创作工作室不是"表单填字段"，而是**用苏格拉底 Agent 帮开发者把想法变成合法 TemplateSpec**：

```
开发者："我想要一个给咖啡店做探店视频的模板"
  → 创作 Agent 追问：目标平台 / 时长 / 素材来源 / 预算档位 / 是否要字幕
  → 生成 TemplateSpec 草稿（inputs + graph 骨架）
  → 开发者可视化微调 graph
  → 沙箱试运行 → 发布 → 平台审核
```

这保证模板市场的"供给"低门槛——**优秀的开发者不需要懂 ExecutionGraph 格式，说人话即可**。这也让 FluidSpec 的苏格拉底 Agent 有了第二个高价值场景（第一个是面向终端用户的规格澄清）。

## 4. 商业模式

### 4.1 收入结构（模板市场部分）

```
模板市场收入 = 平台订阅（基础）+ 积分消费（按量）+ 平台抽成
抽成模型：
  用户为一次模板运行支付 P 积分
  → 平台留 30%（基础设施/市场/审核/支付成本）
  → 开发者得 70%（按使用量月度结算）
```

### 4.2 分层定价

| 层 | 说明 | 示例 |
|----|------|------|
| 免费模板 | 引流、拉新 | 基础讲解视频模板 |
| 积分模板 | 平台内积分支付 | 50-500 积分/次 |
| 订阅内模板 | 团队版/专业版解锁 | 高级模板库 |
| 私有模板 | 企业定制、不上架 | 内部分区 |

### 4.3 开发者激励

- 优秀模板创作者 → 认证"模板工匠"（相当于剪映优质创作者）
- 月度/季度"最佳模板"榜单（用数据说话，非黑箱）
- 开发者社区 + 模板创作教程（复用苏格拉底 Agent 教学）

## 5. 质量与安全治理（模板不可信）

模板是第三方上传的可执行管线，安全是底线：

| 控制项 | 实现 |
|--------|------|
| **沙箱强制隔离** | 模板运行时只能在隔离容器内跑，无权访问生产凭证/其他租户数据 |
| **结构验证** | TemplateSpec 必须通过 schema 验证才能上架（TypeBox/Zod） |
| **自动冒烟测试** | 每个模板上架前，平台在沙箱自动跑一次最小输入，通过才进审核队列 |
| **人工审核** | 高风险模板（付费/外发/部署类节点）人工审，低风险自动过 |
| **评分/举报** | 用户评分 + 举报通道，低分模板降权或下架 |
| **版本追溯** | 每个版本独立审核，`derivedFrom` 派生链可查 |

## 6. 开发路线（模板市场先行版）

| 阶段 | 内容 | 完成标准 |
|------|------|---------|
| **M1（当前 PR）** | TemplateRegistry 核心：TemplateSpec 类型 + Prisma 模型 + CRUD API + 商店基础页 | 能创建/查询模板，前端能展示列表 |
| **M2** | 模板上架/审核流 + 沙箱冒烟测试 + TemplateStore 详情页 | 模板可上架，用户可预览 |
| **M3** | "剪同款"一键应用：选模板 → 填参数 → 跑管线 | 用户能跑通第三方模板 |
| **M4** | 积分分成结算 + 开发者仪表盘 + 使用量统计 | 开发者能看到分成和结算 |
| **M5** | TemplateAuthoringStudio（内嵌苏格拉底创作 Agent） | 开发者说人话能造模板 |
| **M6** | 开放生态：模板分类扩展 + 审核流程完善 + 榜单/社区 | 视频外的第一个新领域上架 |

## 7. 与既有战略的关系

| 既有决策 | 模板市场的延续 |
|---------|---------------|
| 视频管线是 MVP | 视频 = 第一个模板品类（打样） |
| 苏格拉底规格 Agent | 面向用户澄清需求 + 面向开发者帮写模板（复用） |
| ExecutionGraph | 模板的 graph 就是 ExecutionGraph 的可参数化骨架 |
| 沙箱受控执行 | 模板运行天然要求沙箱（模板不可信） |
| 积分/双账本 | 模板分成就是积分体系的第一种"生产者收入" |
| OPC 生态 | 优秀开发者 = OPC 超级个体，平台帮他们卖能力 |

## 8. 风险与应对

| 风险 | 应对 |
|------|------|
| 冷启动：没开发者 → 没模板 → 没用户 | 平台先自产 3-5 个精品视频模板打样，证明能赚钱 |
| 模板质量参差 | 沙箱冒烟 + 评分 + 人工审核 + 降权 |
| 恶意模板 | 沙箱强制隔离 + 权限最小化 + 审计 |
| 同质化 | 榜单/认证/社区激励差异化创作 |
| 分成纠纷 | 双账本透明、按量结算、可追溯 |

---

*本文件是 FluidSpec 从"工具"走向"市场"的战略基线，与 ai-native-saas-strategy.md（总纲）、software-development-strategy.md（开发）、tech-stack-deployment.md（技术栈）配套。M1 的代码实现见本分支 PR。*
