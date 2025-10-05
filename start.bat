@echo off
chcp 65001 >nul
echo 🚀 启动AI购物助手MVP单网页版...

:: 检查Node.js是否安装
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Node.js未安装，请先安装Node.js
    echo 下载地址: https://nodejs.org/
    pause
    exit /b 1
)

:: 检查npm是否安装
where npm >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ npm未安装，请先安装npm
    pause
    exit /b 1
)

:: 检查是否已安装依赖
if not exist node_modules (
    echo 📦 安装项目依赖...
    npm install
    if %errorlevel% neq 0 (
        echo ❌ 依赖安装失败
        pause
        exit /b 1
    )
)

:: 检查环境变量文件
if not exist .env (
    if exist env.example (
        copy env.example .env
        echo ⚠️  已创建.env文件，请根据需要修改配置
    )
)

:: 检查数据库是否存在
if not exist database (
    mkdir database
)

:: 初始化数据库
echo 🗄️  初始化数据库...
node scripts/init-db.js
if %errorlevel% neq 0 (
    echo ❌ 数据库初始化失败
    pause
    exit /b 1
)

:: 生成演示卡密
echo 🎫 生成演示卡密...
node scripts/generate-cards.js
if %errorlevel% neq 0 (
    echo ❌ 卡密生成失败
    pause
    exit /b 1
)

:: 启动服务器
echo 🚀 启动服务器...
echo.
echo ✅ 服务器启动成功！
echo 📱 访问地址: http://localhost:3000
echo 🔧 按 Ctrl+C 停止服务器
echo.

npm start
