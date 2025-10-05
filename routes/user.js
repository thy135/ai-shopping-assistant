const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();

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

// 获取用户统计信息
router.get('/stats', verifyToken, (req, res) => {
    const userId = req.user.userId;

    // 获取用户基本信息
    db.get('SELECT * FROM users WHERE id = ?', [userId], (err, user) => {
        if (err) {
            return res.status(500).json({ error: '数据库错误' });
        }

        if (!user) {
            return res.status(404).json({ error: '用户不存在' });
        }

        // 获取各种统计信息
        const stats = {};

        // 搜索次数
        db.get('SELECT COUNT(*) as count FROM search_history WHERE user_id = ?', [userId], (err, searchStats) => {
            if (err) {
                console.error('获取搜索统计失败:', err);
            } else {
                stats.searchCount = searchStats.count;
            }

            // 收藏数量
            db.get('SELECT COUNT(*) as count FROM favorites WHERE user_id = ?', [userId], (err, favoriteStats) => {
                if (err) {
                    console.error('获取收藏统计失败:', err);
                } else {
                    stats.favoriteCount = favoriteStats.count;
                }

                // 邀请数量
                db.get('SELECT COUNT(*) as count FROM invites WHERE inviter_id = ?', [userId], (err, inviteStats) => {
                    if (err) {
                        console.error('获取邀请统计失败:', err);
                    } else {
                        stats.inviteCount = inviteStats.count;
                    }

                    // 支付记录
                    db.get('SELECT COUNT(*) as count FROM payments WHERE user_id = ? AND status = "completed"', [userId], (err, paymentStats) => {
                        if (err) {
                            console.error('获取支付统计失败:', err);
                        } else {
                            stats.paymentCount = paymentStats.count;
                        }

                        res.json({
                            success: true,
                            data: {
                                user: {
                                    id: user.id,
                                    nickname: user.nickname,
                                    avatar: user.avatar,
                                    memberType: user.member_type,
                                    memberExpire: user.member_expire,
                                    inviteCode: user.invite_code,
                                    createdAt: user.created_at
                                },
                                stats: {
                                    searchCount: stats.searchCount || 0,
                                    favoriteCount: stats.favoriteCount || 0,
                                    inviteCount: stats.inviteCount || 0,
                                    paymentCount: stats.paymentCount || 0
                                }
                            }
                        });
                    });
                });
            });
        });
    });
});

