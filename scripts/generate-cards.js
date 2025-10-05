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

// 生成卡密
function generateCardCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 8; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

// 生成卡密
function generateCards(type, count, amount) {
    console.log(`🎫 开始生成 ${count} 张 ${type} 卡密，面额: ¥${amount}`);
    
    const cards = [];
    for (let i = 0; i < count; i++) {
        const code = generateCardCode();
        cards.push({ code, type, amount });
    }

    // 批量插入数据库
    const stmt = db.prepare('INSERT INTO card_codes (code, type, amount) VALUES (?, ?, ?)');
    
    cards.forEach((card, index) => {
        stmt.run([card.code, card.type, card.amount], function(err) {
            if (err) {
                console.error(`❌ 卡密 ${card.code} 插入失败:`, err);
            } else {
                console.log(`✅ 卡密 ${card.code} 生成成功`);
            }
        });
    });
    
    stmt.finalize();
    
    // 生成卡密文件
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `cards_${type}_${timestamp}.txt`;
    const filepath = path.join(__dirname, '..', 'generated_cards', filename);
    
    // 确保目录存在
    const dir = path.dirname(filepath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    
    const content = cards.map(card => `${card.code} - ${card.type} - ¥${card.amount}`).join('\n');
    fs.writeFileSync(filepath, content);
    
    console.log(`📄 卡密已保存到: ${filepath}`);
    console.log(`🎉 成功生成 ${count} 张 ${type} 卡密`);
    
    return cards;
}

// 主函数
function main() {
    const args = process.argv.slice(2);
    
    if (args.length < 3) {
        console.log('使用方法: node generate-cards.js <type> <count> <amount>');
        console.log('示例: node generate-cards.js month 100 29');
        console.log('类型: month, year, lifetime');
        process.exit(1);
    }
    
    const type = args[0];
    const count = parseInt(args[1]);
    const amount = parseFloat(args[2]);
    
    if (!['month', 'year', 'lifetime'].includes(type)) {
        console.error('❌ 无效的卡密类型，支持的类型: month, year, lifetime');
        process.exit(1);
    }
    
    if (isNaN(count) || count <= 0) {
        console.error('❌ 无效的数量');
        process.exit(1);
    }
    
    if (isNaN(amount) || amount <= 0) {
        console.error('❌ 无效的金额');
        process.exit(1);
    }
    
    console.log('🎫 AI购物助手 - 卡密生成工具');
    console.log('================================');
    
    generateCards(type, count, amount);
    
    // 关闭数据库连接
    setTimeout(() => {
        db.close((err) => {
            if (err) {
                console.error('❌ 数据库关闭失败:', err);
            } else {
                console.log('✅ 数据库连接已关闭');
            }
            process.exit(0);
        });
    }, 1000);
}

// 如果直接运行此脚本
if (require.main === module) {
    main();
}

module.exports = { generateCards, generateCardCode };
