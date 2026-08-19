# 腾讯云 4C4G Demo 部署指南

**目标机器：** 腾讯云轻量应用服务器 / CVM · 4核4G · 操作系统 Ubuntu 22.04 或 Debian 12  
**部署形态：** Docker Compose（api + web + postgres + redis 四容器）

---

## 1. 服务器初始化

```bash
# SSH 登录后，更新系统
sudo apt update && sudo apt upgrade -y

# 安装 Docker（腾讯云镜像源，加速国内拉取）
curl -fsSL https://get.docker.com | sudo sh
sudo systemctl enable docker && sudo systemctl start docker

# 安装 Docker Compose 插件
sudo apt install -y docker-compose-plugin
docker compose version  # 验证
```

## 2. 拉取代码

```bash
cd /opt
git clone https://github.com/Jin1213cpu/fluidspec.git
cd fluidspec

# 生产环境变量
cp .env.example .env.prod
# 编辑 .env.prod，至少改：
#   DB_PASSWORD=强密码
#   BETTER_AUTH_SECRET=长随机串（openssl rand -hex 32）
```

## 3. 构建并启动

```bash
# 首次构建（4C4G 大约需要几分钟）
docker compose -f docker/docker-compose.prod.yml --env-file .env.prod build

# 启动全部服务
docker compose -f docker/docker-compose.prod.yml --env-file .env.prod up -d

# 初始化数据库（首次）
docker compose -f docker/docker-compose.prod.yml --env-file .env.prod \
  exec api npx prisma migrate deploy

# 查看状态
docker compose -f docker/docker-compose.prod.yml ps
```

## 4. 防火墙 / 安全组

腾讯云控制台 → 该服务器 → 防火墙/安全组，放行：

| 端口 | 用途 |
|------|------|
| 22 | SSH |
| 80 | Web（Nginx） |
| 443 | HTTPS（后期配证书后） |

**不要放行 5432（Postgres）和 6379（Redis）——只允许内网容器间访问。**

## 5. 验证

```bash
# 本地验证
curl http://localhost/api/health
# → {"status":"ok","version":"0.1.0",...}

curl http://localhost/api/templates
# → {"items":[],"total":0}

# 浏览器访问
# http://<服务器公网IP>/  → 模板商店首页
```

## 6. 常用运维命令

```bash
# 看日志
docker compose -f docker/docker-compose.prod.yml --env-file .env.prod logs -f api

# 重启单个服务
docker compose -f docker/docker-compose.prod.yml --env-file .env.prod restart api

# 更新部署（拉新代码后）
git pull
docker compose -f docker/docker-compose.prod.yml --env-file .env.prod up -d --build

# 全部停止
docker compose -f docker/docker-compose.prod.yml --env-file .env.prod down

# 数据备份（重要！）
docker compose -f docker/docker-compose.prod.yml --env-file .env.prod \
  exec postgres pg_dump -U fluidspec fluidspec > backup_$(date +%Y%m%d).sql
```

## 7. 4C4G 资源评估

| 容器 | 资源占用（估算） | 备注 |
|------|-----------------|------|
| api | ~150MB 内存 | Node 进程 |
| web | ~30MB 内存 | Nginx 静态托管 |
| postgres | ~200MB 内存 | 数据量小时很低 |
| redis | ~50MB 内存 | — |
| **合计** | **< 0.5GB / 4GB** | 剩余资源充足，可跑 demo |

**注意：** 4C4G 跑**模型推理**（本地 LLM）不够，demo 阶段模型调用走 **DeepSeek API**（远程），服务器只跑应用层。GPU 推理留给后期非关联方云 GPU 实例。

## 8. 后期升级路径

- 域名 + HTTPS：腾讯云免费 SSL 证书 → Nginx 配 443
- 更大量：升 8C16G 或拆分（RDS 托管 Postgres）
- GPU 推理：另购 GPU 实例，走算力券补贴

---

*本指南对应 `docker/docker-compose.prod.yml`。demo 验证阶段推荐此单机 Compose 形态。*