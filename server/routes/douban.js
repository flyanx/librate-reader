const express = require('express');
const router = express.Router();
const axios = require('axios');
const config = require('../config');
const db = require('../db');
const fs = require('fs');
const path = require('path');

/**
 * 从豆瓣 v2 API 响应中提取标准化的书籍信息
 */
function normalizeBook(item) {
  if (!item) return null;
  // 作者：v2 返回数组
  const author = Array.isArray(item.author) ? item.author.join(', ') : (item.author || '');
  // 封面：v2 用 images 对象，兼容直接 cover/image 字段
  const coverUrl = item.images?.large || item.images?.medium || item.cover || item.image || item.cover_url || '';
  // 评分：v2 rating 是对象
  const rating = typeof item.rating === 'object' ? parseFloat(item.rating?.average || 0) : parseFloat(item.rating || 0);
  return {
    title: item.title || item.name || '',
    author,
    cover: coverUrl,
    coverUrl,
    summary: item.summary || item.description || '',
    description: item.summary || item.description || '',
    rating,
    isbn: item.isbn || item.isbn13 || '',
    publisher: item.publisher || '',
    pubdate: item.pubdate || '',
    id: item.id || '',
  };
}

/**
 * POST /api/douban/search - 搜索豆瓣书籍
 * 代理到 douban-api-rs 服务（v2 API）
 */
router.post('/search', async (req, res) => {
  try {
    const { q, page = 1, count = 10 } = req.body;
    if (!q) return res.json({ code: -1, data: null, message: '请输入搜索关键词' });

    if (!config.DOUBAN_API_URL) {
      return res.json({ code: -1, data: null, message: '豆瓣 API 未配置。请在设置中配置豆瓣 API 地址' });
    }

    // douban-api-rs v2 书籍搜索端点：/v2/book/search
    // 参数：q（关键词）、count（每页数量，默认2最大20）、start（偏移量）
    const start = (page - 1) * count;
    const response = await axios.get(`${config.DOUBAN_API_URL}/v2/book/search`, {
      params: { q, count, start },
      timeout: 15000,
    });

    // v2 返回结构：{ books: [...], total, count, start }
    const books = (response.data?.books || []).map(normalizeBook).filter(Boolean);
    res.json({ code: 0, data: { results: books, total: response.data?.total || books.length }, message: 'ok' });
  } catch (err) {
    console.error('[Douban] 搜索失败:', err.code, err.message, 'URL:', config.DOUBAN_API_URL);
    const msg = err.code === 'ENOTFOUND' || err.code === 'ECONNREFUSED'
      ? `无法连接豆瓣 API 服务 (${config.DOUBAN_API_URL})，请确认服务已启动`
      : `豆瓣搜索失败: ${err.message}`;
    res.json({ code: -1, data: null, message: msg });
  }
});

/**
 * POST /api/douban/match - 自动匹配单本书的元数据
 * 根据书名和作者搜索豆瓣，取第一个结果更新到数据库
 */
router.post('/match', async (req, res) => {
  try {
    const { id } = req.body;
    if (!id) return res.json({ code: -1, data: null, message: '请指定书籍 ID' });

    const book = db.prepare('SELECT * FROM books WHERE id = ?').get(id);
    if (!book) return res.json({ code: -1, data: null, message: '书籍不存在' });

    if (!config.DOUBAN_API_URL) {
      return res.json({ code: -1, data: null, message: '豆瓣 API 未配置' });
    }

    // 用书名+作者搜索
    const query = book.author ? `${book.title} ${book.author}` : book.title;
    const response = await axios.get(`${config.DOUBAN_API_URL}/v2/book/search`, {
      params: { q: query, count: 1 },
      timeout: 15000,
    });

    const rawResult = response.data?.books?.[0];
    if (!rawResult) return res.json({ code: -1, data: null, message: '未找到匹配结果' });

    const result = normalizeBook(rawResult);

    // 更新书籍元数据
    const title = result.title || book.title;
    const author = result.author || book.author;
    const coverUrl = result.coverUrl || '';
    const description = result.description || '';
    const rating = result.rating || 0;
    const isbn = result.isbn || '';

    db.prepare(`
      UPDATE books SET
        title = ?, author = ?, cover_url = ?, description = ?, rating = ?, isbn = ?,
        publisher = ?, pub_date = ?,
        updated_at = datetime('now', 'localtime')
      WHERE id = ?
    `).run(title, author, coverUrl, description, rating, isbn, result.publisher || '', result.pubdate || '', id);

    res.json({
      code: 0,
      data: { title, author, coverUrl, description, rating, isbn },
      message: 'ok',
    });
  } catch (err) {
    console.error('[Douban] 匹配失败:', err.code, err.message, 'URL:', config.DOUBAN_API_URL);
    res.json({ code: -1, data: null, message: `匹配失败: ${err.message}` });
  }
});

/**
 * POST /api/douban/apply - 应用选定的豆瓣结果到指定书籍
 */
