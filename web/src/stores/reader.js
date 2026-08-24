import { defineStore } from 'pinia'
import {
  getBookDetail,
  getBookToc,
  getBookChapter,
  getBookProgress,
  saveBookProgress as apiSaveProgress,
  getBookmarks,
  addBookmark as apiAddBookmark,
  removeBookmark as apiRemoveBookmark,
  getNotes,
  addNote as apiAddNote,
  removeNote as apiRemoveNote,
  updateReaderSettings as apiUpdateSettings,
  getReaderSettings as apiGetSettings
} from '@/api'

/**
 * 阅读器状态管理
 * 管理当前打开的书籍、目录、章节内容、书签、笔记、阅读进度、阅读设置等
 */
export const useReaderStore = defineStore('reader', {
  state: () => ({
    // 当前阅读的书籍信息
    currentBook: null,
    // 目录列表
    toc: [],
    // 当前章节内容
    chapterContent: '',
    // 当前章节标题
    chapterTitle: '',
    // 当前章节索引
    currentChapterIndex: -1,
    // 书签列表
    bookmarks: [],
    // 笔记列表
    notes: [],
    // 阅读进度（百分比 0-100）
    progress: 0,
    // 阅读进度详情（当前 CFI 或位置信息）
    progressDetail: null,
    // 加载状态
    loading: false,
    // 阅读设置
    settings: {
      // 字号（px）
      fontSize: 18,
      // 行高
      lineHeight: 1.8,
      // 字体族（serif | sans）
      fontFamily: 'serif',
      // 页面主题
      theme: 'default',
      // 翻页动画（slide | flip | fade | none）
      pageAnimation: 'slide',
      // 阅读宽度（百分比 0-100）
      readingWidth: 80,
      // TTS 语速（0.5-2.0）
      ttsSpeed: 1.0
    }
  }),

  getters: {
    /**
     * 书籍是否已加载
     */
    isBookLoaded(state) {
      return state.currentBook !== null
    },

    /**
     * 当前是否在 TTS 播放中
     */
    isPlaying(state) {
      return state.ttsPlaying || false
    },

    /**
     * 格式化的进度文本（如 "45%"）
     */
    progressText(state) {
      return `${Math.round(state.progress)}%`
    }
  },

  actions: {
    /**
     * 加载书籍详情
     * @param {number|string} id - 书籍 ID
     */
    async loadBook(id) {
      this.loading = true
      try {
        // 并行加载书籍详情、进度、书签、笔记、设置
        const [bookRes, progressRes, bookmarksRes, notesRes, settingsRes] =
          await Promise.all([
            getBookDetail(id),
            getBookProgress(id).catch(() => ({ data: { progress: 0, detail: null } })),
            getBookmarks(id).catch(() => ({ data: [] })),
            getNotes(id).catch(() => ({ data: [] })),
            apiGetSettings(id).catch(() => ({ data: null }))
          ])

        this.currentBook = bookRes.data || null
        this.progress = progressRes?.data?.progress || 0
        this.progressDetail = progressRes?.data?.detail || null
        this.bookmarks = bookmarksRes.data || []
        this.notes = notesRes.data || []

        // 如果有自定义设置则合并
        if (settingsRes.data) {
          Object.assign(this.settings, settingsRes.data)
        }

        // 加载目录
        await this.loadToc(id)
      } catch (err) {
        console.error('加载书籍失败:', err)
        throw err
      } finally {
        this.loading = false
      }
    },

    /**
     * 加载书籍目录
     * @param {number|string} id - 书籍 ID
     */
    async loadToc(id) {
      try {
        const res = await getBookToc(id)
        this.toc = res.data || []
      } catch (err) {
        console.error('加载目录失败:', err)
        this.toc = []
      }
    },

    /**
     * 加载指定章节内容
     * @param {number|string} bookId - 书籍 ID
     * @param {number} chapterIndex - 章节索引
     */
    async loadChapter(bookId, chapterIndex) {
      this.loading = true
      try {
        const chapter = this.toc[chapterIndex]
        if (!chapter) throw new Error('章节不存在')

        const res = await getBookChapter(bookId, chapter.id || chapterIndex)
        this.chapterContent = res.data.content || ''
        this.chapterTitle = chapter.title || ''
        this.currentChapterIndex = chapterIndex
      } catch (err) {
        console.error('加载章节失败:', err)
        throw err
      } finally {
        this.loading = false
      }
    },

    /**
     * 保存阅读进度
     * @param {number|string} bookId - 书籍 ID
     * @param {Object} progressData - 进度数据
     */
    async saveProgress(bookId, progressData) {
      try {
        this.progress = progressData.progress ?? this.progress
        this.progressDetail = progressData.detail ?? this.progressDetail

        await apiSaveProgress(bookId, {
          progress: this.progress,
          detail: this.progressDetail
        })
      } catch (err) {
        console.error('保存进度失败:', err)
      }
    },

    /**
     * 添加书签
     * @param {number|string} bookId - 书籍 ID
     * @param {Object} bookmark - 书签数据 { chapterIndex, title, cfi, note }
     */
    async addBookmark(bookId, bookmark) {
      try {
        const res = await apiAddBookmark(bookId, bookmark)
        this.bookmarks.push(res.data)
      } catch (err) {
        console.error('添加书签失败:', err)
        throw err
      }
    },

    /**
     * 删除书签
     * @param {number|string} bookId - 书籍 ID
     * @param {number|string} bookmarkId - 书签 ID
     */
    async removeBookmark(bookId, bookmarkId) {
      try {
        await apiRemoveBookmark(bookId, bookmarkId)
        this.bookmarks = this.bookmarks.filter((b) => b.id !== bookmarkId)
      } catch (err) {
        console.error('删除书签失败:', err)
        throw err
      }
    },

    /**
     * 添加笔记
     * @param {number|string} bookId - 书籍 ID
     * @param {Object} note - 笔记数据 { chapterIndex, title, cfi, text, color }
     */
    async addNote(bookId, note) {
      try {
        const res = await apiAddNote(bookId, note)
        this.notes.push(res.data)
      } catch (err) {
        console.error('添加笔记失败:', err)
        throw err
      }
    },

    /**
     * 删除笔记
     * @param {number|string} bookId - 书籍 ID
     * @param {number|string} noteId - 笔记 ID
     */
    async removeNote(bookId, noteId) {
      try {
        await apiRemoveNote(bookId, noteId)
        this.notes = this.notes.filter((n) => n.id !== noteId)
      } catch (err) {
        console.error('删除笔记失败:', err)
        throw err
      }
    },

    /**
     * 更新阅读设置
     * @param {number|string} bookId - 书籍 ID
     * @param {Object} newSettings - 新的设置项
     */
    async updateSettings(bookId, newSettings) {
      try {
        Object.assign(this.settings, newSettings)
        await apiUpdateSettings(bookId, this.settings)
      } catch (err) {
        console.error('更新阅读设置失败:', err)
      }
    },

    /**
     * 跳转到上一章
     * @param {number|string} bookId - 书籍 ID
     */
    async prevChapter(bookId) {
      if (this.currentChapterIndex > 0) {
        await this.loadChapter(bookId, this.currentChapterIndex - 1)
      }
    },

    /**
     * 跳转到下一章
     * @param {number|string} bookId - 书籍 ID
     */
    async nextChapter(bookId) {
      if (this.currentChapterIndex < this.toc.length - 1) {
        await this.loadChapter(bookId, this.currentChapterIndex + 1)
      }
    },

    /**
     * 清理阅读器状态（退出阅读器时调用）
     */
    cleanup() {
      this.currentBook = null
      this.toc = []
      this.chapterContent = ''
      this.chapterTitle = ''
      this.currentChapterIndex = -1
      this.bookmarks = []
      this.notes = []
      this.progress = 0
      this.progressDetail = null
      this.loading = false
    }
  }
})
