const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const config = require('../config');

/**
 * 封面缓存服务
 *
 * 职责：把书籍封面统一压缩成 400x600 WebP，落到磁盘持久缓存，
 * 加速首页封面加载，容器重启不丢，浏览器可命中 304。
 *
 * 缓存位置：<CACHE_DIR>/covers/<bookId>.webp
 * 与 EPUB 转换缓存共享 CACHE_DIR，语义上都是"衍生可重建缓存"。
 */

const COVERS_DIR = path.join(config.CACHE_DIR, 'covers');
if (!fs.existsSync(COVERS_DIR)) {
  fs.mkdirSync(COVERS_DIR, { recursive: true });
}

// in-flight 去重：同一本书并发请求只解压/下载一次，其它请求复用同一个 Promise
const inflight = new Map();

/** 返回该书籍封面缓存文件的磁盘路径（未必存在） */
function cachePathFor(bookId) {
  return path.join(COVERS_DIR, `${bookId}.webp`);
}

/** 是否已存在磁盘缓存 */
function has(bookId) {
  try {
    return fs.existsSync(cachePathFor(bookId));
  } catch (e) {
    return false;
  }
}

/**
 * 将原始图片 buffer 压缩为 400x600 WebP 写入缓存
 * @param {number|string} bookId
 * @param {Buffer} sourceBuffer
 * @returns {Promise<string>} 缓存文件路径
 */
async function generate(bookId, sourceBuffer) {
  const dest = cachePathFor(bookId);
  const tmp = dest + '.tmp';
  await sharp(sourceBuffer, { failOn: 'none' })
    .rotate() // 遵循 EXIF 方向
    .resize(400, 600, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 78, effort: 4 })
    .toFile(tmp);
  // 原子重命名，避免并发读到写一半的文件
  fs.renameSync(tmp, dest);
  return dest;
}

/**
 * 获取封面缓存路径；不存在则调用 loader 拿原始 buffer 现场生成
 * @param {number|string} bookId
 * @param {() => Promise<Buffer|null>} loader
 * @returns {Promise<string|null>} 缓存文件路径，或 null（loader 无数据）
 */
async function getOrGenerate(bookId, loader) {
  const dest = cachePathFor(bookId);
  if (fs.existsSync(dest)) return dest;

  const key = String(bookId);
  if (inflight.has(key)) return inflight.get(key);

  const promise = (async () => {
    try {
      const buf = await loader();
      if (!buf || !Buffer.isBuffer(buf) || buf.length === 0) return null;
      return await generate(bookId, buf);
    } catch (err) {
      console.warn(`[coverCache] 生成失败 book=${bookId}: ${err.message}`);
      return null;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, promise);
  return promise;
}

/** 删除某本书的封面缓存（更新 cover_url 或删除书籍时调用） */
function invalidate(bookId) {
  try {
    const p = cachePathFor(bookId);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  } catch (e) {
    // 忽略
  }
}

/**
 * 批量预热封面缓存
 * @param {Array<object>} books 需要处理的书籍（含 id）
 * @param {(book: object) => Promise<Buffer|null>} loaderFor 每本书如何拿原图 buffer
 * @param {object} [opts]
 * @param {number} [opts.concurrency=4] 并发数
 * @param {(done:number,total:number)=>void} [opts.onProgress]
 * @returns {Promise<{total:number, generated:number, skipped:number, failed:number}>}
 */
async function precacheAll(books, loaderFor, opts = {}) {
  const concurrency = Math.max(1, Math.min(8, opts.concurrency || 4));
  const onProgress = opts.onProgress;

  const queue = books.slice();
  let done = 0;
  let generated = 0;
  let skipped = 0;
  let failed = 0;

  async function worker() {
    while (queue.length) {
      const book = queue.shift();
      if (!book) return;
      try {
        if (has(book.id)) {
          skipped++;
        } else {
          const res = await getOrGenerate(book.id, () => loaderFor(book));
          if (res) generated++;
          else failed++;
        }
      } catch (e) {
        failed++;
      }
      done++;
      if (onProgress) {
        try { onProgress(done, books.length); } catch (e) {}
      }
    }
  }

  const workers = Array.from({ length: concurrency }, () => worker());
  await Promise.all(workers);
  return { total: books.length, generated, skipped, failed };
}

module.exports = {
  COVERS_DIR,
  cachePathFor,
  has,
  getOrGenerate,
  invalidate,
  precacheAll,
};
