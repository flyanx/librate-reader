import { createApp } from 'vue'
import { createPinia } from 'pinia'
import router from './router'
import App from './App.vue'
import { initTheme } from './composables/useTheme'
import { initLocale } from './composables/useLocale'

// 虚拟滚动组件（大库性能）
import VueVirtualScroller from 'vue-virtual-scroller'
import 'vue-virtual-scroller/dist/vue-virtual-scroller.css'

// 引入全局样式（含 Tailwind 指令）
import './style.css'
// 顶部进度条样式
import 'nprogress/nprogress.css'

// 启动即应用已保存的深色/浅色主题（避免闪烁）
initTheme()
// 启动即应用已保存的语言
initLocale()

// 创建 Vue 应用实例
const app = createApp(App)

// 注册 Pinia 状态管理
app.use(createPinia())

// 注册 Vue Router
app.use(router)

// 注册虚拟滚动
app.use(VueVirtualScroller)

// 挂载到 #app
app.mount('#app')

// 注册 Service Worker（生产环境，加速二次打开）
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
