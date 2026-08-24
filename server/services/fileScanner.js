const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('../config');

/**
 * 文件扫描服务
 * 支持快速路径去重（即时）和 MD5 去重（异步）
 */

/**
 * 递归扫描目录，收集支持的书籍文件
 * @param {string} dir - 扫描目录
 * @param {string[]} extensions - 支持的扩展名列表
 * @returns {Array<{filePath: string, fileName: string, ext: string, size: number, mtime: string}>}
 */
function scanDirectory(dir, extensions = config.SUPPORTED_EXTENSIONS) {
  const results = [];

  if (!fs.existsSync(dir)) {
    return results;
  }

  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      // 跳过隐藏目录
      if (entry.name.startsWith('.')) continue;
      // 递归扫描子目录
      results.push(...scanDirectory(fullPath, extensions));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (extensions.includes(ext)) {
        const stat = fs.statSync(fullPath);
        results.push({
          filePath: fullPath,
          fileName: entry.name,
          ext: ext,
          size: stat.size,
          mtime: stat.mtime.toISOString(),
        });
      }
    }
  }

  return results;
}

/**
 * 计算文件的 MD5 hash
 * @param {string} filePath - 文件路径
 * @returns {string} MD5 哈希值
 */
function getFileHash(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('md5');
    const stream = fs.createReadStream(filePath);
    stream.on('data', data => hash.update(data));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

/**
 * 批量计算文件列表的 hash
 * @param {Array} files - 文件列表
 * @returns {Promise<Array>} 带 hash 的文件列表
 */
async function computeHashes(files) {
  const results = [];
  for (const file of files) {
    try {
      file.hash = await getFileHash(file.filePath);
    } catch (err) {
      file.hash = '';
      console.warn(`计算 hash 失败: ${file.filePath}`, err.message);
    }
    results.push(file);
  }
  return results;
}

/**
 * 快速扫描：用文件路径去重，不需要计算 MD5
 * 用于首次导入，避免大量文件计算 hash 超时
 * @param {string} dir - 扫描目录
 * @param {Set} existingPaths - 已存在的文件路径集合
 * @returns {Array} 新文件列表
 */
function scanForNewFilesByPath(dir, existingPaths = new Set()) {
  const files = scanDirectory(dir);
  return files.filter(f => !existingPaths.has(f.filePath));
}

/**
 * 完整扫描：计算 MD5 用于精确去重
 * @param {string} dir - 扫描目录
 * @param {Set} existingHashes - 已存在的 hash 集合
 * @returns {Promise<Array>} 新文件列表
 */
async function scanForNewFiles(dir, existingHashes = new Set()) {
  const files = scanDirectory(dir);
  const withHashes = await computeHashes(files);
  return withHashes.filter(f => f.hash && !existingHashes.has(f.hash));
}

module.exports = { scanDirectory, getFileHash, computeHashes, scanForNewFiles, scanForNewFilesByPath };
