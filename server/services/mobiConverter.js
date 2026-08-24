const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const os = require('os');
const config = require('../config');

/**
 * MOBI / AZW3 转换服务
 * 调用系统 calibre 的 ebook-convert 命令将 MOBI/AZW3 转为 EPUB
 */

/**
 * 检查系统是否安装了 calibre（ebook-convert 命令）
 * Windows 使用 where，类 Unix 系统使用 which
 * @returns {boolean}
 */
function isCalibreAvailable() {
  try {
    const cmd = os.platform() === 'win32' ? 'where ebook-convert' : 'which ebook-convert';
    execSync(cmd, { stdio: 'pipe' });
    return true;
  } catch (e) {
    return false;
  }
}

/**
 * 将 MOBI/AZW3 转换为 EPUB
 * 转换后的 EPUB 缓存于 CACHE_DIR/epub/ 目录下，文件名为原文件名（去扩展名）+ .epub
 * 如果缓存已存在且源文件未修改（比较 mtime），直接返回缓存路径
 * @param {string} filePath - 源文件路径（.mobi / .azw3）
 * @returns {string} 转换后的 EPUB 文件路径
 */
function convertToEpub(filePath) {
  // 确保缓存目录存在
  const epubDir = path.join(config.CACHE_DIR, 'epub');
  fs.mkdirSync(epubDir, { recursive: true });

  const baseName = path.basename(filePath, path.extname(filePath));
  const epubPath = path.join(epubDir, baseName + '.epub');

  // 检查缓存：EPUB 已存在且源文件未修改时直接返回
  if (fs.existsSync(epubPath) && fs.existsSync(filePath)) {
    const srcMtime = fs.statSync(filePath).mtimeMs;
    const epubMtime = fs.statSync(epubPath).mtimeMs;
    if (epubMtime >= srcMtime) {
      return epubPath;
    }
  }

  // 检查 calibre 是否可用
  if (!isCalibreAvailable()) {
    throw new Error('系统未安装 calibre，无法转换 MOBI/AZW3 格式。请安装 calibre（https://calibre-ebook.com）后重试。');
  }

  // 调用 ebook-convert 进行转换（同步执行，转换不频繁）
  try {
    execSync(`ebook-convert "${filePath}" "${epubPath}"`, {
      stdio: 'pipe',
      timeout: 5 * 60 * 1000, // 5 分钟超时
    });
  } catch (e) {
    const stderr = e.stderr ? e.stderr.toString().trim() : '';
    throw new Error('MOBI/AZW3 转换 EPUB 失败: ' + (stderr || e.message));
  }

  // 校验转换结果
  if (!fs.existsSync(epubPath)) {
    throw new Error('转换后未生成 EPUB 文件');
  }

  return epubPath;
}

module.exports = { convertToEpub, isCalibreAvailable };
