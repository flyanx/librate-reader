<template>
  <!-- Toast 通知组件 - 固定在页面顶部居中 -->
  <Transition name="toast-fade">
    <div
      v-if="visible"
      class="fixed top-12 left-1/2 z-[200] px-4 py-2 rounded-lg shadow-lg toast-content flex items-center gap-2"
      :class="typeClass"
    >
      <!-- 图标 -->
      <svg v-if="type === 'success'" class="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
        <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
      </svg>
      <svg v-else-if="type === 'error'" class="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
        <path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd" />
      </svg>
      <svg v-else class="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
        <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clip-rule="evenodd" />
      </svg>
      <!-- 消息文本 -->
      <span class="text-[12px] font-medium">{{ message }}</span>
    </div>
  </Transition>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'

// ==================== Props ====================

const props = defineProps({
  /** 通知消息文本 */
  message: {
    type: String,
    default: ''
  },
  /** 通知类型: success | error | info */
  type: {
    type: String,
    default: 'info',
    validator: (val) => ['success', 'error', 'info'].includes(val)
  },
  /** 自动消失时间（毫秒），默认 2000 */
  duration: {
    type: Number,
    default: 2000
  }
})

// ==================== 本地状态 ====================

/** 是否显示 */
const visible = ref(false)
/** 定时器引用 */
const timer = ref(null)

// ==================== 计算属性 ====================

/** 根据 type 返回对应的样式 class */
const typeClass = computed(() => {
  const map = {
    success: 'bg-emerald-600 text-white',
    error: 'bg-red-500 text-white',
    info: 'bg-gray-800 text-white'
  }
  return map[props.type] || map.info
})

// ==================== 生命周期 ====================

onMounted(() => {
  // 组件挂载后显示
  visible.value = true
  // 启动自动消失定时器
  startTimer()
})

onUnmounted(() => {
  // 组件卸载时清除定时器
  clearTimer()
})

// ==================== 方法 ====================

/** 启动自动消失定时器 */
function startTimer() {
  clearTimer()
  if (props.duration > 0) {
    timer.value = setTimeout(() => {
      visible.value = false
    }, props.duration)
  }
}

/** 清除定时器 */
function clearTimer() {
  if (timer.value) {
    clearTimeout(timer.value)
    timer.value = null
  }
}
</script>

<style scoped>
/* Toast 进入/离开动画 */
.toast-fade-enter-active {
  animation: toastSlideIn 0.25s ease-out;
}
.toast-fade-leave-active {
  animation: toastSlideOut 0.2s ease-in;
}

@keyframes toastSlideIn {
  from {
    opacity: 0;
    transform: translate(-50%, -8px);
  }
  to {
    opacity: 1;
    transform: translate(-50%, 0);
  }
}

@keyframes toastSlideOut {
  from {
    opacity: 1;
    transform: translate(-50%, 0);
  }
  to {
    opacity: 0;
    transform: translate(-50%, -8px);
  }
}

/* 确保居中定位 */
.toast-content {
  transform: translate(-50%, 0);
}
</style>
