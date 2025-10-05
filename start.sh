#!/bin/bash

# 🚀 启动AI购物助手MVP单网页版

echo "🚀 启动AI购物助手MVP单网页版..."

# 检查Node.js是否安装
if ! command -v node &> /dev/null; then
    echo "❌ Node.js未安装，请先安装Node.js"
    echo "下载地址: https://nodejs.org/"
    exit 1
fi

# 检查npm是否安装
if ! command -v npm &> /dev/null; then
    echo "❌ npm未安装，请先安装npm"
    exit 1
fi

# 检查是否已安装依赖
if [ ! -d "node_modules" ]; then
    echo "📦 安装项目依赖..."
    npm install
    if [ $? -ne 0 ]; then
        echo "❌ 依赖安装失败"
        exit 1
    fi
fi

# 检查环境变量文件
if [ ! -f ".env" ]; then
    if [ -f "env.example" ]; then
        cp env.example .env
        echo "⚠️  已创建.env文件，请根据需要修改配置"
    fi
fi

# 检查数据库目录
if [ ! -d "database" ]; then
    mkdir database
fi

# 初始化数据库
echo "🗄️  初始化数据库..."
node scripts/init-db.js
if [ $? -ne 0 ]; then
    echo "❌ 数据库初始化失败"
    exit 1
fi

# 生成演示卡密
echo "🎫 生成演示卡密..."
node scripts/generate-cards.js
if [ $? -ne 0 ]; then
    echo "❌ 卡密生成失败"
    exit 1
fi

# 启动服务器
echo "🚀 启动服务器..."
echo ""
echo "✅ 服务器启动成功！"
echo "📱 访问地址: http://localhost:3000"
echo "🔧 按 Ctrl+C 停止服务器"
echo ""

npm start
