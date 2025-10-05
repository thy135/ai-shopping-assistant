#!/bin/bash

# AI购物助手部署脚本
# 使用方法: ./deploy.sh [环境] [选项]
# 环境: dev, prod
# 选项: --with-nginx, --init-db, --backup

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 日志函数
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查依赖
check_dependencies() {
    log_info "检查依赖..."
    
    if ! command -v docker &> /dev/null; then
        log_error "Docker未安装，请先安装Docker"
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        log_error "Docker Compose未安装，请先安装Docker Compose"
        exit 1
    fi
    
    log_success "依赖检查通过"
}

# 创建必要目录
create_directories() {
    log_info "创建必要目录..."
    
    mkdir -p database
    mkdir -p public/uploads
    mkdir -p logs
    mkdir -p ssl
    mkdir -p generated_cards
    
    log_success "目录创建完成"
}

# 复制环境变量文件
setup_env() {
    log_info "设置环境变量..."
    
    if [ ! -f .env ]; then
        if [ -f env.example ]; then
            cp env.example .env
            log_warning "已创建.env文件，请编辑配置"
        else
            log_error "env.example文件不存在"
            exit 1
        fi
    fi
    
    # 生成JWT密钥
    if ! grep -q "JWT_SECRET=" .env || grep -q "your_jwt_secret_key_here" .env; then
        JWT_SECRET=$(openssl rand -base64 32)
        sed -i "s/JWT_SECRET=.*/JWT_SECRET=$JWT_SECRET/" .env
        log_success "已生成JWT密钥"
    fi
    
    log_success "环境变量设置完成"
}

# 初始化数据库
init_database() {
    log_info "初始化数据库..."
    
    # 检查是否需要初始化数据库
    if [ ! -f database/db.sqlite ]; then
        log_info "数据库不存在，开始初始化..."
        
        # 构建应用镜像
        docker-compose build app
        
        # 运行数据库初始化
        docker-compose run --rm app npm run init-db
        
        log_success "数据库初始化完成"
    else
        log_info "数据库已存在，跳过初始化"
    fi
}

# 构建应用
build_app() {
    log_info "构建应用..."
    
    docker-compose build app
    
    log_success "应用构建完成"
}

# 启动服务
start_services() {
    local env=$1
    local with_nginx=$2
    
    log_info "启动服务..."
    
    if [ "$with_nginx" = "true" ]; then
        docker-compose --profile nginx up -d
        log_success "服务启动完成 (包含Nginx)"
    else
        docker-compose up -d app
        log_success "服务启动完成"
    fi
    
    # 等待服务启动
    log_info "等待服务启动..."
    sleep 10
    
    # 检查服务状态
    if docker-compose ps | grep -q "Up"; then
        log_success "服务启动成功"
        
        # 显示访问信息
        echo ""
        log_info "访问信息:"
        echo "  应用地址: http://localhost:3000"
        if [ "$with_nginx" = "true" ]; then
            echo "  Nginx地址: http://localhost"
        fi
        echo "  健康检查: http://localhost:3000/api/health"
        echo ""
        log_info "查看日志: docker-compose logs -f"
        log_info "停止服务: docker-compose down"
    else
        log_error "服务启动失败"
        docker-compose logs
        exit 1
    fi
}

# 备份数据
backup_data() {
    log_info "备份数据..."
    
    local backup_dir="backups/$(date +%Y%m%d_%H%M%S)"
    mkdir -p "$backup_dir"
    
    # 备份数据库
    if [ -f database/db.sqlite ]; then
        cp database/db.sqlite "$backup_dir/"
        log_success "数据库已备份到 $backup_dir/db.sqlite"
    fi
    
    # 备份上传文件
    if [ -d public/uploads ] && [ "$(ls -A public/uploads)" ]; then
        cp -r public/uploads "$backup_dir/"
        log_success "上传文件已备份到 $backup_dir/uploads"
    fi
    
    # 备份配置文件
    cp .env "$backup_dir/" 2>/dev/null || true
    
    log_success "备份完成: $backup_dir"
}

# 生成卡密
generate_cards() {
    log_info "生成演示卡密..."
    
    docker-compose run --rm app npm run generate-cards month 10 29
    docker-compose run --rm app npm run generate-cards year 5 199
    docker-compose run --rm app npm run generate-cards lifetime 2 499
    
    log_success "演示卡密生成完成"
}

# 显示帮助信息
show_help() {
    echo "AI购物助手部署脚本"
    echo ""
    echo "使用方法:"
    echo "  $0 [环境] [选项]"
    echo ""
    echo "环境:"
    echo "  dev     开发环境"
    echo "  prod    生产环境"
    echo ""
    echo "选项:"
    echo "  --with-nginx    包含Nginx反向代理"
    echo "  --init-db       强制初始化数据库"
    echo "  --backup        部署前备份数据"
    echo "  --generate-cards 生成演示卡密"
    echo "  --help          显示帮助信息"
    echo ""
    echo "示例:"
    echo "  $0 dev                    # 开发环境部署"
    echo "  $0 prod --with-nginx      # 生产环境部署(含Nginx)"
    echo "  $0 dev --init-db          # 开发环境部署并初始化数据库"
    echo "  $0 prod --backup          # 生产环境部署并备份数据"
}

# 主函数
main() {
    local env=${1:-dev}
    local with_nginx=false
    local init_db=false
    local backup=false
    local generate_cards=false
    
    # 解析参数
    shift
    while [[ $# -gt 0 ]]; do
        case $1 in
            --with-nginx)
                with_nginx=true
                shift
                ;;
            --init-db)
                init_db=true
                shift
                ;;
            --backup)
                backup=true
                shift
                ;;
            --generate-cards)
                generate_cards=true
                shift
                ;;
            --help)
                show_help
                exit 0
                ;;
            *)
                log_error "未知参数: $1"
                show_help
                exit 1
                ;;
        esac
    done
    
    # 验证环境参数
    if [[ "$env" != "dev" && "$env" != "prod" ]]; then
        log_error "无效的环境参数: $env"
        show_help
        exit 1
    fi
    
    echo "🚀 AI购物助手部署脚本"
    echo "=================================="
    echo "环境: $env"
    echo "Nginx: $with_nginx"
    echo "初始化数据库: $init_db"
    echo "备份数据: $backup"
    echo "生成卡密: $generate_cards"
    echo ""
    
    # 执行部署步骤
    check_dependencies
    create_directories
    setup_env
    
    if [ "$backup" = "true" ]; then
        backup_data
    fi
    
    if [ "$init_db" = "true" ] || [ ! -f database/db.sqlite ]; then
        init_database
    fi
    
    build_app
    start_services "$env" "$with_nginx"
    
    if [ "$generate_cards" = "true" ]; then
        generate_cards
    fi
    
    echo ""
    log_success "🎉 部署完成！"
    echo ""
    log_info "下一步:"
    echo "1. 访问 http://localhost:3000 查看应用"
    echo "2. 使用演示卡密进行测试:"
    echo "   - DEMO001 (月卡)"
    echo "   - DEMO003 (年卡)"
    echo "   - DEMO004 (终身卡)"
    echo "3. 查看日志: docker-compose logs -f"
    echo "4. 停止服务: docker-compose down"
}

# 执行主函数
main "$@"
