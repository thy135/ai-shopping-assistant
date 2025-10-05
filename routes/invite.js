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

// 生成邀请码
function generateInviteCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 6; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

// 获取用户邀请信息
router.get('/info', verifyToken, (req, res) => {
    const userId = req.user.userId;
    
    db.get('SELECT invite_code FROM users WHERE id = ?', [userId], (err, user) => {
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

            // 获取邀请奖励统计
            db.get('SELECT COUNT(*) as reward_count FROM invites WHERE inviter_id = ? AND reward_given = 1', [userId], (err, rewardStats) => {
                if (err) {
                    return res.status(500).json({ error: '数据库错误' });
                }

                res.json({
                    success: true,
                    data: {
                        inviteCode: user.invite_code,
                        inviteCount: stats.count,
                        rewardCount: rewardStats.count,
                        inviteLink: `${process.env.DOMAIN || 'http://localhost:3000'}/invite/${user.invite_code}`,
                        rewards: {
                            nextReward: getNextReward(stats.count),
                            milestones: [
                                { count: 5, reward: '15天会员' },
                                { count: 10, reward: '30天会员' },
                                { count: 20, reward: '60天会员' },
                                { count: 50, reward: '终身会员' }
                            ]
                        }
                    }
                });
            });
        });
    });
});

// 获取下一个奖励信息
function getNextReward(currentCount) {
    if (currentCount < 5) {
        return { count: 5, reward: '15天会员', remaining: 5 - currentCount };
    } else if (currentCount < 10) {
        return { count: 10, reward: '30天会员', remaining: 10 - currentCount };
    } else if (currentCount < 20) {
        return { count: 20, reward: '60天会员', remaining: 20 - currentCount };
    } else if (currentCount < 50) {
        return { count: 50, reward: '终身会员', remaining: 50 - currentCount };
    } else {
        return null; // 已达到最高奖励
    }
}

// 处理邀请注册
router.post('/register', (req, res) => {
    const { inviteCode, userInfo } = req.body;
    
    if (!inviteCode) {
        return res.status(400).json({ error: '邀请码不能为空' });
    }

    if (!userInfo || !userInfo.nickname) {
        return res.status(400).json({ error: '用户信息不完整' });
    }

    // 查找邀请者
    db.get('SELECT id FROM users WHERE invite_code = ?', [inviteCode], (err, inviter) => {
        if (err) {
            return res.status(500).json({ error: '数据库错误' });
        }

        if (!inviter) {
            return res.status(400).json({ error: '无效的邀请码' });
        }

        // 创建新用户
        const newInviteCode = generateInviteCode();
        const memberExpire = new Date();
        memberExpire.setDate(memberExpire.getDate() + 3); // 3天试用期

        db.run(
            'INSERT INTO users (openid, nickname, avatar, invite_code, invited_by, member_type, member_expire) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [userInfo.openid || generateInviteCode(), userInfo.nickname, userInfo.avatar || null, newInviteCode, inviteCode, 'trial', memberExpire.toISOString()],
            function(err) {
                if (err) {
                    if (err.message.includes('UNIQUE constraint failed')) {
                        return res.status(400).json({ error: '邀请码已存在，请重试' });
                    }
                    return res.status(500).json({ error: '用户创建失败' });
                }

                const newUserId = this.lastID;

                // 记录邀请关系
                db.run(
                    'INSERT INTO invites (inviter_id, invitee_id, invite_code) VALUES (?, ?, ?)',
                    [inviter.id, newUserId, inviteCode],
                    (err) => {
                        if (err) {
                            console.error('邀请记录创建失败:', err);
                        }
                    }
                );

                // 给邀请者奖励
                db.run(
                    'UPDATE users SET member_expire = datetime(member_expire, "+7 days") WHERE id = ?',
                    [inviter.id],
                    (err) => {
                        if (err) {
                            console.error('邀请者奖励发放失败:', err);
                        } else {
                            // 标记奖励已发放
                            db.run(
                                'UPDATE invites SET reward_given = 1 WHERE inviter_id = ? AND invitee_id = ?',
                                [inviter.id, newUserId],
                                (err) => {
                                    if (err) {
                                        console.error('奖励标记失败:', err);
                                    }
                                }
                            );
                        }
                    }
                );

                // 检查里程碑奖励
                checkMilestoneRewards(inviter.id);

                res.json({
                    success: true,
                    message: '注册成功，已获得3天会员体验',
                    data: {
                        userId: newUserId,
                        inviteCode: newInviteCode,
                        memberExpire: memberExpire.toISOString(),
                        inviterReward: '邀请者已获得7天会员奖励'
                    }
                });
            }
        );
    });
});

