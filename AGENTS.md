# FluidSpec Git 工作流（AGENTS 开发规范）

> 这是给开发 Agent（AI）和开发者共同遵守的 git 协作规范。

## 分支模型：轻量 Trunk-Based

单人创始人 + AI 辅助开发，用简化的 trunk-based：

```
main  ←  唯一长期分支，始终可部署、始终绿
  │
  ├─ feat/<功能>   ← 开分支干活，做完 PR 合并回 main
  ├─ fix/<bug>     ← 修 bug
  └─ docs/<主题>   ← 文档
```

**没有** develop / release / hotfix 多分支——对单人过度设计。

## 核心规则

### 1. main 保护（GitHub 上设置）
- ❌ 禁止直接 push 到 main
- ✅ 一切通过 Pull Request 合入
- ✅ PR 必须通过 CI（typecheck + test + build）才能合并
- ✅ 至少 1 个 approval（你自己 approve，AI 不能 approve 自己）

### 2. 分支命名
```
feat/<短描述>   例如 feat/socratic-agent
fix/<短描述>    例如 fix/auth-typo
docs/<短描述>   例如 docs/api-routes
```

### 3. 提交规范（Conventional Commits）
```
feat:     新功能
fix:      修 bug
refactor: 重构（行为不变）
test:     补测试
docs:     文档
ci:       CI 配置
build:    构建/依赖
chore:    杂务
```

**格式：** `类型(可选范围): 简短描述`

示例：
- `feat(auth): add tenant signup`
- `fix: correct pino transport in test env`
- `test(api): add health endpoint tests`

### 4. AI 开发 Agent 的提交纪律
- 3+ 文件 → **必须拆成 2+ 个原子提交**（按模块/关注点）
- 测试文件必须和对应实现放**同一个提交**
- 每个提交可独立回滚
- 提交前必须 `pnpm typecheck && pnpm test` 全绿

### 5. 开发循环
```
1. 我（AI）从 main 拉最新：git pull
2. 开分支：git checkout -b feat/<功能>
3. 我写代码 → 拆原子提交
4. 推送：git push -u origin feat/<功能>
5. 开 PR（gh pr create）
6. CI 自动跑 → 全绿
7. 你 review PR → approve
8. 合并回 main → 我拉最新继续下一个

【推荐】每次开新分支前先：git checkout main && git pull
```

## 常用命令速查

```bash
# 开新功能分支
git checkout -b feat/my-feature

# 查看当前分支状态
git status
git log --oneline --graph --all

# 推送到远程并建立跟踪
git push -u origin feat/my-feature

# 用 gh 开 PR（自动填模板）
gh pr create --title "feat: xxx" --body "..." 

# 合并 PR（合并后删除分支）
gh pr merge --squash --delete-branch

# 更新本地 main
git checkout main && git pull
```

## PR 模板

PR 描述结构（gh 会自动提示）：
```
## 做了什么
一句话说明

## 改动
- [文件] 改了什么
- [文件] 改了什么

## 验证
- [x] pnpm typecheck 通过
- [x] pnpm test 通过
- [x] 手动测试 xxx

## 相关
Closes #<issue>
```

## 紧急修复（hotfix）
如果 main 上有致命 bug 需要立即修复：
```
1. git checkout -b hotfix/<bug>  （从 main 分支）
2. 修复 + 原子提交
3. 推送 + 开 PR
4. 合并后立即部署
```
不设单独的 release 分支。main 即最新即发布。
