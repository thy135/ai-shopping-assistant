// 邀请相关功能

class InviteManager {
    constructor() {
        this.inviteInfo = null;
        this.init();
    }

    init() {
        this.bindEvents();
        this.loadInviteInfo();
    }

    bindEvents() {
        // 复制邀请链接
        document.getElementById('copyInviteBtn')?.addEventListener('click', () => {
            this.copyInviteLink();
        });
    }

    async loadInviteInfo() {
        if (!authManager.isLoggedIn()) return;

        try {
            const response = await api.get('/invite/info');
            
            if (response.success) {
                this.inviteInfo = response.data;
                this.updateInviteUI();
            }
        } catch (error) {
            console.error('获取邀请信息失败:', error);
        }
    }

    updateInviteUI() {
        if (!this.inviteInfo) return;

        // 更新邀请码显示
        const inviteCodeElement = document.getElementById('inviteCode');
        if (inviteCodeElement) {
            inviteCodeElement.textContent = this.inviteInfo.inviteCode;
        }

        // 更新邀请统计
        const inviteCountElement = document.getElementById('inviteCount');
        if (inviteCountElement) {
            inviteCountElement.textContent = this.inviteInfo.inviteCount;
        }
    }

    async copyInviteLink() {
        if (!this.inviteInfo) {
            showToast('邀请信息加载中，请稍后重试', 'warning');
            return;
        }

        const success = await copyToClipboard(this.inviteInfo.inviteLink);
        if (success) {
            showToast('邀请链接已复制，快去分享给好友吧！', 'success');
        }
    }

    async getInviteDetails() {
        if (!authManager.isLoggedIn()) return null;

        try {
            const response = await api.get('/invite/details');
            return response.data;
        } catch (error) {
            console.error('获取邀请详情失败:', error);
            return null;
        }
    }

    async getInviteLeaderboard() {
        try {
            const response = await api.get('/invite/leaderboard');
            return response.data;
        } catch (error) {
            console.error('获取邀请排行榜失败:', error);
            return [];
        }
    }

    async validateInviteCode(code) {
        try {
            const response = await api.get(`/invite/validate/${code}`);
            return response.data;
        } catch (error) {
            console.error('验证邀请码失败:', error);
            return null;
        }
    }

    // 显示邀请详情
    async showInviteDetails() {
        const details = await this.getInviteDetails();
        if (!details) return;

        // 创建邀请详情模态框
        this.createInviteDetailsModal(details);
    }

    createInviteDetailsModal(details) {
        // 创建模态框HTML
        const modalHTML = `
            <div id="inviteDetailsModal" class="modal">
                <div class="modal-content">
                    <span class="close" onclick="this.parentElement.parentElement.remove()">&times;</span>
                    <h3>邀请详情</h3>
                    <div class="invite-details">
                        <div class="invite-stats">
                            <div class="stat-item">
                                <span class="stat-number">${details.pagination.total}</span>
                                <span class="stat-label">总邀请数</span>
                            </div>
                        </div>
                        <div class="invite-list">
                            <h4>邀请记录</h4>
                            <div class="invite-items">
                                ${details.invites.map(invite => `
                                    <div class="invite-item">
                                        <div class="invitee-info">
                                            <img src="${invite.invitee_avatar || 'images/default-avatar.png'}" alt="头像" class="invitee-avatar">
                                            <div class="invitee-details">
                                                <div class="invitee-name">${invite.invitee_name}</div>
                                                <div class="invitee-member">${this.getMemberTypeText(invite.invitee_member_type)}</div>
                                            </div>
                                        </div>
                                        <div class="invite-meta">
                                            <div class="invite-time">${formatDate(invite.invite_time)}</div>
                                            <div class="reward-status ${invite.reward_given ? 'given' : 'pending'}">
                                                ${invite.reward_given ? '已奖励' : '待奖励'}
                                            </div>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // 添加到页面
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        
        // 显示模态框
        const modal = document.getElementById('inviteDetailsModal');
        modal.style.display = 'block';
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

    // 显示邀请排行榜
    async showInviteLeaderboard() {
        const leaderboard = await this.getInviteLeaderboard();
        if (!leaderboard) return;

        // 创建排行榜模态框
        this.createLeaderboardModal(leaderboard);
    }

    createLeaderboardModal(leaderboard) {
        const modalHTML = `
            <div id="leaderboardModal" class="modal">
                <div class="modal-content">
                    <span class="close" onclick="this.parentElement.parentElement.remove()">&times;</span>
                    <h3>邀请排行榜</h3>
                    <div class="leaderboard">
                        ${leaderboard.map((user, index) => `
                            <div class="leaderboard-item ${index < 3 ? 'top' : ''}">
                                <div class="rank">${index + 1}</div>
                                <div class="user-info">
                                    <img src="${user.avatar || 'images/default-avatar.png'}" alt="头像" class="user-avatar">
                                    <div class="user-details">
                                        <div class="user-name">${user.nickname}</div>
                                        <div class="invite-count">邀请 ${user.invite_count} 人</div>
                                    </div>
                                </div>
                                ${index < 3 ? '<div class="medal">🏆</div>' : ''}
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);
        
        const modal = document.getElementById('leaderboardModal');
        modal.style.display = 'block';
    }

