<template>
  <div class="af dark:bg-[#0f0f0f] dark:text-gray-200" style="height: 100%; display: flex; flex-direction: column;">

    <!-- ==================== 顶部导航栏 ==================== -->
    <header
      class="flex items-center gap-2 px-6 h-11 shrink-0 border-b bg-white dark:bg-[#1a1a1a] dark:border-gray-800"
      style="border-color: rgba(0, 0, 0, 0.06);"
    >
      <!-- 返回按钮 -->
      <button
        @click="goBack"
        class="p-1 rounded-md hover:bg-gray-100 tr"
      >
        <svg class="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
          <path d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <!-- 文件夹名 + 书本数量 -->
      <div class="flex items-center gap-2 min-w-0">
        <span class="text-[14px] font-semibold text-gray-800 truncate">{{ folderName }}</span>
        <span class="text-[11px] text-gray-400 shrink-0">{{ folderBooks.length }}本</span>
      </div>
    </header>

    <!-- ==================== 书籍网格 ==================== -->
    <div class="flex-1 overflow-y-auto px-6 py-3">
      <!-- 加载状态 -->
      <div v-if="loading" class="flex items-center justify-center py-16">
        <div class="text-[12px] text-gray-300">加载中...</div>
      </div>
      <!-- 空状态 -->
      <div v-else-if="folderBooks.length === 0" class="flex flex-col items-center justify-center py-16">
        <svg class="w-12 h-12 text-gray-200 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1">
          <path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
        <p class="text-[12px] text-gray-300">文件夹中没有书籍</p>
      </div>
      <!-- 书籍列表 -->
      <div v-else class="grid gap-x-3.5 gap-y-4" :style="{ gridTemplateColumns: `repeat(${gridCols}, 1fr)` }">
        <div
          v-for="(book, i) in folderBooks"
          :key="book.id"
          @click="openReader(book)"
          class="group cursor-pointer relative as"
          :style="`animation-delay: ${i * 0.03}s`"
        >
          <!-- 封面 -->
          <div
            class="relative w-full rounded-lg sb overflow-hidden"
            style="aspect-ratio: 2/3;"
            :class="'cv-' + ((book.id || i) % 10 + 1)"
          >
            <div class="absolute inset-0 flex flex-col items-center justify-center p-3 text-center">
              <h3 class="text-white/95 text-[13px] font-semibold leading-snug lc-2">{{ book.title }}</h3>
              <p class="text-white/50 text-[9px] mt-1">{{ book.author }}</p>
            </div>
            <!-- 阅读进度条 -->
            <div v-if="book.progress > 0" class="absolute bottom-0 left-0 right-0 h-[2px] bg-black/10">
              <div class="h-full pfill" :style="{ width: book.progress + '%' }"></div>
            </div>
          </div>
          <!-- 书籍信息 -->
          <div class="mt-1.5 px-0.5">
            <h4 class="text-[11px] font-medium text-gray-800 lc-2 leading-snug">{{ book.title }}</h4>
            <div class="flex items-center justify-between mt-0.5">
              <p class="text-[10px] text-gray-400">{{ book.author }}</p>
              <span v-if="book.rating" class="text-[10px] text-gray-400">{{ book.rating }}</span>
            </div>
            <p v-if="book.progress > 0" class="text-[9px] text-emerald-600 mt-0.5 font-medium">
              已读 {{ Math.round(book.progress) }}%
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- ==================== Toast ==================== -->
    <div
      v-if="toastMsg"
      class="fixed top-12 left-1/2 -translate-x-1/2 z-[100] px-3 py-1.5 bg-gray-800 text-white text-[11px] rounded-lg shadow-lg toast"
    >
      {{ toastMsg }}
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useBooksStore } from '@/stores/books'
import { getFolderDetail } from '@/api'

const route = useRoute()
const router = useRouter()
const store = useBooksStore()

// ==================== 本地状态 ====================

/** 文件夹内的书籍列表 */
const folderBooks = ref([])
/** 文件夹名称 */
const folderName = ref('')
/** 加载状态 */
const loading = ref(false)
/** Toast 消息 */
const toastMsg = ref('')
const toastTimer = ref(null)

// ==================== 计算属性 ====================

/** 网格列数，基于窗口宽度响应式计算 */
const gridCols = computed(() => {
  const w = typeof window !== 'undefined' ? window.innerWidth : 1280
  if (w < 640) return 4
  else if (w < 1024) return 6
  return 8
})

// ==================== 生命周期 ====================

onMounted(async () => {
  await loadFolderDetail()
})

// ==================== 数据加载 ====================

/** 加载文件夹详情及内部书籍 */
async function loadFolderDetail() {
  loading.value = true
  try {
    const res = await getFolderDetail(route.params.id)
    if (res.code === 0 && res.data) {
      folderName.value = res.data.name || '未知文件夹'
      folderBooks.value = res.data.books || []
    } else {
      folderBooks.value = res.data?.books || []
      folderName.value = res.data?.name || '未知文件夹'
    }
  } catch (err) {
    console.error('获取文件夹详情失败:', err)
    showToast('加载文件夹失败')
  } finally {
    loading.value = false
  }
}

// ==================== 交互方法 ====================

/** 返回上一页 */
function goBack() {
  router.back()
}

/** 打开阅读器 */
function openReader(book) {
  router.push({ name: 'Reader', params: { id: book.id } })
}

// ==================== Toast ====================

/** 显示 Toast 通知，2秒后自动消失 */
function showToast(msg) {
  if (toastTimer.value) clearTimeout(toastTimer.value)
  toastMsg.value = msg
  toastTimer.value = setTimeout(() => {
    toastMsg.value = ''
    toastTimer.value = null
  }, 2000)
}
</script>
