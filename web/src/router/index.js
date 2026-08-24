import { createRouter, createWebHistory } from 'vue-router'
import NProgress from 'nprogress'

NProgress.configure({ showSpinner: false, trickleSpeed: 120 })

// 路由配置 - 使用 HTML5 History 模式
const routes = [
  {
    path: '/',
    name: 'Shelf',
    // 书架首页 - 显示所有书籍
    component: () => import('@/views/BookShelf.vue'),
    meta: { title: '书架' }
  },
  {
    path: '/folder/:id',
    name: 'FolderDetail',
    // 文件夹详情页 - 显示文件夹内的书籍
    component: () => import('@/views/FolderDetail.vue'),
    meta: { title: '文件夹' },
    props: true
  },
  {
    path: '/reader/:id',
    name: 'Reader',
    // 阅读器页 - EPUB/TXT 在线阅读
    component: () => import('@/views/Reader.vue'),
    meta: { title: '阅读', hideHeader: true },
    props: true
  },
  {
    path: '/settings',
    name: 'Settings',
    // 全局设置页
    component: () => import('@/views/Settings.vue'),
    meta: { title: '设置' }
  },
  // 笔记和统计已改为首页弹窗，旧路由重定向到首页
  { path: '/notes', redirect: '/' },
  { path: '/stats', redirect: '/' }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// 动态 chunk 加载失败自愈：重发布后旧缓存 index.html 仍指向旧 hash chunk，
// 导致跳转阅读器/设置等懒加载页面时 404 静默失败。捕获后强制刷新一次拉取新资源。
router.onError((error, to) => {
  const msg = String(error?.message || error || '')
  const isChunkError = /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk .* failed|error loading dynamically imported module/i.test(msg)
  if (!isChunkError) return
  // 用 sessionStorage 标记防止刷新死循环
  const flag = 'librate_chunk_reloaded'
  if (sessionStorage.getItem(flag)) return
  sessionStorage.setItem(flag, '1')
  const target = to?.fullPath || window.location.pathname
  window.location.assign(target)
})

// 导航成功后清除自愈标记
router.afterEach(() => {
  try { sessionStorage.removeItem('librate_chunk_reloaded') } catch {}
})

// 路由守卫 - 更新页面标题 + 顶部进度条
router.beforeEach((to) => {
  NProgress.start()
  const base = 'Librate Reader'
  document.title = to.meta.title ? `${to.meta.title} - ${base}` : base
})

router.afterEach(() => { NProgress.done() })

// 首页加载后预加载 Settings 的 chunk，减少首次点击延迟
const prefetchViews = () => {
  import('@/views/Settings.vue')
}

// 监听首页加载完成后触发预加载
router.isReady().then(() => {
  if (window.requestIdleCallback) {
    requestIdleCallback(prefetchViews, { timeout: 3000 })
  } else {
    setTimeout(prefetchViews, 1500)
  }
})

export default router
