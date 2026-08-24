// 测试 epub.js 能否打开本地 EPUB 文件
const ePub = require('epubjs');
const path = require('path');

const bookPath = path.join(__dirname, 'data', 'books', '心理哲学', '不原谅也没关系 (皮特·沃克) (Z-Library).epub');
console.log('[Test] 文件存在:', require('fs').existsSync(bookPath));
console.log('[Test] 文件大小:', require('fs').statSync(bookPath).size);

const book = ePub(bookPath);
book.ready.then(() => {
  console.log('[Test] epub.js ready 成功');
  console.log('[Test] spine items:', book.spine.items.length);
  console.log('[Test] navigation:', book.navigation.toc?.length || 0);
  console.log('[Test] locations:', book.locations?.length || 0);
  process.exit(0);
}).catch(err => {
  console.error('[Test] epub.js ready 失败:', err);
  process.exit(1);
});
