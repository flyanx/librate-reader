import { ref } from 'vue'

const MOBILE_BREAKPOINT = 768

// 全局响应式状态
const isMobile = ref(false)

let initialized = false
function check() {
  // 优先使用 matchMedia（更准确，与 CSS @media 一致）
  const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
  isMobile.value = mql.matches
}

/**
 * 设备检测 composable
 * 返回响应式的 isMobile ref，窗口变化时自动更新
 */
export function useDevice() {
  if (!initialized) {
    initialized = true
    check()
    window.addEventListener('resize', check)
    // matchMedia 变化时也更新（如旋转屏幕）
    if (window.matchMedia) {
      const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
      if (mql.addEventListener) {
        mql.addEventListener('change', check)
      } else if (mql.addListener) {
        mql.addListener(check)
      }
    }
  }

  return { isMobile }
}
