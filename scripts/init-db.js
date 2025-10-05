const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = process.env.DB_PATH || path.join(__dirname, '../database/db.sqlite');

// 确保数据库目录存在
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
}

const db = new sqlite3.Database(dbPath);

console.log('🗄️  初始化数据库...');
console.log(`📁 数据库路径: ${dbPath}`);

db.serialize(() => {
    // 创建用户表
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        openid TEXT UNIQUE,
        nickname TEXT,
        avatar TEXT,
        invite_code TEXT UNIQUE,
        invited_by TEXT,
        member_type TEXT DEFAULT 'free',
        member_expire DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`, (err) => {
        if (err) {
            console.error('❌ 用户表创建失败:', err);
        } else {
            console.log('✅ 用户表创建成功');
        }
    });

    // 创建邀请记录表
    db.run(`CREATE TABLE IF NOT EXISTS invites (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        inviter_id INTEGER,
        invitee_id INTEGER,
        invite_code TEXT,
        reward_given BOOLEAN DEFAULT FALSE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (inviter_id) REFERENCES users (id),
        FOREIGN KEY (invitee_id) REFERENCES users (id)
    )`, (err) => {
        if (err) {
            console.error('❌ 邀请记录表创建失败:', err);
        } else {
            console.log('✅ 邀请记录表创建成功');
        }
    });

    // 创建商品表
    db.run(`CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        price DECIMAL(10,2),
        original_price DECIMAL(10,2),
        platform TEXT,
        url TEXT,
        image_url TEXT,
        description TEXT,
        category TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`, (err) => {
        if (err) {
            console.error('❌ 商品表创建失败:', err);
        } else {
            console.log('✅ 商品表创建成功');
        }
    });

    // 创建支付记录表
    db.run(`CREATE TABLE IF NOT EXISTS payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        payment_type TEXT,
        amount DECIMAL(10,2),
        status TEXT DEFAULT 'pending',
        transaction_id TEXT,
        screenshot TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id)
    )`, (err) => {
        if (err) {
            console.error('❌ 支付记录表创建失败:', err);
        } else {
            console.log('✅ 支付记录表创建成功');
        }
    });

    // 创建卡密表
    db.run(`CREATE TABLE IF NOT EXISTS card_codes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE,
        type TEXT,
        amount DECIMAL(10,2),
        status TEXT DEFAULT 'unused',
        used_by INTEGER,
        used_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`, (err) => {
        if (err) {
            console.error('❌ 卡密表创建失败:', err);
        } else {
            console.log('✅ 卡密表创建成功');
        }
    });

    // 创建搜索历史表
    db.run(`CREATE TABLE IF NOT EXISTS search_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        keyword TEXT,
        results_count INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id)
    )`, (err) => {
        if (err) {
            console.error('❌ 搜索历史表创建失败:', err);
        } else {
            console.log('✅ 搜索历史表创建成功');
        }
    });

    // 创建商品收藏表
    db.run(`CREATE TABLE IF NOT EXISTS favorites (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        product_id INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id),
        FOREIGN KEY (product_id) REFERENCES products (id),
        UNIQUE(user_id, product_id)
    )`, (err) => {
        if (err) {
            console.error('❌ 商品收藏表创建失败:', err);
        } else {
            console.log('✅ 商品收藏表创建成功');
        }
    });

    // 插入示例数据
    console.log('📝 插入示例数据...');

    // 插入示例商品
    const sampleProducts = [
        {
            name: 'iPhone 15 Pro',
            price: 7999.00,
            original_price: 8999.00,
            platform: 'Apple官网',
            url: 'https://www.apple.com/iphone-15-pro/',
            image_url: '/images/iphone15pro.jpg',
            description: '全新iPhone 15 Pro，搭载A17 Pro芯片',
            category: '手机数码'
        },
        {
            name: 'MacBook Pro 14英寸',
            price: 15999.00,
            original_price: 16999.00,
            platform: 'Apple官网',
            url: 'https://www.apple.com/macbook-pro-14/',
            image_url: '/images/macbookpro14.jpg',
            description: 'MacBook Pro 14英寸，M3 Pro芯片',
            category: '电脑办公'
        },
        {
            name: 'AirPods Pro 2',
            price: 1899.00,
            original_price: 1999.00,
            platform: 'Apple官网',
            url: 'https://www.apple.com/airpods-pro/',
            image_url: '/images/airpodspro2.jpg',
            description: 'AirPods Pro 2，主动降噪',
            category: '手机数码'
        },
        {
            name: '小米13 Ultra',
            price: 5999.00,
            original_price: 6499.00,
            platform: '小米官网',
            url: 'https://www.mi.com/mi13ultra',
            image_url: '/images/mi13ultra.jpg',
            description: '小米13 Ultra，徕卡影像',
            category: '手机数码'
        },
        {
            name: '华为MateBook X Pro',
            price: 8999.00,
            original_price: 9999.00,
            platform: '华为官网',
            url: 'https://consumer.huawei.com/matebook-x-pro/',
            image_url: '/images/matebookxpro.jpg',
            description: '华为MateBook X Pro，轻薄本',
            category: '电脑办公'
        }
    ];

    sampleProducts.forEach((product, index) => {
        db.run(
            'INSERT OR IGNORE INTO products (name, price, original_price, platform, url, image_url, description, category) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [product.name, product.price, product.original_price, product.platform, product.url, product.image_url, product.description, product.category],
            function(err) {
                if (err) {
                    console.error(`❌ 示例商品 ${index + 1} 插入失败:`, err);
                } else {
                    console.log(`✅ 示例商品 ${index + 1} 插入成功`);
                }
            }
        );
    });

    // 插入示例卡密
    const sampleCards = [
        { code: 'DEMO001', type: 'month', amount: 29.00 },
        { code: 'DEMO002', type: 'month', amount: 29.00 },
        { code: 'DEMO003', type: 'year', amount: 199.00 },
        { code: 'DEMO004', type: 'lifetime', amount: 499.00 }
    ];

    sampleCards.forEach((card, index) => {
        db.run(
            'INSERT OR IGNORE INTO card_codes (code, type, amount) VALUES (?, ?, ?)',
            [card.code, card.type, card.amount],
            function(err) {
                if (err) {
                    console.error(`❌ 示例卡密 ${index + 1} 插入失败:`, err);
                } else {
                    console.log(`✅ 示例卡密 ${index + 1} 插入成功`);
                }
            }
        );
    });

    console.log('✅ 数据库初始化完成');
});

db.close((err) => {
    if (err) {
        console.error('❌ 数据库关闭失败:', err);
        process.exit(1);
    } else {
        console.log('✅ 数据库连接已关闭');
        console.log('🎉 数据库初始化完成！');
        process.exit(0);
    }
});
