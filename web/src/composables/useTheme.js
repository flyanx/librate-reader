import { ref } from 'vue'

// 全局深色模式（手动开关）：读写 localStorage，切换 <html> 的 class="dark"
const STORAGE_KEY = 'librate_ui_theme'
const theme = ref('light')

// 读取已保存主题（无则跟随系统偏好）
function readStoredTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {}
  try {
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark'
  } catch {}
  return 'light'
}

// 应用到 <html>：Tailwind darkMode:'class'
function applyTheme(val) {
  theme.value = val
  const root = document.documentElement
  if (val === 'dark') root.classList.add('dark')
  else root.classList.remove('dark')
}

// 启动时调用：应用已保存主题
export function initTheme() {
  applyTheme(readStoredTheme())
}

// 组件中调用：拿到响应式 theme 和切换方法
export function useTheme() {
  function setTheme(val) {
    applyTheme(val)
    try { localStorage.setItem(STORAGE_KEY, val) } catch {}
  }
  function toggleTheme() {
    setTheme(theme.value === 'dark' ? 'light' : 'dark')
  }
  return { theme, setTheme, toggleTheme }
}
