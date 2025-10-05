const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');

const db = new sqlite3.Database(process.env.DB_PATH || './database/db.sqlite');

// 生成邀请码
function generateInviteCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 6; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

// 用户注册
router.post('/register', (req, res) => {
    const { nickname, inviteCode } = req.body;
    
    if (!nickname) {
        return res.status(400).json({ error: '昵称不能为空' });
    }

    // 生成用户信息
    const openid = uuidv4(); // 模拟微信openid
    const userInviteCode = generateInviteCode();
    
    // 检查邀请码是否存在
    let inviterId = null;
    if (inviteCode) {
        db.get('SELECT id FROM users WHERE invite_code = ?', [inviteCode], (err, inviter) => {
            if (err) {
                return res.status(500).json({ error: '数据库错误' });
            }
            if (inviter) {
                inviterId = inviter.id;
            }
            createUser();
        });
    } else {
        createUser();
    }

    function createUser() {
        // 创建新用户
        const memberExpire = new Date();
        memberExpire.setDate(memberExpire.getDate() + 3); // 3天试用期

        db.run(
            'INSERT INTO users (openid, nickname, invite_code, invited_by, member_type, member_expire) VALUES (?, ?, ?, ?, ?, ?)',
            [openid, nickname, userInviteCode, inviteCode || null, 'trial', memberExpire.toISOString()],
            function(err) {
                if (err) {
                    if (err.message.includes('UNIQUE constraint failed')) {
                        return res.status(400).json({ error: '邀请码已存在，请重试' });
                    }
                    return res.status(500).json({ error: '用户创建失败' });
                }

                const newUserId = this.lastID;

                // 如果有邀请者，记录邀请关系并给奖励
                if (inviterId) {
                    // 记录邀请关系
                    db.run(
                        'INSERT INTO invites (inviter_id, invitee_id, invite_code) VALUES (?, ?, ?)',
                        [inviterId, newUserId, inviteCode],
                        (err) => {
                            if (err) {
                                console.error('邀请记录创建失败:', err);
                            }
                        }
                    );

                    // 给邀请者奖励7天会员
                    db.run(
                        'UPDATE users SET member_expire = datetime(member_expire, "+7 days") WHERE id = ?',
                        [inviterId],
                        (err) => {
                            if (err) {
                                console.error('邀请者奖励发放失败:', err);
                            }
                        }
                    );
                }

                // 生成JWT token
                const token = jwt.sign(
                    { userId: newUserId, openid: openid },
                    process.env.JWT_SECRET || 'default_secret',
                    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
                );

                res.json({
                    success: true,
                    message: '注册成功',
                    data: {
                        userId: newUserId,
                        nickname: nickname,
                        inviteCode: userInviteCode,
                        memberType: 'trial',
                        memberExpire: memberExpire.toISOString(),
                        token: token
                    }
                });
            }
        );
    }
});

// 用户登录
router.post('/login', (req, res) => {
    const { openid } = req.body;
    
    if (!openid) {
        return res.status(400).json({ error: 'openid不能为空' });
    }

    db.get('SELECT * FROM users WHERE openid = ?', [openid], (err, user) => {
        if (err) {
            return res.status(500).json({ error: '数据库错误' });
        }

        if (!user) {
            return res.status(404).json({ error: '用户不存在' });
        }

        // 生成JWT token
        const token = jwt.sign(
            { userId: user.id, openid: user.openid },
            process.env.JWT_SECRET || 'default_secret',
            { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
        );

        res.json({
            success: true,
            message: '登录成功',
            data: {
                userId: user.id,
                nickname: user.nickname,
                avatar: user.avatar,
                inviteCode: user.invite_code,
                memberType: user.member_type,
                memberExpire: user.member_expire,
                token: token
            }
        });
    });
});

// 验证token中间件
const verifyToken = (req, res, next) => {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
        return res.status(401).json({ error: '未提供token' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'default_secret');
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(401).json({ error: 'token无效' });
    }
};

// 获取用户信息
router.get('/profile', verifyToken, (req, res) => {
    const userId = req.user.userId;

    db.get('SELECT * FROM users WHERE id = ?', [userId], (err, user) => {
        if (err) {
            return res.status(500).json({ error: '数据库错误' });
        }

        if (!user) {
            return res.status(404).json({ error: '用户不存在' });
        }

        // 获取邀请统计
        db.get('SELECT COUNT(*) as count FROM invites WHERE inviter_id = ?', [userId], (err, stats) => {
            if (err) {
                return res.status(500).json({ error: '数据库错误' });
            }

            res.json({
                success: true,
                data: {
                    userId: user.id,
                    nickname: user.nickname,
                    avatar: user.avatar,
                    inviteCode: user.invite_code,
                    memberType: user.member_type,
                    memberExpire: user.member_expire,
                    inviteCount: stats.count,
                    createdAt: user.created_at
                }
            });
        });
    });
});

// 更新用户信息
router.put('/profile', verifyToken, (req, res) => {
    const userId = req.user.userId;
    const { nickname, avatar } = req.body;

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
            message: '更新成功'
        });
    });
});

module.exports = router;