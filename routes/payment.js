const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const db = new sqlite3.Database(process.env.DB_PATH || './database/db.sqlite');

// 验证token中间件
const verifyToken = (req, res, next) => {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
        return res.status(401).json({ error: '未提供token' });
    }

    try {
        const jwt = require('jsonwebtoken');
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'default_secret');
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(401).json({ error: 'token无效' });
    }
};

// 配置multer用于文件上传
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadPath = process.env.UPLOAD_PATH || './public/uploads';
        if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
        }
        cb(null, uploadPath);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'payment-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ 
    storage: storage,
    limits: {
        fileSize: parseInt(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024 // 5MB
    },
    fileFilter: function (req, file, cb) {
        // 只允许图片文件
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('只允许上传图片文件'), false);
        }
    }
});

// 卡密支付
router.post('/card', verifyToken, (req, res) => {
    const { cardCode } = req.body;
    const userId = req.user.userId;
    
    if (!cardCode) {
        return res.status(400).json({ error: '卡密不能为空' });
    }

    // 验证卡密
    db.get('SELECT * FROM card_codes WHERE code = ? AND status = "unused"', [cardCode], (err, card) => {
        if (err) {
            return res.status(500).json({ error: '数据库错误' });
        }

        if (!card) {
            return res.status(400).json({ error: '无效或已使用的卡密' });
        }

        // 更新卡密状态
        db.run('UPDATE card_codes SET status = "used", used_by = ?, used_at = CURRENT_TIMESTAMP WHERE code = ?', 
            [userId, cardCode], (err) => {
            if (err) {
                return res.status(500).json({ error: '卡密使用失败' });
            }

            // 更新用户会员状态
            const expireDate = new Date();
            if (card.type === 'month') {
                expireDate.setMonth(expireDate.getMonth() + 1);
            } else if (card.type === 'year') {
                expireDate.setFullYear(expireDate.getFullYear() + 1);
            } else if (card.type === 'lifetime') {
                expireDate.setFullYear(expireDate.getFullYear() + 100);
            }

            db.run('UPDATE users SET member_type = "premium", member_expire = ? WHERE id = ?', 
                [expireDate.toISOString(), userId], (err) => {
                if (err) {
                    return res.status(500).json({ error: '会员状态更新失败' });
                }

                // 记录支付
                db.run('INSERT INTO payments (user_id, payment_type, amount, status, transaction_id) VALUES (?, ?, ?, ?, ?)',
                    [userId, 'card', card.amount, 'completed', cardCode], (err) => {
                    if (err) {
                        console.error('支付记录创建失败:', err);
                    }
                });

                res.json({
                    success: true,
                    message: '卡密兑换成功',
                    data: {
                        memberType: 'premium',
                        memberExpire: expireDate.toISOString(),
                        cardType: card.type
                    }
                });
            });
        });
    });
});

// 微信收款码支付
router.post('/wechat', verifyToken, (req, res) => {
    const { amount, paymentType } = req.body;
    const userId = req.user.userId;
    
    if (!amount || !paymentType) {
        return res.status(400).json({ error: '支付金额和类型不能为空' });
    }

    // 验证支付类型
    const validTypes = ['month', 'year', 'lifetime'];
    if (!validTypes.includes(paymentType)) {
        return res.status(400).json({ error: '无效的支付类型' });
    }

    // 生成订单号
    const orderId = 'WX' + Date.now() + Math.random().toString(36).substr(2, 9);
    
    // 创建支付记录
    db.run('INSERT INTO payments (user_id, payment_type, amount, status, transaction_id) VALUES (?, ?, ?, ?, ?)',
        [userId, 'wechat', amount, 'pending', orderId], function(err) {
        if (err) {
            return res.status(500).json({ error: '支付记录创建失败' });
        }

        res.json({
            success: true,
            data: {
                orderId: orderId,
                amount: amount,
                paymentType: paymentType,
                qrCode: process.env.WECHAT_QR_CODE || '/images/wechat-qr.jpg', // 微信收款码URL
                message: '请扫码支付并上传截图'
            }
        });
    });
});

// 验证微信支付（上传截图）
router.post('/wechat/verify', verifyToken, upload.single('screenshot'), (req, res) => {
    const { orderId } = req.body;
    const userId = req.user.userId;
    
    if (!orderId) {
        return res.status(400).json({ error: '订单号不能为空' });
    }

    if (!req.file) {
        return res.status(400).json({ error: '请上传支付截图' });
    }

    const screenshotPath = req.file.path;

    // 更新支付状态为待审核
    db.run('UPDATE payments SET status = "verifying", screenshot = ? WHERE transaction_id = ? AND user_id = ?',
        [screenshotPath, orderId, userId], function(err) {
        if (err) {
            return res.status(500).json({ error: '支付验证失败' });
        }

        if (this.changes === 0) {
            return res.status(404).json({ error: '订单不存在' });
        }

        res.json({
            success: true,
            message: '支付截图已提交，请等待审核（通常5分钟内完成）'
        });
    });
});

