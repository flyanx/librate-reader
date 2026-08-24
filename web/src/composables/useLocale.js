import { ref, computed } from 'vue'
import { translations } from '../i18n/translations'

// 全局语言状态
const STORAGE_KEY = 'librate_ui_locale'
const locale = ref('zh')

// 读取已保存的语言
function readStoredLocale() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'zh' || saved === 'en') return saved
  } catch {}
  // 默认跟随浏览器语言
  try {
    if (navigator.language && navigator.language.startsWith('en')) return 'en'
  } catch {}
  return 'zh'
}

// 启动时调用：应用已保存语言
export function initLocale() {
  locale.value = readStoredLocale()
}

// 组件中调用：拿到响应式 locale、t 函数和切换方法
export function useLocale() {
  // 翻译函数：t('key', { name: 'value' }) 支持变量插值
  function t(key, params) {
    const dict = translations[locale.value] || translations.zh
    let text = dict[key]
    if (text === undefined) {
      // 回退到中文
      text = translations.zh[key]
      if (text === undefined) return key
    }
    // 变量插值 {name}
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v))
      }
    }
    return text
  }

  function setLocale(val) {
    locale.value = val
    try { localStorage.setItem(STORAGE_KEY, val) } catch {}
    // 更新 <html lang="...">
    document.documentElement.lang = val === 'en' ? 'en' : 'zh-CN'
  }

  function toggleLocale() {
    setLocale(locale.value === 'zh' ? 'en' : 'zh')
  }

  return { locale, t, setLocale, toggleLocale }
}
