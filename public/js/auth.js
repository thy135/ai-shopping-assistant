// 认证相关功能

class AuthManager {
    constructor() {
        this.currentUser = null;
        this.token = null;
        this.init();
    }

    init() {
        // 从本地存储恢复用户信息
        this.token = storage.get('token');
        this.currentUser = storage.get('user');
        
        if (this.token && this.currentUser) {
            this.updateUI();
        }
        
        this.bindEvents();
    }

    bindEvents() {
        // 登录按钮
        document.getElementById('loginBtn')?.addEventListener('click', () => {
            this.showAuthModal('login');
        });

        // 注册按钮
        document.getElementById('registerBtn')?.addEventListener('click', () => {
            this.showAuthModal('register');
        });

        // 退出按钮
        document.getElementById('logoutBtn')?.addEventListener('click', () => {
            this.logout();
        });

        // 关闭模态框
        document.getElementById('closeAuthModal')?.addEventListener('click', () => {
            this.hideAuthModal();
        });

        // 模态框背景点击关闭
        document.getElementById('authModal')?.addEventListener('click', (e) => {
            if (e.target.id === 'authModal') {
                this.hideAuthModal();
            }
        });

        // 标签页切换
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.switchTab(e.target.dataset.tab);
            });
        });

        // 微信登录
        document.getElementById('wechatLogin')?.addEventListener('click', () => {
            this.wechatLogin();
        });

        // 微信注册
        document.getElementById('wechatRegister')?.addEventListener('click', () => {
            this.wechatRegister();
        });

        // 检查URL中的邀请码
        this.checkInviteCode();
    }

    showAuthModal(type = 'login') {
        const modal = document.getElementById('authModal');
        modal.style.display = 'block';
        this.switchTab(type);
    }

    hideAuthModal() {
        const modal = document.getElementById('authModal');
        modal.style.display = 'none';
    }

    switchTab(tab) {
        // 更新标签按钮状态
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-tab="${tab}"]`).classList.add('active');

        // 显示对应表单
        document.getElementById('loginForm').style.display = tab === 'login' ? 'block' : 'none';
        document.getElementById('registerForm').style.display = tab === 'register' ? 'block' : 'none';
    }

    async wechatLogin() {
        const openIdInput = document.getElementById('loginOpenId');
        const openId = openIdInput.value.trim() || generateId();

        try {
            showLoading();
            
            const response = await api.post('/auth/login', { openid: openId });
            
            if (response.success) {
                this.setUser(response.data);
                this.hideAuthModal();
                showToast('登录成功', 'success');
                this.updateUI();
            }
        } catch (error) {
            handleError(error, '登录');
        } finally {
            hideLoading();
        }
    }

    async wechatRegister() {
        const nicknameInput = document.getElementById('registerNickname');
        const inviteCodeInput = document.getElementById('registerInviteCode');
        
        const nickname = nicknameInput.value.trim();
        const inviteCode = inviteCodeInput.value.trim();

        if (!nickname) {
            showToast('请输入昵称', 'warning');
            return;
        }

        try {
            showLoading();
            
            const userInfo = {
                nickname: nickname,
                openid: generateId()
            };

            const response = await api.post('/auth/register', {
                nickname: nickname,
                inviteCode: inviteCode || null
            });
            
            if (response.success) {
                this.setUser(response.data);
                this.hideAuthModal();
                showToast('注册成功！' + (inviteCode ? '已获得3天会员体验' : ''), 'success');
                this.updateUI();
                
                // 清空表单
                nicknameInput.value = '';
                inviteCodeInput.value = '';
            }
        } catch (error) {
            handleError(error, '注册');
        } finally {
            hideLoading();
        }
    }

    setUser(userData) {
        this.currentUser = userData;
        this.token = userData.token;
        
        // 保存到本地存储
        storage.set('user', userData);
        storage.set('token', userData.token);
    }

    logout() {
        this.currentUser = null;
        this.token = null;
        
        // 清除本地存储
        storage.remove('user');
        storage.remove('token');
        
        // 更新UI
        this.updateUI();
        
        showToast('已退出登录', 'success');
        
        // 跳转到首页
        this.switchSection('home');
    }

    updateUI() {
        const navAuth = document.getElementById('navAuth');
        const navUser = document.getElementById('navUser');
        
        if (this.currentUser) {
            // 显示用户信息
            navAuth.style.display = 'none';
            navUser.style.display = 'flex';
            
            // 更新用户信息
            const userNickname = document.getElementById('userNickname');
            const userAvatar = document.getElementById('userAvatar');
            const userMemberType = document.getElementById('userMemberType');
            
            if (userNickname) userNickname.textContent = this.currentUser.nickname || '用户';
            if (userAvatar) userAvatar.src = this.currentUser.avatar || 'images/default-avatar.png';
            if (userMemberType) {
                userMemberType.textContent = this.getMemberTypeText(this.currentUser.memberType);
                userMemberType.className = `member-badge ${this.currentUser.memberType}`;
            }
            
            // 更新个人中心信息
            this.updateProfileInfo();
        } else {
            // 显示登录按钮
            navAuth.style.display = 'flex';
            navUser.style.display = 'none';
        }
    }

    getMemberTypeText(memberType) {
        const types = {
            'free': '免费版',
            'trial': '试用版',
            'premium': '专业版',
            'lifetime': '终身版'
        };
        return types[memberType] || '免费版';
    }

    async updateProfileInfo() {
        if (!this.currentUser) return;

        try {
            const response = await api.get('/user/stats');
            
            if (response.success) {
                const data = response.data;
                
                // 更新个人中心显示
                const profileNickname = document.getElementById('profileNickname');
                const profileAvatar = document.getElementById('profileAvatar');
                const profileMemberType = document.getElementById('profileMemberType');
                const profileMemberExpire = document.getElementById('profileMemberExpire');
                
                if (profileNickname) profileNickname.textContent = data.user.nickname;
                if (profileAvatar) profileAvatar.src = data.user.avatar || 'images/default-avatar.png';
                if (profileMemberType) {
                    profileMemberType.textContent = this.getMemberTypeText(data.user.memberType);
                }
                if (profileMemberExpire) {
                    const daysLeft = getDaysLeft(data.user.memberExpire);
                    profileMemberExpire.textContent = `会员到期：${formatDate(data.user.memberExpire)} (${daysLeft}天)`;
                }
                
                // 更新统计数据
                document.getElementById('searchCount').textContent = data.stats.searchCount || 0;
                document.getElementById('favoriteCount').textContent = data.stats.favoriteCount || 0;
                document.getElementById('inviteCount').textContent = data.stats.inviteCount || 0;
                
                // 更新邀请码
                const inviteCode = document.getElementById('inviteCode');
                if (inviteCode) inviteCode.textContent = data.user.inviteCode;
            }
        } catch (error) {
            console.error('更新用户信息失败:', error);
        }
    }

    checkInviteCode() {
        const inviteCode = getUrlParameter('invite');
        if (inviteCode) {
            // 如果有邀请码，自动填充到注册表单
            const inviteCodeInput = document.getElementById('registerInviteCode');
            if (inviteCodeInput) {
                inviteCodeInput.value = inviteCode;
            }
            
            // 验证邀请码
            this.validateInviteCode(inviteCode);
        }
    }

    async validateInviteCode(code) {
        try {
            const response = await api.get(`/invite/validate/${code}`);
            if (response.success) {
                showToast(`您正在通过 ${response.data.inviterName} 的邀请注册`, 'info', 5000);
            }
        } catch (error) {
            console.error('验证邀请码失败:', error);
        }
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
        }
        
        // 更新导航状态
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.remove('active');
        });
        
        const targetLink = document.querySelector(`[href="#${sectionId}"]`);
        if (targetLink) {
            targetLink.classList.add('active');
        }
    }

    isLoggedIn() {
        return !!this.currentUser && !!this.token;
    }

    getCurrentUser() {
        return this.currentUser;
    }

    getToken() {
        return this.token;
    }

    // 检查会员状态
    checkMembership() {
        if (!this.currentUser) return false;
        
        const now = new Date();
        const expireDate = new Date(this.currentUser.memberExpire);
        
        return expireDate > now && this.currentUser.memberType !== 'free';
    }

    // 获取会员剩余天数
    getMembershipDaysLeft() {
        if (!this.currentUser) return 0;
        
        return getDaysLeft(this.currentUser.memberExpire);
    }
}

// 创建全局认证管理器实例
const authManager = new AuthManager();

// 导出供其他模块使用
window.authManager = authManager;
