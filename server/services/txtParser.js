const fs = require('fs');
const path = require('path');
const iconv = require('iconv-lite');

/**
 * TXT 文件解析服务
 * 支持编码检测（UTF-8 / GBK / BIG5）和按章节标题分章
 */

// 缓存已解析的文件，避免重复读取与解码
const cache = new Map();
const CACHE_TTL = 10 * 60 * 1000; // 10 分钟

// 章节标题正则模式（按优先级排序）
const CHAPTER_REGEXES = [
  // 中文：第一章、第123章、第一回、第一节、第1章、第01章、第一卷
  /^第[一二三四五六七八九十百千零〇0-9]+[章回节卷部折篇]/,
  // 楔子、序章、序言、前言、引子、尾声、后记、跋、番外
  /^(楔子|序章|序言|前言|引子|尾声|后记|跋|番外篇?)/,
  // 英文：Chapter 1、CHAPTER I、Prologue、Epilogue
  /^(chapter\s+(\d+|[ivxlcdm]+)|prologue|epilogue|preface|foreword|introduction)/i,
];

/**
 * 判断一行文本是否为章节标题
 * @param {string} line - 单行文本
 * @returns {boolean}
 */
function isChapterTitle(line) {
  if (!line) return false;
  const trimmed = line.trim();
  // 空行或过长的行不视为标题
  if (trimmed.length === 0 || trimmed.length > 50) return false;
  // 正文行通常以句末标点结尾，章节标题不会
  if (/[。！？!?…；;]$/.test(trimmed)) return false;
  return CHAPTER_REGEXES.some(re => re.test(trimmed));
}

/**
 * 读取 TXT 文件并自动检测编码
 * 检测顺序：BOM -> UTF-8 -> GBK -> BIG5
 * @param {string} filePath - 文件路径
 * @returns {string} 解码后的文本
 */
function readTxtFile(filePath) {
  const buffer = fs.readFileSync(filePath);

  // 检测 BOM（字节顺序标记）
  if (buffer.length >= 3 && buffer[0] === 0xEF && buffer[1] === 0xBB && buffer[2] === 0xBF) {
    // UTF-8 BOM
    return buffer.slice(3).toString('utf-8');
  }
  if (buffer.length >= 2 && buffer[0] === 0xFF && buffer[1] === 0xFE) {
    // UTF-16 LE BOM
    return iconv.decode(buffer.slice(2), 'utf-16le');
  }
  if (buffer.length >= 2 && buffer[0] === 0xFE && buffer[1] === 0xFF) {
    // UTF-16 BE BOM
    return iconv.decode(buffer.slice(2), 'utf-16be');
  }

  // 尝试 UTF-8：Node 原生解码会在无效字节处插入 \uFFFD 替换字符
  const utf8Content = buffer.toString('utf-8');
  if (!utf8Content.includes('\uFFFD')) {
    return utf8Content;
  }

  // 尝试 GBK（简体中文常用编码）
  const gbkContent = iconv.decode(buffer, 'gbk');
  if (!gbkContent.includes('\uFFFD')) {
    return gbkContent;
  }

  // 尝试 BIG5（繁体中文常用编码）
  const big5Content = iconv.decode(buffer, 'big5');
  if (!big5Content.includes('\uFFFD')) {
    return big5Content;
  }

  // 最终回退到 UTF-8
  return utf8Content;
}

/**
 * 加载文件并解析章节（带缓存，基于 TTL 与文件修改时间）
 * @param {string} filePath - 文件路径
 * @returns {{content: string, chapters: Array, mtimeMs: number}}
 */
function loadFile(filePath) {
  const key = filePath;
  const now = Date.now();
  const cached = cache.get(key);

  // 检查缓存是否有效
  if (cached && now - cached.time < CACHE_TTL) {
    try {
      const stat = fs.statSync(filePath);
      if (stat.mtimeMs === cached.mtimeMs) {
        return cached;
      }
    } catch (e) {
      // 文件可能已被删除或不可访问，继续重新解析
    }
  }

  // 读取文件并统一换行符
  let content = readTxtFile(filePath);
  content = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // 解析章节
  const chapters = splitIntoChapters(content);

  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch (e) {
    stat = { mtimeMs: 0 };
  }

  const result = { content, chapters, mtimeMs: stat.mtimeMs, time: now };
  cache.set(key, result);
  return result;
}

/**
 * 按章节标题正则匹配分割文本
 * 无匹配时按固定行数（2000 行）分割
 * @param {string} content - 文件文本内容
 * @returns {Array<{title: string, startOffset: number, endOffset: number}>}
 */
function splitIntoChapters(content) {
  const chapters = [];
  const lines = content.split('\n');

  // 记录每行起始的字符偏移量
  const lineOffsets = [];
  let offset = 0;
  for (const line of lines) {
    lineOffsets.push(offset);
    offset += line.length + 1; // +1 为换行符
  }

  // 收集所有匹配的章节标题行
  const matches = [];
  for (let i = 0; i < lines.length; i++) {
    if (isChapterTitle(lines[i])) {
      matches.push({ lineIndex: i, title: lines[i].trim(), offset: lineOffsets[i] });
    }
  }

  if (matches.length === 0) {
    // 未匹配到章节标题，按固定行数分割
    const LINES_PER_CHUNK = 2000;
    for (let start = 0; start < lines.length; start += LINES_PER_CHUNK) {
      const end = Math.min(start + LINES_PER_CHUNK, lines.length);
      const startOffset = lineOffsets[start];
      const endOffset = end < lines.length ? lineOffsets[end] : content.length;
      chapters.push({
        title: `第 ${Math.floor(start / LINES_PER_CHUNK) + 1} 段`,
        startOffset,
        endOffset,
      });
    }
    return chapters;
  }

  // 如果第一个章节标题前有内容，将其作为"序言"
  if (matches[0].offset > 0) {
    chapters.push({
      title: '序言',
      startOffset: 0,
      endOffset: matches[0].offset,
    });
  }

  // 根据匹配的标题构建章节
  for (let i = 0; i < matches.length; i++) {
    const startOffset = matches[i].offset;
    const endOffset = i + 1 < matches.length ? matches[i + 1].offset : content.length;
    chapters.push({
      title: matches[i].title,
      startOffset,
      endOffset,
    });
  }

  return chapters;
}

/**
 * 解析章节（读取文件并返回章节列表，含偏移量）
 * @param {string} filePath - 文件路径
 * @returns {Array<{title: string, startOffset: number, endOffset: number}>}
 */
function parseChapters(filePath) {
  return loadFile(filePath).chapters;
}

/**
 * 获取章节列表（目录）
 * @param {string} filePath - 文件路径
 * @returns {Array<{href: string, title: string}>}
 */
function getToc(filePath) {
  const { chapters } = loadFile(filePath);
  return chapters.map((ch, index) => ({
    href: String(index),
    title: ch.title,
  }));
}

/**
 * 获取指定索引的章节文本
 * @param {string} filePath - 文件路径
 * @param {number|string} index - 章节索引
 * @returns {string} 章节文本
 */
function getChapter(filePath, index) {
  const { content, chapters } = loadFile(filePath);
  const idx = parseInt(index, 10);
  if (isNaN(idx) || idx < 0 || idx >= chapters.length) {
    throw new Error(`章节索引超出范围: ${index}，共 ${chapters.length} 章`);
  }
  const chapter = chapters[idx];
  return content.slice(chapter.startOffset, chapter.endOffset).trim();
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

module.exports = { parseChapters, getToc, getChapter, clearCache };
