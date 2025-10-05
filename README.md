# AI智能购物助手 - MVP版本

一个基于人工智能技术的购物决策支持平台，帮助用户做出更明智的购物决策。

## 🚀 快速开始

### 环境要求

- Node.js 16.0+
- Docker & Docker Compose
- Git

### 一键部署

```bash
# 克隆项目
git clone <repository-url>
cd ai-shopping-assistant

# 给部署脚本执行权限
chmod +x deploy.sh

# 开发环境部署
./deploy.sh dev

# 生产环境部署（包含Nginx）
./deploy.sh prod --with-nginx
```

### 手动部署

```bash
# 1. 安装依赖
npm install

# 2. 复制环境变量文件
cp env.example .env

# 3. 初始化数据库
npm run init-db

# 4. 启动服务
npm start
```

## 📱 功能特性

### 核心功能
- ✅ 用户注册登录（微信一键登录）
- ✅ 智能商品搜索
- ✅ 实时价格比较
- ✅ 商品收藏管理
- ✅ 邀请好友系统
- ✅ 会员特权管理
- ✅ 卡密支付系统
- ✅ 微信收款码支付

### 邀请奖励机制
- 邀请1人：获得7天会员
- 邀请5人：额外获得15天会员
- 邀请10人：额外获得30天会员
- 邀请20人：额外获得60天会员
- 邀请50人：获得终身会员

### 会员套餐
- **专业版月卡**：¥29/月
- **专业版年卡**：¥199/年（买11送1）
- **终身版**：¥499/永久

## 🛠️ 技术栈

### 后端
- Node.js 18+
- Express.js
- SQLite 数据库
- JWT 认证
- Multer 文件上传

### 前端
- 原生 HTML/CSS/JavaScript
- 响应式设计
- 移动端适配
- PWA 支持

### 部署
- Docker 容器化
- Nginx 反向代理
- 自动化部署脚本

## 📁 项目结构

```
ai-shopping-assistant/
├── public/                 # 前端静态文件
│   ├── index.html         # 主页面
│   ├── css/               # 样式文件
│   ├── js/                # JavaScript文件
│   └── assets/            # 静态资源
├── routes/                # 后端路由
│   ├── auth.js           # 认证路由
│   ├── product.js        # 商品路由
│   ├── payment.js        # 支付路由
│   ├── invite.js         # 邀请路由
│   └── user.js           # 用户路由
├── scripts/              # 脚本文件
│   ├── init-db.js       # 数据库初始化
│   └── generate-cards.js # 卡密生成
├── database/             # 数据库文件
├── server.js            # 主服务器文件
├── package.json         # 项目配置
├── Dockerfile           # Docker配置
├── docker-compose.yml   # Docker编排
├── nginx.conf           # Nginx配置
└── deploy.sh            # 部署脚本
```

## 🔧 配置说明

### 环境变量

复制 `env.example` 到 `.env` 并修改配置：

```env
# 服务器配置
PORT=3000
NODE_ENV=production
DOMAIN=https://yourdomain.com

# 数据库配置
DB_PATH=./database/db.sqlite

# JWT配置
JWT_SECRET=your_jwt_secret_key_here
JWT_EXPIRES_IN=7d

# 微信配置（可选）
WECHAT_APP_ID=your_wechat_app_id
WECHAT_APP_SECRET=your_wechat_app_secret
WECHAT_QR_CODE=https://yourdomain.com/qr-code.jpg
```

### 数据库

项目使用 SQLite 数据库，包含以下表：

- `users` - 用户信息
- `invites` - 邀请记录
- `products` - 商品信息
- `payments` - 支付记录
- `card_codes` - 卡密信息
- `search_history` - 搜索历史
- `favorites` - 收藏记录

## 🚀 部署选项

### 开发环境
```bash
./deploy.sh dev
```

### 生产环境
```bash
./deploy.sh prod --with-nginx
```

### 部署选项
- `--with-nginx`: 包含Nginx反向代理
- `--init-db`: 强制初始化数据库
- `--backup`: 部署前备份数据
- `--generate-cards`: 生成演示卡密

## 📊 演示数据

### 演示卡密
- `DEMO001` - 月卡 - ¥29
- `DEMO002` - 月卡 - ¥29
- `DEMO003` - 年卡 - ¥199
- `DEMO004` - 终身卡 - ¥499

### 示例商品
- iPhone 15 Pro
- MacBook Pro 14英寸
- AirPods Pro 2
- 小米13 Ultra
- 华为MateBook X Pro

## 🔍 API 接口

### 认证接口
- `POST /api/auth/register` - 用户注册
- `POST /api/auth/login` - 用户登录
- `GET /api/auth/profile` - 获取用户信息

### 商品接口
- `POST /api/product/search` - 商品搜索
- `GET /api/product/:id` - 商品详情
- `POST /api/product/:id/favorite` - 收藏商品

### 支付接口
- `POST /api/payment/card` - 卡密支付
- `POST /api/payment/wechat` - 微信支付
- `GET /api/payment/history` - 支付记录

### 邀请接口
- `GET /api/invite/info` - 邀请信息
- `POST /api/invite/register` - 邀请注册
- `GET /api/invite/validate/:code` - 验证邀请码

## 🛡️ 安全特性

- JWT 身份认证
- 数据加密存储
- SQL 注入防护
- XSS 攻击防护
- CSRF 保护
- 文件上传安全

## 📱 移动端支持

- 响应式设计
- 触摸友好界面
- 移动端优化
- PWA 支持
- 离线功能

## 🔧 开发指南

### 本地开发
```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 初始化数据库
npm run init-db

# 生成卡密
npm run generate-cards
```

### 代码规范
- 使用 ESLint 进行代码检查
- 遵循 JavaScript 标准规范
- 使用 Prettier 格式化代码

## 📈 性能优化

- 静态资源压缩
- 图片懒加载
- 数据库索引优化
- 缓存策略
- CDN 加速

## 🐛 故障排除

### 常见问题

1. **数据库连接失败**
   ```bash
   # 检查数据库文件权限
   chmod 666 database/db.sqlite
   ```

2. **端口被占用**
   ```bash
   # 修改端口配置
   export PORT=3001
   ```

3. **Docker 构建失败**
   ```bash
   # 清理 Docker 缓存
   docker system prune -a
   ```

### 日志查看
```bash
# 查看应用日志
docker-compose logs -f app

# 查看所有服务日志
docker-compose logs -f
```

## 📞 技术支持

- 项目文档：[项目构建说明书.md](./AI购物助手项目构建说明书.md)
- 问题反馈：通过 GitHub Issues
- 技术交流：项目讨论区

## 📄 许可证

MIT License

## 🎯 路线图

### 已完成 (MVP)
- ✅ 基础用户系统
- ✅ 商品搜索功能
- ✅ 邀请奖励机制
- ✅ 支付系统
- ✅ 响应式界面

### 计划中
- 🔄 AI推荐引擎
- 🔄 实时价格监控
- 🔄 社交购物功能
- 🔄 多端应用
- 🔄 高级分析功能

---

**AI购物助手团队**  
版本：1.0.0 MVP  
更新时间：2024年
