import { defineStore } from 'pinia'
import {
  fetchBooks as apiFetchBooks,
  fetchCategories as apiFetchCategories,
  fetchFolders as apiFetchFolders,
  scanBooks as apiScanBooks,
  importFolder as apiImportFolder,
  batchUpdateBooks as apiBatchUpdate,
  createCategory as apiCreateCategory,
  deleteCategory as apiDeleteCategory
} from '@/api'

/**
 * 书籍状态管理
 * 管理书架页的书籍列表、分类、文件夹、搜索、批量操作等
 */
export const useBooksStore = defineStore('books', {
  state: () => ({
    // 书籍列表
    books: [],
    // 分类列表
    categories: [],
    // 文件夹列表
    folders: [],
    // 加载状态
    loading: false,
    // 搜索关键词
    search: '',
    // 批量操作模式
    batchMode: false,
    // 批量选中的书籍 ID
    selectedIds: []
  }),

  getters: {
    /**
     * 根据搜索关键词过滤书籍
     */
    filteredBooks(state) {
      if (!state.search.trim()) return state.books
      const kw = state.search.toLowerCase()
      return state.books.filter(
        (b) =>
          b.title?.toLowerCase().includes(kw) ||
          b.author?.toLowerCase().includes(kw)
      )
    },

    /**
     * 当前是否处于选中状态
     */
    hasSelected(state) {
      return state.selectedIds.length > 0
    },

    /**
     * 当前选中的书籍数量
     */
    selectedCount(state) {
      return state.selectedIds.length
    }
  },

  actions: {
    /**
     * 获取书籍列表
     */
    async fetchBooks() {
      this.loading = true
      try {
        const res = await apiFetchBooks({ limit: 9999 })
        // API 返回 { code:0, data: { list:[], total:N } }
        const d = res.data
        this.books = (Array.isArray(d) ? d : d?.list) || []
        this.total = Array.isArray(d) ? d.length : (d?.total || 0)
      } catch (err) {
        console.error('获取书籍列表失败:', err)
      } finally {
        this.loading = false
      }
    },

    /**
     * 获取分类列表
     */
    async fetchCategories() {
      try {
        const res = await apiFetchCategories()
        this.categories = res.data || []
      } catch (err) {
        console.error('获取分类列表失败:', err)
      }
    },

    /**
     * 获取文件夹列表
     */
    async fetchFolders() {
      try {
        const res = await apiFetchFolders()
        this.folders = res.data || []
      } catch (err) {
        console.error('获取文件夹列表失败:', err)
      }
    },

    /**
     * 扫描书籍 - 重新扫描指定目录
     * @param {string} path - 要扫描的目录路径
     */
    async scanBooks(path) {
      try {
        const res = await apiScanBooks(path)
        // 扫描完成后重新获取列表
        await this.fetchBooks()
        return res.data
      } catch (err) {
        console.error('扫描书籍失败:', err)
        throw err
      }
    },

    /**
     * 导入文件夹到书库
     * @param {string} path - 文件夹路径
     */
    async importFolder(path) {
      try {
        const res = await apiImportFolder(path)
        await this.fetchBooks()
        await this.fetchFolders()
        return res.data
      } catch (err) {
        console.error('导入文件夹失败:', err)
        throw err
      }
    },

    /**
     * 批量更新书籍信息（分类、标签等）
     * @param {Object} params - 更新参数 { ids, categoryId, tags }
     */
    async batchUpdate(params) {
      try {
        await apiBatchUpdate(params)
        // 更新完成后刷新列表
        await this.fetchBooks()
      } catch (err) {
        console.error('批量更新失败:', err)
        throw err
      }
    },

    /**
     * 创建新分类
     * @param {Object} data - 分类数据 { name }
     */
    async createCategory(data) {
      try {
        await apiCreateCategory(data)
        await this.fetchCategories()
      } catch (err) {
        console.error('创建分类失败:', err)
        throw err
      }
    },

    /**
     * 删除分类
     * @param {number|string} id - 分类 ID
     */
    async deleteCategory(id) {
      try {
        await apiDeleteCategory(id)
        await this.fetchCategories()
      } catch (err) {
        console.error('删除分类失败:', err)
        throw err
      }
    },

    /**
     * 切换书籍的选中状态
     * @param {number|string} id - 书籍 ID
     */
    toggleSelect(id) {
      const idx = this.selectedIds.indexOf(id)
      if (idx === -1) {
        this.selectedIds.push(id)
      } else {
        this.selectedIds.splice(idx, 1)
      }
    },

    /**
     * 全选 / 取消全选
     */
    toggleSelectAll() {
      if (this.selectedIds.length === this.books.length) {
        this.selectedIds = []
      } else {
        this.selectedIds = this.books.map((b) => b.id)
      }
    },

    /**
     * 退出批量模式
     */
    exitBatchMode() {
      this.batchMode = false
      this.selectedIds = []
    },

    /**
     * 设置搜索关键词
     * @param {string} kw - 搜索关键词
     */
    setSearch(kw) {
      this.search = kw
    },

  }
})
