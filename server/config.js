const path = require('path');

// 判断是否在 Docker 容器中运行
// 说明：不使用 fs.existsSync('/data')，因为 Windows 下会解析为当前盘符的 \data，可能误判
// 优先看显式环境变量 DOCKER_ENV=1；否则看容器标记文件 /.dockerenv
const fs = require('fs');
const isDocker = process.env.DOCKER_ENV === '1' || fs.existsSync('/.dockerenv');
const projectRoot = path.resolve(__dirname, '..');

// 缓存目录（MOBI/AZW3 转换后的 EPUB 等缓存文件）
const CACHE_DIR = process.env.CACHE_DIR || (isDocker ? '/data/cache' : path.join(projectRoot, 'data', 'cache'));

// 确保缓存目录在启动时创建
if (!fs.existsSync(CACHE_DIR)) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}

module.exports = {
  // 书籍存储目录
  BOOKS_DIR: process.env.BOOKS_DIR || (isDocker ? '/data/books' : path.join(projectRoot, 'data', 'books')),
  // 数据库路径（仅使用 BOOKS_DIR 相关的默认值，不读取外部 DB_PATH 环境变量以免冲突）
  DB_PATH: (process.env.BOOKSHOP_DB_PATH) || (isDocker ? '/data/db/bookshop.db' : path.join(projectRoot, 'data', 'db', 'bookshop.db')),
  // 豆瓣 API 地址（douban-api-rs 容器内部监听 80 端口）
  DOUBAN_API_URL: process.env.DOUBAN_API_URL || (isDocker ? 'http://douban-api:80' : ''),
  // 服务端口
  PORT: parseInt(process.env.BOOKSHOP_PORT || process.env.PORT, 10) || 3001,
  // 上传目录（字体等）
  UPLOAD_DIR: process.env.UPLOAD_DIR || (isDocker ? '/data/uploads' : path.join(projectRoot, 'data', 'uploads')),
  // 缓存目录（转换后的 EPUB 等临时文件）
  CACHE_DIR,
  // 支持扫描的文件扩展名
  SUPPORTED_EXTENSIONS: ['.epub', '.pdf', '.txt', '.mobi', '.azw3', '.cbz', '.cbr'],
};