router.post('/apply', async (req, res) => {
  try {
    const { id, meta } = req.body;

    const book = db.prepare('SELECT * FROM books WHERE id = ?').get(id);
    if (!book) return res.json({ code: -1, data: null, message: '书籍不存在' });

    // 如果有封面 URL，下载保存到本地
    let coverPath = '';
    if (meta.cover) {
      try {
        const response = await axios.get(meta.cover, { responseType: 'arraybuffer', timeout: 10000 });
        const ext = meta.cover.split('.').pop().split('?')[0] || 'jpg';
        const coversDir = path.join(config.UPLOAD_DIR, 'covers');
        fs.mkdirSync(coversDir, { recursive: true });
        const localPath = path.join(coversDir, `${id}.${ext}`);
        fs.writeFileSync(localPath, response.data);
        coverPath = `/uploads/covers/${id}.${ext}`;
      } catch (e) {
        // 封面下载失败，使用 URL
        coverPath = meta.cover;
      }
    }

    // 更新书籍元数据
    db.prepare(`
      UPDATE books SET
        title = ?, author = ?, cover_url = ?, cover_path = ?, description = ?, rating = ?, isbn = ?,
        publisher = ?, pub_date = ?,
        updated_at = datetime('now', 'localtime')
      WHERE id = ?
    `).run(
      meta.title, meta.author, meta.cover, coverPath,
      meta.summary || '', parseFloat(meta.rating) || 0, meta.isbn || '',
      meta.publisher || '', meta.pubdate || '', id
    );

    res.json({ code: 0, data: { coverPath }, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: `应用失败: ${err.message}` });
  }
});

// 批量刮削状态
let batchScrapeState = { running: false, total: 0, done: 0, success: 0, failed: 0, current: '', stopped: false };

/**
 * GET /api/douban/batch-status - 获取批量刮削进度
 */
router.get('/batch-status', (req, res) => {
  res.json({ code: 0, data: batchScrapeState, message: 'ok' });
});

/**
 * POST /api/douban/batch-stop - 停止批量刮削
 */
router.post('/batch-stop', (req, res) => {
  batchScrapeState.stopped = true;
  res.json({ code: 0, data: null, message: '已发送停止信号' });
});

/**
 * POST /api/douban/batch-scrape - 批量刮削（带限流，防止被封IP）
 * 请求体: { ids?: [number] }  不传ids则刮削所有缺封面的书
 */
router.post('/batch-scrape', async (req, res) => {
  if (batchScrapeState.running) {
    return res.json({ code: -1, data: null, message: '批量刮削正在进行中' });
  }

  // 获取待刮削书籍：优先选没有封面或没有评分的
  let books;
  if (req.body.ids && req.body.ids.length > 0) {
    const placeholders = req.body.ids.map(() => '?').join(',');
    books = db.prepare(`SELECT id, title, author FROM books WHERE id IN (${placeholders})`).all(...req.body.ids);
  } else {
    books = db.prepare(`SELECT id, title, author FROM books WHERE (cover_url = '' OR cover_url IS NULL OR rating = 0 OR rating IS NULL) ORDER BY id`).all();
  }

  if (books.length === 0) {
    return res.json({ code: 0, data: null, message: '没有需要刮削的书籍' });
  }

  batchScrapeState = { running: true, total: books.length, done: 0, success: 0, failed: 0, current: '', stopped: false };

  // 立即响应，后台异步执行
  res.json({ code: 0, data: { total: books.length }, message: '批量刮削已启动' });

  // 异步执行刮削（每本间隔3-5秒随机延迟，防反爬）
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  (async () => {
    for (const book of books) {
      if (batchScrapeState.stopped) break;

      batchScrapeState.current = book.title;

      try {
        // 1. 搜索
        const keyword = [book.title, book.author].filter(Boolean).join(' ');
        const searchUrl = `${config.DOUBAN_API_URL}/v2/book/search?q=${encodeURIComponent(keyword)}`;
        const searchRes = await axios.get(searchUrl, { timeout: 10000 });
        const books_data = searchRes.data?.books || [];

        if (books_data.length === 0) {
          batchScrapeState.failed++;
          batchScrapeState.done++;
          continue;
        }

        // 2. 取第一个结果（最匹配）
        const item = books_data[0];
        const normalized = normalizeBook(item);

        // 3. 下载封面
        let coverPath = '';
        if (normalized.coverUrl) {
          try {
            const response = await axios.get(normalized.coverUrl, { responseType: 'arraybuffer', timeout: 10000 });
            const ext = normalized.coverUrl.split('.').pop().split('?')[0] || 'jpg';
            const coversDir = path.join(config.UPLOAD_DIR, 'covers');
            fs.mkdirSync(coversDir, { recursive: true });
            const localPath = path.join(coversDir, `${book.id}.${ext}`);
            fs.writeFileSync(localPath, response.data);
            coverPath = `/uploads/covers/${book.id}.${ext}`;
          } catch (e) {
            coverPath = normalized.coverUrl;
          }
        }

        // 4. 更新数据库
        db.prepare(`
          UPDATE books SET
            title = ?, author = ?, cover_url = ?, cover_path = ?, description = ?, rating = ?, isbn = ?,
            publisher = ?, pub_date = ?,
            updated_at = datetime('now', 'localtime')
          WHERE id = ?
        `).run(
          normalized.title || book.title,
          normalized.author || book.author,
          normalized.coverUrl || '',
          coverPath,
          normalized.description || '',
          normalized.rating || 0,
          normalized.isbn || '',
          normalized.publisher || '',
          normalized.pubdate || '',
          book.id
        );

        batchScrapeState.success++;
      } catch (err) {
        // 被限流或网络错误
        batchScrapeState.failed++;
      }

      batchScrapeState.done++;

      // 随机延迟3-5秒，防止被封IP
      if (!batchScrapeState.stopped) {
        await sleep(3000 + Math.random() * 2000);
      }
    }

    batchScrapeState.running = false;
    batchScrapeState.current = '';
  })();
});

module.exports = router;
