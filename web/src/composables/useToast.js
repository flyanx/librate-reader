import { ref, readonly, shallowRef } from 'vue'

// ==================== 全局状态 ====================

/** 当前 Toast 的唯一 ID */
let toastId = 0

/** Toast 队列列表 */
const toasts = ref([])

// ==================== Provide/Inject Key ====================

/** 注入键名 */
export const TOAST_KEY = Symbol('toast')

// ==================== 组合式函数 ====================

/**
 * useToast - 全局 Toast 通知组合式函数
 *
 * 用法:
 *   1. 在 App.vue 中 provide：
 *      import { useToastProvide } from '@/composables/useToast'
 *      useToastProvide()
 *
 *   2. 在子组件中 inject：
 *      const { showToast } = useToast()
 */
export function useToast() {
  /**
   * 显示 Toast 通知
   * @param {string} message - 通知消息
   * @param {'success'|'error'|'info'} type - 通知类型，默认 info
   * @param {number} duration - 自动消失时间（毫秒），默认 2000
   */
  function showToast(message, type = 'info', duration = 2000) {
    const id = ++toastId

    // 添加到队列
    toasts.value.push({
      id,
      message,
      type,
      duration,
      visible: true
    })

    // 自动移除
    setTimeout(() => {
      removeToast(id)
    }, duration + 300) // 300ms 缓冲，等离开动画结束
  }

  /**
   * 移除指定 Toast
   * @param {number} id - Toast 的唯一 ID
   */
  function removeToast(id) {
    const index = toasts.value.findIndex((t) => t.id === id)
    if (index > -1) {
      toasts.value.splice(index, 1)
    }
  }

  /**
   * 清除所有 Toast
   */
  function clearAll() {
    toasts.value.splice(0)
  }

  return {
    /** Toast 列表（只读） */
    toasts: readonly(toasts),
    /** 显示 Toast 通知 */
    showToast,
    /** 移除指定 Toast */
    removeToast,
    /** 清除所有 Toast */
    clearAll
  }
}

/**
 * useToastProvide - 在根组件调用，provide Toast 功能到所有子组件
 *
 * 在 App.vue 的 setup 中调用此函数即可让所有子组件通过 useToast() 获取 toast 能力
 */
export function useToastProvide() {
  const toast = useToast()

  // 同时将 provide 的逻辑导出，方便 App.vue 挂载全局属性
  return {
    ...toast,
    /**
     * 安装到 app 实例（可选）
     * 在 main.js 中使用: app.config.globalProperties.$toast = useToast()
     */
    install(app) {
      app.provide(TOAST_KEY, toast)
    }
  }
}

export default useToast