    // 生成邀请分享内容
    generateShareContent() {
        if (!this.inviteInfo) return '';

        const content = `
🎉 发现了一个超好用的AI购物助手！

🔍 智能搜索商品，实时比价
💰 自动匹配优惠券，省钱省心
🤖 AI推荐，帮你做出最佳购买决策
👥 邀请好友还能获得会员奖励

我的邀请码：${this.inviteInfo.inviteCode}
立即体验：${this.inviteInfo.inviteLink}

快来一起享受智能购物的乐趣吧！
        `.trim();

        return content;
    }

    // 分享到社交媒体
    async shareToSocial(platform) {
        const content = this.generateShareContent();
        
        switch (platform) {
            case 'wechat':
                // 微信分享（需要微信JS-SDK）
                showToast('请复制链接手动分享到微信', 'info');
                await copyToClipboard(this.inviteInfo.inviteLink);
                break;
                
            case 'weibo':
                const weiboUrl = `https://service.weibo.com/share/share.php?url=${encodeURIComponent(this.inviteInfo.inviteLink)}&title=${encodeURIComponent(content)}`;
                window.open(weiboUrl, '_blank');
                break;
                
            case 'qq':
                const qqUrl = `https://connect.qq.com/widget/shareqq/index.html?url=${encodeURIComponent(this.inviteInfo.inviteLink)}&title=${encodeURIComponent('AI购物助手')}&summary=${encodeURIComponent(content)}`;
                window.open(qqUrl, '_blank');
                break;
                
            default:
                await copyToClipboard(content);
                showToast('分享内容已复制到剪贴板', 'success');
        }
    }

    // 获取邀请奖励信息
    getRewardInfo() {
        if (!this.inviteInfo) return null;

        const rewards = this.inviteInfo.rewards;
        const currentCount = this.inviteInfo.inviteCount;
        
        return {
            currentCount,
            nextReward: rewards.nextReward,
            milestones: rewards.milestones,
            progress: this.calculateProgress(currentCount, rewards.milestones)
        };
    }

    calculateProgress(currentCount, milestones) {
        const progress = [];
        
        milestones.forEach(milestone => {
            const isCompleted = currentCount >= milestone.count;
            const isCurrent = currentCount < milestone.count && 
                             (milestone.count === milestones[0].count || 
                              currentCount >= milestones[milestones.indexOf(milestone) - 1].count);
            
            progress.push({
                ...milestone,
                completed: isCompleted,
                current: isCurrent,
                progress: Math.min(100, (currentCount / milestone.count) * 100)
            });
        });
        
        return progress;
    }

    // 显示邀请奖励进度
    showRewardProgress() {
        const rewardInfo = this.getRewardInfo();
        if (!rewardInfo) return;

        const modalHTML = `
            <div id="rewardProgressModal" class="modal">
                <div class="modal-content">
                    <span class="close" onclick="this.parentElement.parentElement.remove()">&times;</span>
                    <h3>邀请奖励进度</h3>
                    <div class="reward-progress">
                        <div class="current-stats">
                            <div class="current-count">当前邀请：${rewardInfo.currentCount} 人</div>
                            ${rewardInfo.nextReward ? `
                                <div class="next-reward">
                                    下一个奖励：邀请 ${rewardInfo.nextReward.remaining} 人获得 ${rewardInfo.nextReward.reward}
                                </div>
                            ` : '<div class="next-reward">🎉 已获得所有奖励！</div>'}
                        </div>
                        <div class="progress-list">
                            ${rewardInfo.progress.map(item => `
                                <div class="progress-item ${item.completed ? 'completed' : item.current ? 'current' : ''}">
                                    <div class="progress-bar">
                                        <div class="progress-fill" style="width: ${item.progress}%"></div>
                                    </div>
                                    <div class="progress-info">
                                        <span class="progress-label">邀请 ${item.count} 人</span>
                                        <span class="progress-reward">${item.reward}</span>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);
        
        const modal = document.getElementById('rewardProgressModal');
        modal.style.display = 'block';
    }
}

// 创建全局邀请管理器实例
const inviteManager = new InviteManager();

// 导出供其他模块使用
window.inviteManager = inviteManager;
