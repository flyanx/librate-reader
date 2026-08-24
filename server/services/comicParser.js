const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const os = require('os');
const JSZip = require('jszip');

/**
 * 漫画解析服务
 * 支持 CBZ（ZIP 压缩）和 CBR（RAR 压缩）格式
 */

// 支持的图片格式
const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'];

// 缓存页面列表和解压后的 zip 对象（避免大文件重复解压）
const cache = new Map();
const zipCache = new Map();
const CACHE_TTL = 30 * 60 * 1000; // 30 分钟
const ZIP_CACHE_TTL = 60 * 60 * 1000; // 60 分钟

/**
 * 判断文件是否为支持的图片格式
 * @param {string} filename - 文件名
 * @returns {boolean}
 */
function isImage(filename) {
  return IMAGE_EXTS.includes(path.extname(filename).toLowerCase());
}

/**
 * 根据扩展名获取图片 MIME 类型
 * @param {string} filename - 文件名
 * @returns {string}
 */
function getMimeType(filename) {
  const ext = path.extname(filename).toLowerCase();
  const map = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.bmp': 'image/bmp',
  };
  return map[ext] || 'application/octet-stream';
}

/**
 * 检查系统是否安装了 unrar
 * Windows 使用 where，类 Unix 系统使用 which
 * @returns {boolean}
 */
function isUnrarAvailable() {
  try {
    const cmd = os.platform() === 'win32' ? 'where unrar' : 'which unrar';
    execSync(cmd, { stdio: 'pipe' });
    return true;
  } catch (e) {
    return false;
  }
}

/**
 * 获取漫画图片列表
 * @param {string} filePath - 文件路径（.cbz / .cbr）
 * @returns {Promise<Array<{index: number, name: string, href: string}>>}
 */
async function getPages(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const key = filePath;

  // 检查缓存（基于 TTL 与文件修改时间）
  const cached = cache.get(key);
  if (cached && Date.now() - cached.time < CACHE_TTL) {
    try {
      const stat = fs.statSync(filePath);
      if (stat.mtimeMs === cached.mtimeMs) {
        return cached.pages;
      }
    } catch (e) {
      // 文件可能已被删除，继续重新解析
    }
  }

  let pages;
  if (ext === '.cbz') {
    pages = await getPagesFromCbz(filePath);
  } else if (ext === '.cbr') {
    pages = getPagesFromCbr(filePath);
  } else {
    throw new Error('不支持的漫画格式: ' + ext);
  }

  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch (e) {
    stat = { mtimeMs: 0 };
  }
  cache.set(key, { pages, mtimeMs: stat.mtimeMs, time: Date.now() });
  return pages;
}

/**
 * 从 CBZ（ZIP）中获取图片列表，按文件名排序
 * @param {string} filePath - 文件路径
 * @returns {Promise<Array>}
 */
async function getPagesFromCbz(filePath) {
  const data = fs.readFileSync(filePath);
  const zip = await JSZip.loadAsync(data);
  const imageNames = Object.keys(zip.files)
    .filter(name => !zip.files[name].dir && isImage(name))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return imageNames.map((name, index) => ({
    index,
    name,
    href: name,
  }));
}

/**
 * 从 CBR（RAR）中获取图片列表，按文件名排序
 * 使用 unrar lb -inul 列出文件
 * @param {string} filePath - 文件路径
 * @returns {Array}
 */
function getPagesFromCbr(filePath) {
  if (!isUnrarAvailable()) {
    throw new Error('系统未安装 unrar，无法解析 CBR 格式。请安装 unrar 后重试。');
  }
  let output;
  try {
    output = execSync(`unrar lb -inul "${filePath}"`, {
      encoding: 'utf-8',
      maxBuffer: 10 * 1024 * 1024,
    });
  } catch (e) {
    throw new Error('解析 CBR 文件失败: ' + e.message);
  }
  const files = output.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const imageFiles = files
    .filter(isImage)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return imageFiles.map((name, index) => ({
    index,
    name,
    href: name,
  }));
}

/**
 * 获取指定页的图片（Buffer）
 * - CBZ：从 zip 中读取指定文件
 * - CBR：用 unrar p -inul 提取指定文件到 stdout
 * @param {string} filePath - 文件路径
 * @param {number|string} pageIndex - 页码索引（从 0 开始）
 * @returns {Promise<{buffer: Buffer, mimeType: string}>}
 */
async function getPage(filePath, pageIndex) {
  const pages = await getPages(filePath);
  const idx = parseInt(pageIndex, 10);
  if (isNaN(idx) || idx < 0 || idx >= pages.length) {
    throw new Error(`页码超出范围: ${pageIndex}，总页数: ${pages.length}`);
  }
  const page = pages[idx];
  const ext = path.extname(filePath).toLowerCase();

  if (ext === '.cbz') {
    // 尝试从 zip 缓存中获取（避免大文件重复解压）
    const cachedZip = getCachedZip(filePath);
    let zip;
    if (cachedZip) {
      zip = cachedZip.zip;
    } else {
      const data = fs.readFileSync(filePath);
      zip = await JSZip.loadAsync(data);
      setCachedZip(filePath, zip);
    }
    const fileData = await zip.file(page.name)?.async('nodebuffer');
    if (!fileData) throw new Error(`无法读取图片: ${page.name}`);
    return { buffer: fileData, mimeType: getMimeType(page.name) };
  } else if (ext === '.cbr') {
    if (!isUnrarAvailable()) {
      throw new Error('系统未安装 unrar，无法解析 CBR 格式。');
    }
    // CBR 无法高效缓存，每次通过 unrar 提取（但只提取单文件）
    const buffer = execSync(`unrar p -inul "${filePath}" "${page.name}"`, {
      maxBuffer: 50 * 1024 * 1024,
    });
    return { buffer, mimeType: getMimeType(page.name) };
  }
  throw new Error('不支持的漫画格式: ' + ext);
}

/**
 * 获取缓存的 zip 对象
 */
function getCachedZip(filePath) {
  const cached = zipCache.get(filePath);
  if (cached && Date.now() - cached.time < ZIP_CACHE_TTL) {
    try {
      const stat = fs.statSync(filePath);
      if (stat.mtimeMs === cached.mtimeMs) {
        return cached;
      }
    } catch (e) {
      // 文件可能已被删除
    }
  }
  zipCache.delete(filePath);
  return null;
}

/**
 * 缓存 zip 对象
 */
function setCachedZip(filePath, zip) {
  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch (e) {
    stat = { mtimeMs: 0 };
  }
  zipCache.set(filePath, { zip, mtimeMs: stat.mtimeMs, time: Date.now() });
}

/**
 * 获取漫画目录
 * 漫画通常没有目录，按每 20 页生成一个"第X话"分段
 * @param {string} filePath - 文件路径
 * @returns {Promise<Array<{href, title, startPage, endPage}>>}
 */
async function getToc(filePath) {
  const pages = await getPages(filePath);
  const toc = [];
  const PAGES_PER_CHAPTER = 20;
  for (let i = 0; i < pages.length; i += PAGES_PER_CHAPTER) {
    const end = Math.min(i + PAGES_PER_CHAPTER, pages.length);
    toc.push({
      href: `page://${i}`,
      title: `第 ${Math.floor(i / PAGES_PER_CHAPTER) + 1} 话 (${i + 1}-${end} 页)`,
      startPage: i,
      endPage: end - 1,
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

module.exports = { getPages, getPage, getToc, isUnrarAvailable, clearCache };
