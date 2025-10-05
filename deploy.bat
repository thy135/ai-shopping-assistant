@echo off
setlocal enabledelayedexpansion

REM AI购物助手部署脚本 (Windows版本)
REM 使用方法: deploy.bat [环境] [选项]
REM 环境: dev, prod
REM 选项: --with-nginx, --init-db, --backup

echo 🚀 AI购物助手部署脚本
echo ==================================

REM 检查Docker是否安装
docker --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker未安装，请先安装Docker Desktop
    pause
    exit /b 1
)

REM 检查Docker Compose是否安装
docker-compose --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker Compose未安装，请先安装Docker Compose
    pause
    exit /b 1
)

echo ✅ 依赖检查通过

REM 创建必要目录
echo 📁 创建必要目录...
if not exist "database" mkdir database
if not exist "public\uploads" mkdir public\uploads
if not exist "logs" mkdir logs
if not exist "ssl" mkdir ssl
if not exist "generated_cards" mkdir generated_cards

REM 复制环境变量文件
echo ⚙️ 设置环境变量...
if not exist ".env" (
    if exist "env.example" (
        copy env.example .env >nul
        echo ⚠️ 已创建.env文件，请编辑配置
    ) else (
        echo ❌ env.example文件不存在
        pause
        exit /b 1
    )
)

REM 检查数据库是否存在
if not exist "database\db.sqlite" (
    echo 🗄️ 数据库不存在，开始初始化...
    docker-compose build app
    docker-compose run --rm app npm run init-db
    echo ✅ 数据库初始化完成
) else (
    echo ℹ️ 数据库已存在，跳过初始化
)

REM 构建应用
echo 🔨 构建应用...
docker-compose build app
echo ✅ 应用构建完成

REM 启动服务
echo 🚀 启动服务...
docker-compose up -d app
echo ✅ 服务启动完成

REM 等待服务启动
echo ⏳ 等待服务启动...
timeout /t 10 /nobreak >nul

REM 检查服务状态
docker-compose ps | findstr "Up" >nul
if errorlevel 1 (
    echo ❌ 服务启动失败
    docker-compose logs
    pause
    exit /b 1
) else (
    echo ✅ 服务启动成功
)

echo.
echo 🎉 部署完成！
echo.
echo 📱 访问信息:
echo   应用地址: http://localhost:3000
echo   健康检查: http://localhost:3000/api/health
echo.
echo 📋 下一步:
echo 1. 访问 http://localhost:3000 查看应用
echo 2. 使用演示卡密进行测试:
echo    - DEMO001 (月卡)
echo    - DEMO003 (年卡)  
echo    - DEMO004 (终身卡)
echo 3. 查看日志: docker-compose logs -f
echo 4. 停止服务: docker-compose down
echo.
pause
