import axios from 'axios'
import NProgress from 'nprogress'

// 并发请求计数，归零时才关闭顶部进度条
let pendingCount = 0
function progressStart() { if (pendingCount === 0) NProgress.start(); pendingCount++ }
function progressDone() { pendingCount = Math.max(0, pendingCount - 1); if (pendingCount === 0) NProgress.done() }

// 创建 Axios 实例，baseURL 为空，开发时由 Vite 代理 /api 到后端
const request = axios.create({
  baseURL: '',
  timeout: 30000
})

// 请求拦截器 - 可添加 token 等认证信息
request.interceptors.request.use(
  (config) => {
    progressStart()
    // 如果有 token 则自动带上
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (err) => { progressDone(); return Promise.reject(err) }
)

// 响应拦截器 - 统一错误处理
request.interceptors.response.use(
  (response) => { progressDone(); return response.data },
  (err) => {
    progressDone()
    const msg = err.response?.data?.message || err.message || '请求失败'
    console.error('[API Error]', msg)
    return Promise.reject(err)
  }
)

// ==================== 书籍相关 API ====================

/** 获取书籍列表（外网大 payload 可能较慢，单独放宽超时到 60s） */
export const fetchBooks = (params) => request.get('/api/books', { params, timeout: 60000 })

/** 获取单本书籍详情 */
export const getBookDetail = (id) => request.get(`/api/books/${id}`)

/** 删除书籍 */
export const deleteBook = (id) => request.delete(`/api/books/${id}`)

/** 更新书籍信息 */
export const updateBook = (id, data) => request.put(`/api/books/${id}`, data)

/** 获取书籍封面 */
export const getBookCover = (id) => `/api/books/${id}/cover`

/** 获取书籍文件下载链接 */
export const getBookFile = (id) => `/api/books/${id}/file`

// ==================== 书籍目录与章节 API ====================

/** 获取书籍目录（TOC） */
export const getBookToc = (id) => request.get(`/api/books/${id}/toc`)

/** 获取书籍指定章节内容 */
export const getBookChapter = (id, chapterId) =>
  request.get(`/api/books/${id}/chapters/${chapterId}`)

// ==================== 阅读进度 API ====================

/** 获取书籍阅读进度 */
export const getBookProgress = (id) => request.get(`/api/books/${id}/progress`)

/** 保存阅读进度 */
export const saveBookProgress = (id, data) =>
  request.post(`/api/books/${id}/progress`, data)

// ==================== 书签 API ====================

/** 获取书签列表 */
export const getBookmarks = (id) => request.get(`/api/books/${id}/bookmarks`)

/** 添加书签 */
export const addBookmark = (id, data) =>
  request.post(`/api/books/${id}/bookmarks`, data)

/** 删除书签 */
export const removeBookmark = (id, bookmarkId) =>
  request.delete(`/api/books/${id}/bookmarks/${bookmarkId}`)

// ==================== 笔记 API ====================

/** 获取笔记列表 */
export const getNotes = (id) => request.get(`/api/books/${id}/notes`)

/** 添加笔记 */
export const addNote = (id, data) =>
  request.post(`/api/books/${id}/notes`, data)

/** 删除笔记 */
export const removeNote = (id, noteId) =>
  request.delete(`/api/books/${id}/notes/${noteId}`)

/** 更新笔记 */
export const updateNote = (id, noteId, data) =>
  request.put(`/api/books/${id}/notes/${noteId}`, data)

// ==================== 阅读设置 API ====================

/** 获取阅读设置 */
export const getReaderSettings = (id) =>
  request.get(`/api/books/${id}/settings`)

/** 更新阅读设置 */
export const updateReaderSettings = (id, data) =>
  request.put(`/api/books/${id}/settings`, data)

// ==================== 分类 API ====================

/** 获取分类列表 */
export const fetchCategories = () => request.get('/api/categories')

/** 创建分类 */
export const createCategory = (data) => request.post('/api/categories', data)

/** 更新分类 */
export const updateCategory = (id, data) =>
  request.put(`/api/categories/${id}`, data)

/** 删除分类 */
export const deleteCategory = (id) => request.delete(`/api/categories/${id}`)

// ==================== 文件夹 API ====================

/** 获取文件夹列表 */
export const fetchFolders = () => request.get('/api/folders')

/** 获取文件夹详情 */
export const getFolderDetail = (id) => request.get(`/api/folders/${id}`)

/** 导入文件夹 */
export const importFolder = (data) => request.post('/api/folders/import', data)

/** 删除文件夹 */
export const deleteFolder = (id) => request.delete(`/api/folders/${id}`)

// ==================== 扫描与管理 API ====================

/** 扫描指定目录的书籍 */
export const scanBooks = (scanPath) =>
  request.post('/api/books/scan', { path: scanPath })

/** 批量更新书籍（分类移动、标记已读、批量删除） */
export const batchUpdateBooks = (data) =>
  request.post('/api/books/batch-update', data)

/** 批量删除书籍（使用 batch-update 的 delete action） */
export const batchDeleteBooks = (ids) =>
  request.post('/api/books/batch-update', { ids, action: 'delete' })

/** 重建/预热封面磁盘缓存（force=true 时先清空再全量重建） */
export const precacheCovers = (force = false) =>
  request.post('/api/books/precache-covers', { force })

// ==================== 搜索 API ====================

/** 搜索书籍 */
export const searchBooks = (keyword) =>
  request.get('/api/books/search', { params: { q: keyword } })

// ==================== 系统设置 API ====================

/** 获取全局设置 */
export const getGlobalSettings = () => request.get('/api/settings')

/** 更新全局设置 */
export const updateGlobalSettings = (data) =>
  request.put('/api/settings', data)

// ==================== TTS API ====================

/** 获取 TTS 音频 */
export const getTtsAudio = (id, data) =>
  request.post(`/api/books/${id}/tts`, data, { responseType: 'blob' })

// ==================== 豆瓣 API ====================

/** 搜索豆瓣 */
export const searchDouban = (keyword) => request.post('/api/douban/search', { q: keyword })

/** 应用豆瓣元数据 */
export const applyDoubanMeta = (bookId, meta) => request.post('/api/douban/apply', { id: bookId, meta })

/** 自动匹配单本书的豆瓣元数据 */
export const matchDouban = (bookId) => request.post('/api/douban/match', { id: bookId })