// 获取用户活动记录
router.get('/activity', verifyToken, (req, res) => {
    const userId = req.user.userId;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    // 获取搜索历史
    const searchSql = `
        SELECT 'search' as type, keyword as content, created_at, NULL as extra
        FROM search_history 
        WHERE user_id = ?
    `;

    // 获取收藏记录
    const favoriteSql = `
        SELECT 'favorite' as type, p.name as content, f.created_at, p.platform as extra
        FROM favorites f
        INNER JOIN products p ON f.product_id = p.id
        WHERE f.user_id = ?
    `;

    // 获取邀请记录
    const inviteSql = `
        SELECT 'invite' as type, u.nickname as content, i.created_at, '新用户' as extra
        FROM invites i
        INNER JOIN users u ON i.invitee_id = u.id
        WHERE i.inviter_id = ?
    `;

    // 获取支付记录
    const paymentSql = `
        SELECT 'payment' as type, 
               CASE 
                   WHEN payment_type = 'card' THEN '卡密支付'
                   WHEN payment_type = 'wechat' THEN '微信支付'
                   ELSE payment_type
               END as content,
               created_at,
               amount as extra
        FROM payments 
        WHERE user_id = ? AND status = 'completed'
    `;

    // 合并所有活动记录
    const combinedSql = `
        ${searchSql}
        UNION ALL
        ${favoriteSql}
        UNION ALL
        ${inviteSql}
        UNION ALL
        ${paymentSql}
        ORDER BY created_at DESC
        LIMIT ? OFFSET ?
    `;

    db.all(combinedSql, [userId, userId, userId, userId, limit, offset], (err, activities) => {
        if (err) {
            return res.status(500).json({ error: '获取活动记录失败' });
        }

        // 获取总数（简化版本，实际应该分别统计）
        const totalSql = `
            SELECT (
                (SELECT COUNT(*) FROM search_history WHERE user_id = ?) +
                (SELECT COUNT(*) FROM favorites WHERE user_id = ?) +
                (SELECT COUNT(*) FROM invites WHERE inviter_id = ?) +
                (SELECT COUNT(*) FROM payments WHERE user_id = ? AND status = 'completed')
            ) as total
        `;

        db.get(totalSql, [userId, userId, userId, userId], (err, countResult) => {
            if (err) {
                return res.status(500).json({ error: '获取活动总数失败' });
            }

            res.json({
                success: true,
                data: {
                    activities: activities,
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

// 更新用户设置
router.put('/settings', verifyToken, (req, res) => {
    const userId = req.user.userId;
    const { nickname, avatar, preferences } = req.body;

    const updates = [];
    const values = [];

    if (nickname) {
        updates.push('nickname = ?');
        values.push(nickname);
    }

    if (avatar) {
        updates.push('avatar = ?');
        values.push(avatar);
    }

    if (updates.length === 0) {
        return res.status(400).json({ error: '没有要更新的字段' });
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(userId);

    const sql = `UPDATE users SET ${updates.join(', ')} WHERE id = ?`;

    db.run(sql, values, function(err) {
        if (err) {
            return res.status(500).json({ error: '更新失败' });
        }

        res.json({
            success: true,
            message: '设置更新成功'
        });
    });
});

// 获取会员状态
router.get('/membership', verifyToken, (req, res) => {
    const userId = req.user.userId;

    db.get('SELECT member_type, member_expire FROM users WHERE id = ?', [userId], (err, user) => {
        if (err) {
            return res.status(500).json({ error: '数据库错误' });
        }

        if (!user) {
            return res.status(404).json({ error: '用户不存在' });
        }

        const now = new Date();
        const expireDate = new Date(user.member_expire);
        const isExpired = expireDate < now;
        const daysLeft = Math.ceil((expireDate - now) / (1000 * 60 * 60 * 24));

        res.json({
            success: true,
            data: {
                memberType: user.member_type,
                memberExpire: user.member_expire,
                isExpired: isExpired,
                daysLeft: Math.max(0, daysLeft),
                status: isExpired ? 'expired' : (user.member_type === 'free' ? 'free' : 'premium')
            }
        });
    });
});

// 删除用户数据
router.delete('/data', verifyToken, (req, res) => {
    const userId = req.user.userId;
    const { confirmText } = req.body;

    if (confirmText !== 'DELETE') {
        return res.status(400).json({ error: '请确认删除操作' });
    }

    // 开始事务
    db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        // 删除用户相关数据
        db.run('DELETE FROM search_history WHERE user_id = ?', [userId]);
        db.run('DELETE FROM favorites WHERE user_id = ?', [userId]);
        db.run('DELETE FROM invites WHERE inviter_id = ? OR invitee_id = ?', [userId, userId]);
        db.run('DELETE FROM payments WHERE user_id = ?', [userId]);
        db.run('DELETE FROM users WHERE id = ?', [userId], function(err) {
            if (err) {
                db.run('ROLLBACK');
                return res.status(500).json({ error: '删除用户数据失败' });
            }

            if (this.changes === 0) {
                db.run('ROLLBACK');
                return res.status(404).json({ error: '用户不存在' });
            }

            db.run('COMMIT', (err) => {
                if (err) {
                    return res.status(500).json({ error: '删除操作失败' });
                }

                res.json({
                    success: true,
                    message: '用户数据已删除'
                });
            });
        });
    });
});

// 导出用户数据
router.get('/export', verifyToken, (req, res) => {
    const userId = req.user.userId;

    // 获取用户基本信息
    db.get('SELECT * FROM users WHERE id = ?', [userId], (err, user) => {
        if (err) {
            return res.status(500).json({ error: '数据库错误' });
        }

        if (!user) {
            return res.status(404).json({ error: '用户不存在' });
        }

        // 获取用户相关数据
        const exportData = {
            user: user,
            searchHistory: [],
            favorites: [],
            invites: [],
            payments: []
        };

        // 获取搜索历史
        db.all('SELECT * FROM search_history WHERE user_id = ?', [userId], (err, searchHistory) => {
            if (!err) exportData.searchHistory = searchHistory;

            // 获取收藏
            db.all(`
                SELECT f.*, p.name, p.platform, p.price 
                FROM favorites f 
                INNER JOIN products p ON f.product_id = p.id 
                WHERE f.user_id = ?
            `, [userId], (err, favorites) => {
                if (!err) exportData.favorites = favorites;

                // 获取邀请记录
                db.all(`
                    SELECT i.*, u.nickname as invitee_name 
                    FROM invites i 
                    INNER JOIN users u ON i.invitee_id = u.id 
                    WHERE i.inviter_id = ?
                `, [userId], (err, invites) => {
                    if (!err) exportData.invites = invites;

                    // 获取支付记录
                    db.all('SELECT * FROM payments WHERE user_id = ?', [userId], (err, payments) => {
                        if (!err) exportData.payments = payments;

                        res.json({
                            success: true,
                            data: exportData,
                            exportTime: new Date().toISOString()
                        });
                    });
                });
            });
        });
    });
});

module.exports = router;
