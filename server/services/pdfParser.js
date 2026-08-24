const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');

/**
 * PDF 文件解析服务
 * 使用 pdf-parse 提取元数据、页数与目录
 */

// 缓存已解析的 PDF，避免重复解析
const cache = new Map();
const CACHE_TTL = 10 * 60 * 1000; // 10 分钟

/**
 * 加载并解析 PDF（带缓存，基于 TTL 与文件修改时间）
 * @param {string} filePath - 文件路径
 * @returns {Promise<object>} pdf-parse 解析结果
 */
async function loadPdf(filePath) {
  const key = filePath;
  const now = Date.now();
  const cached = cache.get(key);

  // 检查缓存是否有效
  if (cached && now - cached.time < CACHE_TTL) {
    try {
      const stat = fs.statSync(filePath);
      if (stat.mtimeMs === cached.mtimeMs) {
        return cached.data;
      }
    } catch (e) {
      // 文件可能已被删除，继续重新解析
    }
  }

  // 读取文件并解析
  const dataBuffer = fs.readFileSync(filePath);
  const data = await pdfParse(dataBuffer);

  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch (e) {
    stat = { mtimeMs: 0 };
  }

  cache.set(key, { data, mtimeMs: stat.mtimeMs, time: now });
  return data;
}

/**
 * 获取 PDF 元数据（标题、作者等）
 * @param {string} filePath - 文件路径
 * @returns {Promise<{title, author, subject, keywords, creator, producer, creationDate, pageCount}>}
 */
async function getMetadata(filePath) {
  const data = await loadPdf(filePath);
  const info = data.info || {};
  return {
    title: info.Title || '',
    author: info.Author || '',
    subject: info.Subject || '',
    keywords: info.Keywords || '',
    creator: info.Creator || '',
    producer: info.Producer || '',
    creationDate: info.CreationDate || '',
    pageCount: data.numpages || 0,
  };
}

/**
 * 获取 PDF 总页数
 * @param {string} filePath - 文件路径
 * @returns {Promise<number>}
 */
async function getPageCount(filePath) {
  const data = await loadPdf(filePath);
  return data.numpages || 0;
}

/**
 * 获取 PDF 目录
 * pdf-parse 不支持 outline（书签）提取，按页码分段（每 10 页一段）
 * @param {string} filePath - 文件路径
 * @returns {Promise<Array<{href, title, startPage, endPage}>>}
 */
async function getToc(filePath) {
  const data = await loadPdf(filePath);
  const pageCount = data.numpages || 0;
  const toc = [];
  const PAGES_PER_SEGMENT = 10;
  for (let i = 0; i < pageCount; i += PAGES_PER_SEGMENT) {
    const end = Math.min(i + PAGES_PER_SEGMENT, pageCount);
    toc.push({
      href: `page://${i + 1}`,
      title: `第 ${i + 1}-${end} 页`,
      startPage: i + 1,
      endPage: end,
    });
  }
  return toc;
}

/**
 * 清除缓存
 * @param {string} [filePath] - 指定文件路径则只清除该文件缓存，否则清除全部
 */
function clearCache(filePath) {
  if (filePath) {
    cache.delete(filePath);
  } else {
    cache.clear();
  }
}

module.exports = { getMetadata, getPageCount, getToc, clearCache };
