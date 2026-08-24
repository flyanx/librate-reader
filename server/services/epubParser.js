const JSZip = require('jszip');
const { JSDOM } = require('jsdom');
const path = require('path');

/**
 * EPUB 解析服务
 * 使用 JSZip 解压 EPUB，解析 OPF 获取元数据和目录
 */

// 缓存已打开的 zip 实例，避免重复解压
const cache = new Map();
const CACHE_MAX = 50;
const CACHE_TTL = 10 * 60 * 1000; // 10 分钟

function getCacheKey(filePath) {
  return filePath;
}

async function openZip(filePath) {
  const key = getCacheKey(filePath);
  const now = Date.now();
  const cached = cache.get(key);
  if (cached && now - cached.time < CACHE_TTL) {
    return cached.zip;
  }
  // 清理过期缓存
  if (cache.size >= CACHE_MAX) {
    const oldest = [...cache.entries()].sort((a, b) => a[1].time - b[1].time)[0];
    cache.delete(oldest[0]);
  }
  const zip = await JSZip.loadAsync(require('fs').readFileSync(filePath));
  cache.set(key, { zip, time: now });
  return zip;
}

/**
 * 解析 container.xml 获取 rootfile 路径
 */
async function getRootFilePath(filePath) {
  const zip = await openZip(filePath);
  const containerXml = await zip.file('META-INF/container.xml')?.async('string');
  if (!containerXml) throw new Error('无效的 EPUB：缺少 container.xml');

  const dom = new JSDOM(containerXml, { contentType: 'application/xml' });
  const rootfile = dom.window.document.querySelector('rootfile');
  if (!rootfile) throw new Error('无效的 EPUB：缺少 rootfile');
  return rootfile.getAttribute('full-path');
}

/**
 * 解析 OPF 文件获取 metadata
 */
async function getMetadata(filePath) {
  const zip = await openZip(filePath);
  const rootPath = await getRootFilePath(filePath);
  const rootDir = path.dirname(rootPath);
  const opfContent = await zip.file(rootPath)?.async('string');
  if (!opfContent) throw new Error('无效的 EPUB：无法读取 OPF');

  const dom = new JSDOM(opfContent, { contentType: 'application/xml' });
  const doc = dom.window.document;

  // 解析标题
  const titleEl = doc.querySelector('metadata title');
  const title = titleEl?.textContent || '';

  // 解析作者
  const creators = doc.querySelectorAll('metadata creator');
  const author = Array.from(creators).map(el => el.textContent).join(', ') || '';

  // 解析 ISBN
  let isbn = '';
  const identifiers = doc.querySelectorAll('metadata identifier');
  for (const el of identifiers) {
    if (el.textContent?.startsWith('urn:isbn:') || (el.getAttribute('scheme') || '').includes('isbn')) {
      isbn = el.textContent.replace('urn:isbn:', '');
      break;
    }
  }

  // 解析封面 - 先找 meta cover，再找 manifest 中的 cover item
  let coverPath = '';
  let coverMediaType = '';
  const metaCover = doc.querySelector('meta[name="cover"]');
  if (metaCover) {
    const coverId = metaCover.getAttribute('content');
    const coverItem = doc.querySelector(`manifest item[id="${coverId}"]`);
    if (coverItem) {
      // path.join 在 Windows 下会生成反斜杠，但 ZIP 内部路径用正斜杠
      coverPath = path.join(rootDir, coverItem.getAttribute('href')).replace(/\\/g, '/');
      coverMediaType = coverItem.getAttribute('media-type') || '';
    }
  }
  if (!coverPath) {
    const coverItem = doc.querySelector('manifest item[properties~="cover-image"]');
    if (coverItem) {
      coverPath = path.join(rootDir, coverItem.getAttribute('href')).replace(/\\/g, '/');
      coverMediaType = coverItem.getAttribute('media-type') || '';
    }
  }

  // 解析 spine
  const spineItems = doc.querySelectorAll('spine itemref');
  const spine = Array.from(spineItems).map(el => el.getAttribute('idref'));

  // 构建 manifest idref -> href 映射
  const manifest = {};
  doc.querySelectorAll('manifest item').forEach(item => {
    manifest[item.getAttribute('id')] = path.join(rootDir, item.getAttribute('href'));
  });

  // 解析目录（nav 或 ncx）
  let toc = [];
  const navItem = doc.querySelector('manifest item[properties~="nav"]');
  if (navItem) {
    const navHref = path.join(rootDir, navItem.getAttribute('href'));
    const navContent = await zip.file(navHref)?.async('string');
    if (navContent) {
      const navDom = new JSDOM(navContent, { contentType: 'application/xhtml+xml' });
      toc = parseNavToc(navDom.window.document, rootDir);
    }
  }

  return { title, author, isbn, coverPath, coverMediaType, spine, manifest, toc, rootDir };
}

