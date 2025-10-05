const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();
const axios = require('axios');
const cheerio = require('cheerio');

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

// 商品搜索
router.post('/search', verifyToken, (req, res) => {
    const { keyword, platform, minPrice, maxPrice, sortBy } = req.body;
    const userId = req.user.userId;

    if (!keyword) {
        return res.status(400).json({ error: '搜索关键词不能为空' });
    }

    // 记录搜索历史
    db.run(
        'INSERT INTO search_history (user_id, keyword) VALUES (?, ?)',
        [userId, keyword],
        (err) => {
            if (err) {
                console.error('搜索历史记录失败:', err);
            }
        }
    );

    // 构建查询条件
    let sql = 'SELECT * FROM products WHERE name LIKE ?';
    const params = [`%${keyword}%`];

    if (platform) {
        sql += ' AND platform = ?';
        params.push(platform);
    }

    if (minPrice) {
        sql += ' AND price >= ?';
        params.push(minPrice);
    }

    if (maxPrice) {
        sql += ' AND price <= ?';
        params.push(maxPrice);
    }

    // 排序
    switch (sortBy) {
        case 'price_asc':
            sql += ' ORDER BY price ASC';
            break;
        case 'price_desc':
            sql += ' ORDER BY price DESC';
            break;
        case 'newest':
            sql += ' ORDER BY created_at DESC';
            break;
        default:
            sql += ' ORDER BY created_at DESC';
    }

    sql += ' LIMIT 50';

    db.all(sql, params, (err, products) => {
        if (err) {
            return res.status(500).json({ error: '搜索失败' });
        }

        // 更新搜索结果数量
        db.run(
            'UPDATE search_history SET results_count = ? WHERE user_id = ? AND keyword = ? ORDER BY created_at DESC LIMIT 1',
            [products.length, userId, keyword],
            (err) => {
                if (err) {
                    console.error('更新搜索结果数量失败:', err);
                }
            }
        );

        res.json({
            success: true,
            data: {
                products: products,
                total: products.length,
                keyword: keyword
            }
        });
    });
});

// 获取商品详情
router.get('/:id', verifyToken, (req, res) => {
    const productId = req.params.id;

    db.get('SELECT * FROM products WHERE id = ?', [productId], (err, product) => {
        if (err) {
            return res.status(500).json({ error: '数据库错误' });
        }

        if (!product) {
            return res.status(404).json({ error: '商品不存在' });
        }

        res.json({
            success: true,
            data: product
        });
    });
});

// 添加商品到收藏
router.post('/:id/favorite', verifyToken, (req, res) => {
    const productId = req.params.id;
    const userId = req.user.userId;

    db.run(
        'INSERT OR IGNORE INTO favorites (user_id, product_id) VALUES (?, ?)',
        [userId, productId],
        function(err) {
            if (err) {
                return res.status(500).json({ error: '收藏失败' });
            }

            if (this.changes === 0) {
                return res.status(400).json({ error: '商品已在收藏夹中' });
            }

            res.json({
                success: true,
                message: '收藏成功'
            });
        }
    );
});

// 取消收藏
router.delete('/:id/favorite', verifyToken, (req, res) => {
    const productId = req.params.id;
    const userId = req.user.userId;

    db.run(
        'DELETE FROM favorites WHERE user_id = ? AND product_id = ?',
        [userId, productId],
        function(err) {
            if (err) {
                return res.status(500).json({ error: '取消收藏失败' });
            }

            res.json({
                success: true,
                message: '取消收藏成功'
            });
        }
    );
});

// 获取收藏列表
router.get('/favorites/list', verifyToken, (req, res) => {
    const userId = req.user.userId;

    const sql = `
        SELECT p.*, f.created_at as favorited_at 
        FROM products p 
        INNER JOIN favorites f ON p.id = f.product_id 
        WHERE f.user_id = ? 
        ORDER BY f.created_at DESC
    `;

    db.all(sql, [userId], (err, favorites) => {
        if (err) {
            return res.status(500).json({ error: '获取收藏列表失败' });
        }

        res.json({
            success: true,
            data: favorites
        });
    });
});

// 获取搜索历史
router.get('/search/history', verifyToken, (req, res) => {
    const userId = req.user.userId;
    const limit = req.query.limit || 20;

    const sql = `
        SELECT DISTINCT keyword, results_count, created_at 
        FROM search_history 
        WHERE user_id = ? 
        ORDER BY created_at DESC 
        LIMIT ?
    `;

    db.all(sql, [userId, limit], (err, history) => {
        if (err) {
            return res.status(500).json({ error: '获取搜索历史失败' });
        }

        res.json({
            success: true,
            data: history
        });
    });
});

// 获取热门搜索
router.get('/search/popular', (req, res) => {
    const sql = `
        SELECT keyword, COUNT(*) as count 
        FROM search_history 
        WHERE created_at >= datetime('now', '-7 days')
        GROUP BY keyword 
        ORDER BY count DESC 
        LIMIT 10
    `;

    db.all(sql, [], (err, popular) => {
        if (err) {
            return res.status(500).json({ error: '获取热门搜索失败' });
        }

        res.json({
            success: true,
            data: popular
        });
    });
});

// 添加商品（管理员功能）
router.post('/add', verifyToken, (req, res) => {
    const { name, price, originalPrice, platform, url, imageUrl, description, category } = req.body;

    if (!name || !price || !platform) {
        return res.status(400).json({ error: '商品名称、价格和平台不能为空' });
    }

    const sql = `
        INSERT INTO products (name, price, original_price, platform, url, image_url, description, category)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;

    db.run(sql, [name, price, originalPrice, platform, url, imageUrl, description, category], function(err) {
        if (err) {
            return res.status(500).json({ error: '添加商品失败' });
        }

        res.json({
            success: true,
            message: '商品添加成功',
            data: {
                id: this.lastID
            }
        });
    });
});

// 获取商品列表（分页）
router.get('/list', (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const category = req.query.category;

    let sql = 'SELECT * FROM products';
    const params = [];

    if (category) {
        sql += ' WHERE category = ?';
        params.push(category);
    }

    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    db.all(sql, params, (err, products) => {
        if (err) {
            return res.status(500).json({ error: '获取商品列表失败' });
        }

        // 获取总数
        let countSql = 'SELECT COUNT(*) as total FROM products';
        const countParams = [];

        if (category) {
            countSql += ' WHERE category = ?';
            countParams.push(category);
        }

        db.get(countSql, countParams, (err, countResult) => {
            if (err) {
                return res.status(500).json({ error: '获取商品总数失败' });
            }

            res.json({
                success: true,
                data: {
                    products: products,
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

module.exports = router;
