const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const config = require('./config');

// 确保数据库目录存在
const dbDir = path.dirname(config.DB_PATH);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(config.DB_PATH);

// 开启 WAL 模式提升并发性能
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// 创建表
db.exec(`
  -- 书籍表
  CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL DEFAULT '',
    author TEXT NOT NULL DEFAULT '',
    isbn TEXT DEFAULT '',
    cover_path TEXT DEFAULT '',
    cover_url TEXT DEFAULT '',
    description TEXT DEFAULT '',
    rating REAL DEFAULT 0,
    file_path TEXT NOT NULL,
    file_hash TEXT DEFAULT '',
    category_id INTEGER,
    folder_id INTEGER,
    progress REAL DEFAULT 0,
    last_read TEXT DEFAULT '',
    last_cfi TEXT DEFAULT '',
    reader_settings TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now', 'localtime')),
    updated_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  -- 分类表
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0,
    is_default INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  -- 文件夹表
  CREATE TABLE IF NOT EXISTS folders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category_id INTEGER,
    created_at TEXT DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
  );

  -- 书签表
  CREATE TABLE IF NOT EXISTS bookmarks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL,
    chapter_href TEXT DEFAULT '',
    chapter_title TEXT DEFAULT '',
    cfirange TEXT DEFAULT '',
    element_cfi TEXT DEFAULT '',
    progress REAL DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
  );

  -- 笔记表
  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL,
    chapter_title TEXT DEFAULT '',
    text TEXT DEFAULT '',
    note_text TEXT DEFAULT '',
    color TEXT DEFAULT '#FFEB3B',
    cfi_range TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
  );

  -- 收藏夹表
  CREATE TABLE IF NOT EXISTS favorites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL,
    created_at TEXT DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE,
    UNIQUE(book_id)
  );

  -- 阅读设置表
  CREATE TABLE IF NOT EXISTS reading_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER DEFAULT 1,
    setting_key TEXT NOT NULL,
    setting_value TEXT DEFAULT '',
    UNIQUE(user_id, setting_key)
  );

  -- 创建索引
  CREATE INDEX IF NOT EXISTS idx_books_category ON books(category_id);
  CREATE INDEX IF NOT EXISTS idx_books_folder ON books(folder_id);
  CREATE INDEX IF NOT EXISTS idx_books_hash ON books(file_hash);
  CREATE INDEX IF NOT EXISTS idx_books_last_read ON books(last_read DESC);
  CREATE INDEX IF NOT EXISTS idx_books_progress ON books(progress);
  CREATE INDEX IF NOT EXISTS idx_bookmarks_book ON bookmarks(book_id);
  CREATE INDEX IF NOT EXISTS idx_notes_book ON notes(book_id);
  CREATE INDEX IF NOT EXISTS idx_notes_created ON notes(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_favorites_book ON favorites(book_id);
`);

// 兼容迁移：为已有 notes 表添加 cfi_range 列
try {
  db.prepare("ALTER TABLE notes ADD COLUMN cfi_range TEXT DEFAULT ''").run();
} catch (e) {
  // 列已存在则忽略
}

// 兼容迁移：为已有 books 表补齐 last_cfi 和 reader_settings 列
// 老库升级后避免读写 /api/books/:id/progress、/api/books/:id/settings 时报 no such column
try {
  db.prepare("ALTER TABLE books ADD COLUMN last_cfi TEXT DEFAULT ''").run();
} catch (e) {
  // 列已存在则忽略
}
try {
  db.prepare("ALTER TABLE books ADD COLUMN reader_settings TEXT DEFAULT ''").run();
} catch (e) {
  // 列已存在则忽略
}
// 兼容迁移：添加出版社和出版日期字段
try {
  db.prepare("ALTER TABLE books ADD COLUMN publisher TEXT DEFAULT ''").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE books ADD COLUMN pub_date TEXT DEFAULT ''").run();
} catch (e) {}
// 兼容迁移：添加总阅读时间字段
try {
  db.prepare("ALTER TABLE books ADD COLUMN total_read_time INTEGER DEFAULT 0").run();
} catch (e) {}

// 插入默认分类（如果不存在）
const defaultCat = db.prepare("SELECT id FROM categories WHERE is_default = 1").get();
if (!defaultCat) {
  db.prepare("INSERT INTO categories (name, sort_order, is_default) VALUES ('未分类', 0, 1)").run();
}

// 初始化全文搜索
const { initFTS } = require('./services/fulltext');
initFTS();

module.exports = db;