/**
 * 解析 nav 文档中的目录
 */
function parseNavToc(doc, rootDir) {
  const toc = [];
  const navEl = doc.querySelector('nav[*|type="toc"], nav.epub-toc');
  if (!navEl) return toc;

  navEl.querySelectorAll('a').forEach(a => {
    const href = a.getAttribute('href');
    const text = a.textContent.trim();
    if (href && text) {
      toc.push({
        href: path.join(rootDir, href).replace(/\\/g, '/'),
        title: text,
      });
    }
  });

  // 也尝试从嵌套 ol > li > a 中提取
  if (toc.length === 0) {
    navEl.querySelectorAll('ol li a').forEach(a => {
      const href = a.getAttribute('href');
      const text = a.textContent.trim();
      if (href && text) {
        toc.push({
          href: path.join(rootDir, href).replace(/\\/g, '/'),
          title: text,
        });
      }
    });
  }

  return toc;
}

/**
 * 获取书籍目录
 */
async function getToc(filePath) {
  const meta = await getMetadata(filePath);
  return meta.toc.length > 0 ? meta.toc : meta.spine.map(id => ({
    href: meta.manifest[id] || '',
    title: path.basename(meta.manifest[id] || id, '.xhtml').replace(/[-_]/g, ' '),
  }));
}

/**
 * 获取章节内容
 */
async function getChapter(filePath, href) {
  const zip = await openZip(filePath);
  // href 可能已经包含 rootDir 前缀
  let content = await zip.file(href)?.async('string');
  if (!content) {
    // 尝试直接用文件名匹配
    const fileName = path.basename(href);
    const files = Object.keys(zip.files);
    const match = files.find(f => f.endsWith(fileName));
    if (match) content = await zip.file(match)?.async('string');
  }
  if (!content) throw new Error(`章节不存在: ${href}`);
  return content;
}

/**
 * 获取封面图片
 * @param {string} filePath - EPUB 文件路径
 * @returns {Promise<{data: Buffer, mimeType: string} | null>}
 */
async function getCover(filePath) {
  const zip = await openZip(filePath);
  const meta = await getMetadata(filePath);

  // 优先使用 OPF 中声明的封面
  if (meta.coverPath) {
    // 确保 ZIP 内部路径使用正斜杠
    const zipPath = meta.coverPath.replace(/\\/g, '/');
    const coverData = await zip.file(zipPath)?.async('nodebuffer');
    if (coverData) {
      // 从扩展名推断 mimeType 作为后备
      const ext = path.extname(zipPath).toLowerCase();
      const fallbackMime = ext === '.png' ? 'image/png'
        : ext === '.webp' ? 'image/webp'
        : ext === '.gif' ? 'image/gif'
        : 'image/jpeg';
      return { data: coverData, mimeType: meta.coverMediaType || fallbackMime };
    }
  }

  // 回退：查找 manifest 中的第一个图片资源
  const rootPath = await getRootFilePath(filePath);
  const rootDir = path.dirname(rootPath);
  const opfContent = await zip.file(rootPath)?.async('string');
  if (opfContent) {
    const dom = new JSDOM(opfContent, { contentType: 'application/xml' });
    const items = dom.window.document.querySelectorAll('manifest item[media-type^="image"]');
    for (const item of items) {
      const href = path.join(rootDir, item.getAttribute('href')).replace(/\\/g, '/');
      const data = await zip.file(href)?.async('nodebuffer');
      if (data) {
        const mimeType = item.getAttribute('media-type') || 'image/jpeg';
        return { data, mimeType };
      }
    }
  }

  return null;
}

/**
 * 清除缓存
 */
function clearCache(filePath) {
  if (filePath) {
    cache.delete(getCacheKey(filePath));
  } else {
    cache.clear();
  }
}

module.exports = { getMetadata, getToc, getChapter, getCover, clearCache, openZip };
