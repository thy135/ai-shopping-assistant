// 支付相关功能

class PaymentManager {
    constructor() {
        this.currentPaymentType = null;
        this.currentOrderId = null;
        this.init();
    }

    init() {
        this.bindEvents();
    }

    bindEvents() {
        // 关闭支付模态框
        document.getElementById('closePaymentModal')?.addEventListener('click', () => {
            this.hidePaymentModal();
        });

        // 支付模态框背景点击关闭
        document.getElementById('paymentModal')?.addEventListener('click', (e) => {
            if (e.target.id === 'paymentModal') {
                this.hidePaymentModal();
            }
        });

        // 支付标签页切换
        document.querySelectorAll('#paymentModal .tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.switchPaymentTab(e.target.dataset.tab);
            });
        });

        // 卡密支付
        document.getElementById('cardPayBtn')?.addEventListener('click', () => {
            this.cardPayment();
        });

        // 微信支付
        document.getElementById('wechatPayBtn')?.addEventListener('click', () => {
            this.wechatPayment();
        });
    }

    showPaymentModal(type) {
        if (!authManager.isLoggedIn()) {
            showToast('请先登录', 'warning');
            authManager.showAuthModal('login');
            return;
        }

        this.currentPaymentType = type;
        const modal = document.getElementById('paymentModal');
        modal.style.display = 'block';
        
        // 根据类型设置默认标签页
        this.switchPaymentTab('card');
    }

    hidePaymentModal() {
        const modal = document.getElementById('paymentModal');
        modal.style.display = 'none';
        this.currentPaymentType = null;
        this.currentOrderId = null;
    }

    switchPaymentTab(tab) {
        // 更新标签按钮状态
        document.querySelectorAll('#paymentModal .tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`#paymentModal [data-tab="${tab}"]`).classList.add('active');

        // 显示对应表单
        document.getElementById('cardPayment').style.display = tab === 'card' ? 'block' : 'none';
        document.getElementById('wechatPayment').style.display = tab === 'wechat' ? 'block' : 'none';
    }

    async cardPayment() {
        const cardCodeInput = document.getElementById('cardCode');
        const cardCode = cardCodeInput.value.trim();

        if (!cardCode) {
            showToast('请输入卡密', 'warning');
            return;
        }

        try {
            showLoading();
            
            const response = await api.post('/payment/card', {
                cardCode: cardCode
            });
            
            if (response.success) {
                showToast('卡密兑换成功！', 'success');
                this.hidePaymentModal();
                
                // 更新用户信息
                await authManager.updateProfileInfo();
                
                // 清空输入框
                cardCodeInput.value = '';
            }
        } catch (error) {
            handleError(error, '卡密支付');
        } finally {
            hideLoading();
        }
    }

    async wechatPayment() {
        const screenshotInput = document.getElementById('paymentScreenshot');
        const file = screenshotInput.files[0];

        if (!file) {
            showToast('请上传支付截图', 'warning');
            return;
        }

        if (!this.currentOrderId) {
            showToast('订单信息错误，请重新开始', 'error');
            return;
        }

        try {
            showLoading();
            
            const formData = new FormData();
            formData.append('screenshot', file);
            formData.append('orderId', this.currentOrderId);

            const response = await fetch('/api/payment/wechat/verify', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${authManager.getToken()}`
                },
                body: formData
            });

            const data = await response.json();
            
            if (data.success) {
                showToast('支付截图已提交，请等待审核（通常5分钟内完成）', 'success');
                this.hidePaymentModal();
                
                // 清空文件输入
                screenshotInput.value = '';
            } else {
                throw new Error(data.error || '提交失败');
            }
        } catch (error) {
            handleError(error, '微信支付');
        } finally {
            hideLoading();
        }
    }

    async createWechatOrder() {
        if (!this.currentPaymentType) {
            throw new Error('支付类型未设置');
        }

        const packages = {
            'month': { amount: 29, name: '专业版月卡' },
            'year': { amount: 199, name: '专业版年卡' },
            'lifetime': { amount: 499, name: '终身版' }
        };

        const packageInfo = packages[this.currentPaymentType];
        if (!packageInfo) {
            throw new Error('无效的支付类型');
        }

        try {
            const response = await api.post('/payment/wechat', {
                amount: packageInfo.amount,
                paymentType: this.currentPaymentType
            });
            
            if (response.success) {
                this.currentOrderId = response.data.orderId;
                return response.data;
            }
        } catch (error) {
            throw error;
        }
    }

    async getPaymentHistory() {
        try {
            const response = await api.get('/payment/history');
            return response.data;
        } catch (error) {
            console.error('获取支付记录失败:', error);
            return null;
        }
    }

    async getMembershipPackages() {
        try {
            const response = await api.get('/payment/packages');
            return response.data;
        } catch (error) {
            console.error('获取会员套餐失败:', error);
            return [];
        }
    }

    // 显示支付记录
    async showPaymentHistory() {
        const history = await this.getPaymentHistory();
        if (!history) return;

        // 这里可以创建一个模态框显示支付记录
        console.log('支付记录:', history);
    }

    // 格式化支付状态
    formatPaymentStatus(status) {
        const statusMap = {
            'pending': '待支付',
            'verifying': '审核中',
            'completed': '已完成',
            'rejected': '已拒绝'
        };
        return statusMap[status] || status;
    }

    // 格式化支付类型
    formatPaymentType(type) {
        const typeMap = {
            'card': '卡密支付',
            'wechat': '微信支付'
        };
        return typeMap[type] || type;
    }
}

// 创建全局支付管理器实例
const paymentManager = new PaymentManager();

// 全局函数供HTML调用
window.showPaymentModal = function(type) {
    paymentManager.showPaymentModal(type);
};

// 导出供其他模块使用
window.paymentManager = paymentManager;