// 获取支付记录
router.get('/history', verifyToken, (req, res) => {
    const userId = req.user.userId;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const sql = `
        SELECT * FROM payments 
        WHERE user_id = ? 
        ORDER BY created_at DESC 
        LIMIT ? OFFSET ?
    `;

    db.all(sql, [userId, limit, offset], (err, payments) => {
        if (err) {
            return res.status(500).json({ error: '获取支付记录失败' });
        }

        // 获取总数
        db.get('SELECT COUNT(*) as total FROM payments WHERE user_id = ?', [userId], (err, countResult) => {
            if (err) {
                return res.status(500).json({ error: '获取支付记录总数失败' });
            }

            res.json({
                success: true,
                data: {
                    payments: payments,
                    pagination: {
                        page: page,
                        limit: limit,
                        total: countResult.total,
                        pages: Math.ceil(countResult.total / limit)
                    }
                }
            });
        });
    });
});

// 获取会员套餐信息
router.get('/packages', (req, res) => {
    const packages = [
        {
            id: 'month',
            name: '专业版月卡',
            price: 29,
            duration: '1个月',
            features: [
                '无限次商品分析',
                '高级数据洞察',
                '价格监控提醒',
                '专属客服支持',
                '无广告体验'
            ]
        },
        {
            id: 'year',
            name: '专业版年卡',
            price: 199,
            duration: '12个月',
            originalPrice: 348,
            discount: '买11送1',
            features: [
                '所有专业版功能',
                '买11个月送1个月',
                '优先新功能体验',
                '专属客服支持',
                '无广告体验'
            ]
        },
        {
            id: 'lifetime',
            name: '终身版',
            price: 499,
            duration: '永久',
            features: [
                '永久会员资格',
                '所有现有和未来功能',
                '专属标识和特权',
                '功能建议优先权',
                '终身技术支持'
            ]
        }
    ];

    res.json({
        success: true,
        data: packages
    });
});

// 管理员：审核微信支付
router.post('/admin/verify', verifyToken, (req, res) => {
    const { orderId, action } = req.body; // action: 'approve' or 'reject'
    
    if (!orderId || !action) {
        return res.status(400).json({ error: '订单号和操作不能为空' });
    }

    if (!['approve', 'reject'].includes(action)) {
        return res.status(400).json({ error: '无效的操作' });
    }

    // 获取支付记录
    db.get('SELECT * FROM payments WHERE transaction_id = ? AND status = "verifying"', [orderId], (err, payment) => {
        if (err) {
            return res.status(500).json({ error: '数据库错误' });
        }

        if (!payment) {
            return res.status(404).json({ error: '订单不存在或已处理' });
        }

        if (action === 'approve') {
            // 批准支付，更新用户会员状态
            const expireDate = new Date();
            if (payment.payment_type === 'month') {
                expireDate.setMonth(expireDate.getMonth() + 1);
            } else if (payment.payment_type === 'year') {
                expireDate.setFullYear(expireDate.getFullYear() + 1);
            } else if (payment.payment_type === 'lifetime') {
                expireDate.setFullYear(expireDate.getFullYear() + 100);
            }

            db.run('UPDATE users SET member_type = "premium", member_expire = ? WHERE id = ?', 
                [expireDate.toISOString(), payment.user_id], (err) => {
                if (err) {
                    return res.status(500).json({ error: '用户状态更新失败' });
                }

                // 更新支付状态
                db.run('UPDATE payments SET status = "completed" WHERE transaction_id = ?', [orderId], (err) => {
                    if (err) {
                        return res.status(500).json({ error: '支付状态更新失败' });
                    }

                    res.json({
                        success: true,
                        message: '支付审核通过，用户会员状态已更新'
                    });
                });
            });
        } else {
            // 拒绝支付
            db.run('UPDATE payments SET status = "rejected" WHERE transaction_id = ?', [orderId], (err) => {
                if (err) {
                    return res.status(500).json({ error: '支付状态更新失败' });
                }

                res.json({
                    success: true,
                    message: '支付已拒绝'
                });
            });
        }
    });
});

module.exports = router;
