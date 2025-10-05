// 主应用文件

class App {
    constructor() {
        this.currentSection = 'home';
        this.init();
    }

    init() {
        this.bindEvents();
        this.initializeApp();
    }

    bindEvents() {
        // 导航链接点击
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const sectionId = link.getAttribute('href').substring(1);
                this.switchSection(sectionId);
            });
        });

        // 移动端导航切换
        const navToggle = document.getElementById('navToggle');
        const navMenu = document.getElementById('navMenu');
        
        if (navToggle && navMenu) {
            navToggle.addEventListener('click', () => {
                navMenu.classList.toggle('active');
            });
        }

        // 窗口大小改变时处理移动端导航
        window.addEventListener('resize', () => {
            if (window.innerWidth > 768) {
                navMenu.classList.remove('active');
            }
        });

        // 滚动时处理导航栏
        window.addEventListener('scroll', throttle(() => {
            this.handleScroll();
        }, 100));

        // 页面加载完成后的处理
        document.addEventListener('DOMContentLoaded', () => {
            this.onPageLoad();
        });

        // 页面可见性变化
        document.addEventListener('visibilitychange', () => {
            this.handleVisibilityChange();
        });

        // 键盘快捷键
        document.addEventListener('keydown', (e) => {
            this.handleKeyboardShortcuts(e);
        });
    }

    async initializeApp() {
        // 检查用户登录状态
        if (authManager.isLoggedIn()) {
            // 更新用户信息
            await authManager.updateProfileInfo();
            
            // 加载邀请信息
            await inviteManager.loadInviteInfo();
        }

        // 加载热门商品
        await productManager.loadPopularProducts();

        // 检查URL参数
        this.checkUrlParameters();

        // 初始化其他功能
        this.initializeFeatures();
    }

    onPageLoad() {
        // 显示欢迎消息
        if (!authManager.isLoggedIn()) {
            setTimeout(() => {
                showToast('欢迎使用AI购物助手！', 'success', 3000);
            }, 1000);
        }

        // 初始化图片懒加载
        lazyLoadImages();

        // 添加页面加载动画
        document.body.classList.add('loaded');
    }

    switchSection(sectionId) {
        // 隐藏所有section
        document.querySelectorAll('.section').forEach(section => {
            section.classList.remove('active');
        });

        // 显示目标section
        const targetSection = document.getElementById(sectionId);
        if (targetSection) {
            targetSection.classList.add('active');
            this.currentSection = sectionId;
        }

        // 更新导航状态
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.remove('active');
        });

        const targetLink = document.querySelector(`[href="#${sectionId}"]`);
        if (targetLink) {
            targetLink.classList.add('active');
        }

        // 关闭移动端导航菜单
        const navMenu = document.getElementById('navMenu');
        if (navMenu) {
            navMenu.classList.remove('active');
        }

        // 滚动到顶部
        scrollToTop();

        // 根据section加载相应内容
        this.loadSectionContent(sectionId);
    }

    async loadSectionContent(sectionId) {
        switch (sectionId) {
            case 'home':
                // 首页内容已在初始化时加载
                break;
                
            case 'search':
                // 搜索页面内容
                break;
                
            case 'compare':
                // 比价页面内容
                this.loadCompareContent();
                break;
                
            case 'profile':
                // 个人中心内容
                if (authManager.isLoggedIn()) {
                    await authManager.updateProfileInfo();
                    await inviteManager.loadInviteInfo();
                }
                break;
        }
    }

    loadCompareContent() {
        const compareResults = document.getElementById('compareResults');
        if (!compareResults) return;

        compareResults.innerHTML = `
            <div class="empty-state">
                <p>比价功能开发中，敬请期待...</p>
                <p>您可以先搜索商品，然后使用比价功能</p>
            </div>
        `;
    }

    checkUrlParameters() {
        // 检查邀请码参数
        const inviteCode = getUrlParameter('invite');
        if (inviteCode) {
            // 邀请码已在auth.js中处理
        }

        // 检查其他参数
        const section = getUrlParameter('section');
        if (section) {
            this.switchSection(section);
        }
    }

    initializeFeatures() {
        // 初始化PWA功能
        this.initializePWA();

        // 初始化性能监控
        this.initializePerformanceMonitoring();

        // 初始化错误监控
        this.initializeErrorMonitoring();
    }

    initializePWA() {
        // 检查是否支持Service Worker
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('/sw.js')
                    .then(registration => {
                        console.log('SW registered: ', registration);
                    })
                    .catch(registrationError => {
                        console.log('SW registration failed: ', registrationError);
                    });
            });
        }
    }

    initializePerformanceMonitoring() {
        // 监控页面加载性能
        window.addEventListener('load', () => {
            setTimeout(() => {
                const perfData = performance.getEntriesByType('navigation')[0];
                console.log('页面加载时间:', perfData.loadEventEnd - perfData.loadEventStart, 'ms');
            }, 0);
        });
    }

    initializeErrorMonitoring() {
        // 全局错误处理
        window.addEventListener('error', (event) => {
            console.error('全局错误:', event.error);
            // 这里可以发送错误报告到服务器
        });

        // Promise拒绝处理
        window.addEventListener('unhandledrejection', (event) => {
            console.error('未处理的Promise拒绝:', event.reason);
            // 这里可以发送错误报告到服务器
        });
    }

    handleScroll() {
        const navbar = document.querySelector('.navbar');
        if (window.scrollY > 100) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    }

    handleVisibilityChange() {
        if (document.hidden) {
            // 页面隐藏时的处理
            console.log('页面隐藏');
        } else {
            // 页面显示时的处理
            console.log('页面显示');
            
            // 检查用户登录状态
            if (authManager.isLoggedIn()) {
                authManager.updateProfileInfo();
            }
        }
    }

    handleKeyboardShortcuts(e) {
        // Ctrl/Cmd + K 快速搜索
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            const searchInput = document.getElementById('searchInput');
            if (searchInput) {
                searchInput.focus();
            }
        }

        // ESC 关闭模态框
        if (e.key === 'Escape') {
            this.closeAllModals();
        }

        // 数字键快速导航
        if (e.key >= '1' && e.key <= '4') {
            const sections = ['home', 'search', 'compare', 'profile'];
            const sectionIndex = parseInt(e.key) - 1;
            if (sections[sectionIndex]) {
                this.switchSection(sections[sectionIndex]);
            }
        }
    }

    closeAllModals() {
        document.querySelectorAll('.modal').forEach(modal => {
            modal.style.display = 'none';
        });
    }

    // 显示关于页面
    showAbout() {
        const modalHTML = `
            <div id="aboutModal" class="modal">
                <div class="modal-content">
                    <span class="close" onclick="this.parentElement.parentElement.remove()">&times;</span>
                    <h3>关于AI购物助手</h3>
                    <div class="about-content">
                        <p>AI购物助手是一个基于人工智能技术的购物决策支持平台，帮助用户做出更明智的购物决策。</p>
                        <h4>主要功能：</h4>
                        <ul>
                            <li>🔍 智能商品搜索</li>
                            <li>💰 实时价格比较</li>
                            <li>🤖 AI智能推荐</li>
                            <li>👥 邀请好友获得奖励</li>
                            <li>📊 购物数据分析</li>
                        </ul>
                        <h4>版本信息：</h4>
                        <p>版本：1.0.0 MVP</p>
                        <p>更新时间：2024年</p>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);
        
        const modal = document.getElementById('aboutModal');
        modal.style.display = 'block';
    }

    // 显示帮助页面
    showHelp() {
        const modalHTML = `
            <div id="helpModal" class="modal">
                <div class="modal-content">
                    <span class="close" onclick="this.parentElement.parentElement.remove()">&times;</span>
                    <h3>使用帮助</h3>
                    <div class="help-content">
                        <h4>快速开始：</h4>
                        <ol>
                            <li>注册账号或使用微信登录</li>
                            <li>在搜索框输入商品名称</li>
                            <li>查看搜索结果和价格比较</li>
                            <li>收藏喜欢的商品</li>
                            <li>邀请好友获得会员奖励</li>
                        </ol>
                        
                        <h4>快捷键：</h4>
                        <ul>
                            <li>Ctrl/Cmd + K：快速搜索</li>
                            <li>ESC：关闭弹窗</li>
                            <li>1-4：快速切换页面</li>
                        </ul>
                        
                        <h4>常见问题：</h4>
                        <div class="faq">
                            <div class="faq-item">
                                <strong>Q: 如何获得会员？</strong>
                                <p>A: 可以通过邀请好友、购买会员套餐或使用卡密获得会员资格。</p>
                            </div>
                            <div class="faq-item">
                                <strong>Q: 邀请好友有什么奖励？</strong>
                                <p>A: 邀请1人获得7天会员，邀请5人获得15天会员，邀请50人获得终身会员。</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);
        
        const modal = document.getElementById('helpModal');
        modal.style.display = 'block';
    }

    // 显示设置页面
    showSettings() {
        const modalHTML = `
            <div id="settingsModal" class="modal">
                <div class="modal-content">
                    <span class="close" onclick="this.parentElement.parentElement.remove()">&times;</span>
                    <h3>设置</h3>
                    <div class="settings-content">
                        <div class="setting-item">
                            <label>主题模式</label>
                            <select id="themeSelect">
                                <option value="auto">跟随系统</option>
                                <option value="light">浅色模式</option>
                                <option value="dark">深色模式</option>
                            </select>
                        </div>
                        <div class="setting-item">
                            <label>语言</label>
                            <select id="languageSelect">
                                <option value="zh-CN">简体中文</option>
                                <option value="en">English</option>
                            </select>
                        </div>
                        <div class="setting-item">
                            <label>通知设置</label>
                            <div class="checkbox-group">
                                <label><input type="checkbox" checked> 降价提醒</label>
                                <label><input type="checkbox" checked> 促销通知</label>
                                <label><input type="checkbox"> 系统消息</label>
                            </div>
                        </div>
                        <div class="setting-actions">
                            <button class="btn btn-primary" onclick="app.saveSettings()">保存设置</button>
                            <button class="btn btn-outline" onclick="app.resetSettings()">重置</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);
        
        const modal = document.getElementById('settingsModal');
        modal.style.display = 'block';
    }

    saveSettings() {
        // 保存设置逻辑
        showToast('设置已保存', 'success');
        this.closeAllModals();
    }

    resetSettings() {
        // 重置设置逻辑
        showToast('设置已重置', 'success');
    }
}

// 创建全局应用实例
const app = new App();

// 导出供其他模块使用
window.app = app;