// 检查里程碑奖励
function checkMilestoneRewards(inviterId) {
    db.get('SELECT COUNT(*) as count FROM invites WHERE inviter_id = ?', [inviterId], (err, stats) => {
        if (err) {
            console.error('获取邀请统计失败:', err);
            return;
        }

        const count = stats.count;
        let additionalReward = 0;

        // 检查里程碑奖励
        if (count === 5) {
            additionalReward = 15; // 15天
        } else if (count === 10) {
            additionalReward = 30; // 30天
        } else if (count === 20) {
            additionalReward = 60; // 60天
        } else if (count === 50) {
            // 终身会员
            const expireDate = new Date();
            expireDate.setFullYear(expireDate.getFullYear() + 100);
            
            db.run('UPDATE users SET member_type = "lifetime", member_expire = ? WHERE id = ?', 
                [expireDate.toISOString(), inviterId], (err) => {
                if (err) {
                    console.error('终身会员设置失败:', err);
                } else {
                    console.log(`用户 ${inviterId} 获得终身会员奖励`);
                }
            });
            return;
        }

        if (additionalReward > 0) {
            db.run('UPDATE users SET member_expire = datetime(member_expire, "+' + additionalReward + ' days") WHERE id = ?', 
                [inviterId], (err) => {
                if (err) {
                    console.error('里程碑奖励发放失败:', err);
                } else {
                    console.log(`用户 ${inviterId} 获得里程碑奖励: ${additionalReward}天`);
                }
            });
        }
    });
}

// 获取邀请排行榜
router.get('/leaderboard', (req, res) => {
    const limit = parseInt(req.query.limit) || 10;

    const sql = `
        SELECT u.nickname, u.avatar, COUNT(i.id) as invite_count
        FROM users u
        LEFT JOIN invites i ON u.id = i.inviter_id
        GROUP BY u.id
        ORDER BY invite_count DESC
        LIMIT ?
    `;

    db.all(sql, [limit], (err, leaderboard) => {
        if (err) {
            return res.status(500).json({ error: '获取排行榜失败' });
        }

        res.json({
            success: true,
            data: leaderboard
        });
    });
});

// 获取邀请详情
router.get('/details', verifyToken, (req, res) => {
    const userId = req.user.userId;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const sql = `
        SELECT 
            u.nickname as invitee_name,
            u.avatar as invitee_avatar,
            u.member_type as invitee_member_type,
            i.created_at as invite_time,
            i.reward_given
        FROM invites i
        INNER JOIN users u ON i.invitee_id = u.id
        WHERE i.inviter_id = ?
        ORDER BY i.created_at DESC
        LIMIT ? OFFSET ?
    `;

    db.all(sql, [userId, limit, offset], (err, invites) => {
        if (err) {
            return res.status(500).json({ error: '获取邀请详情失败' });
        }

        // 获取总数
        db.get('SELECT COUNT(*) as total FROM invites WHERE inviter_id = ?', [userId], (err, countResult) => {
            if (err) {
                return res.status(500).json({ error: '获取邀请总数失败' });
            }

            res.json({
                success: true,
                data: {
                    invites: invites,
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

// 验证邀请码
router.get('/validate/:code', (req, res) => {
    const inviteCode = req.params.code;

    db.get('SELECT id, nickname FROM users WHERE invite_code = ?', [inviteCode], (err, user) => {
        if (err) {
            return res.status(500).json({ error: '数据库错误' });
        }

        if (!user) {
            return res.status(404).json({ error: '无效的邀请码' });
        }

        res.json({
            success: true,
            data: {
                valid: true,
                inviterName: user.nickname,
                message: `您正在通过 ${user.nickname} 的邀请注册`
            }
        });
    });
});

module.exports = router;
