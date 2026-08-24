<template>
  <div class="h-screen flex flex-col bg-white">
    <!-- 顶部导航 -->
    <header class="shrink-0 h-12 flex items-center px-4 border-b border-gray-100">
      <button @click="router.back()" class="p-1.5 rounded-md hover:bg-gray-100 mr-2">
        <svg class="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M15 19l-7-7 7-7"/></svg>
      </button>
      <h1 class="text-[14px] font-semibold text-gray-800">阅读统计</h1>
    </header>

    <div v-if="loading" class="flex-1 flex items-center justify-center">
      <div class="text-[12px] text-gray-400">加载中...</div>
    </div>

    <div v-else class="flex-1 overflow-y-auto px-5 py-4 space-y-6">
      <!-- 月度趋势 -->
      <section>
        <h2 class="text-[12px] font-semibold text-gray-700 mb-3">月度阅读趋势</h2>
        <div v-if="stats.monthly.length === 0" class="text-[11px] text-gray-400 py-4">暂无数据</div>
        <div v-else class="space-y-2">
          <div v-for="m in stats.monthly" :key="m.month" class="flex items-center gap-3">
            <span class="text-[10px] text-gray-400 w-10 text-right shrink-0">{{ m.month.slice(5) }}</span>
            <div class="flex-1 h-5 bg-gray-50 rounded overflow-hidden relative">
              <div class="h-full bg-gray-300 rounded" :style="{ width: Math.min(100, (m.books / maxMonthlyBooks) * 100) + '%' }"></div>
              <span class="absolute inset-0 flex items-center px-2 text-[9px] text-gray-500">{{ m.books }}本 · {{ formatMinutes(m.minutes) }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- 分类分布 -->
      <section>
        <h2 class="text-[12px] font-semibold text-gray-700 mb-3">分类分布</h2>
        <div v-if="stats.byCategory.length === 0" class="text-[11px] text-gray-400 py-4">暂无数据</div>
        <div v-else class="flex flex-wrap gap-2">
          <div v-for="c in stats.byCategory" :key="c.name" class="flex items-center gap-1.5 px-2.5 py-1 bg-gray-50 rounded-full">
            <span class="w-2 h-2 rounded-full" :style="{ background: catColor(c.name) }"></span>
            <span class="text-[10px] text-gray-600">{{ c.name || '未分类' }}</span>
            <span class="text-[9px] text-gray-400">{{ c.count }}</span>
          </div>
        </div>
      </section>

      <!-- 阅读热力图 -->
      <section>
        <h2 class="text-[12px] font-semibold text-gray-700 mb-3">阅读热力图（最近90天）</h2>
        <div v-if="stats.heatmap.length === 0" class="text-[11px] text-gray-400 py-4">暂无数据</div>
        <div v-else class="flex flex-wrap gap-[3px]">
          <div
            v-for="d in heatmapDays"
            :key="d.date"
            class="w-3 h-3 rounded-sm"
            :style="{ background: heatColor(d.count) }"
            :title="d.date + (d.count ? ' · ' + d.count + '本' : '')"
          ></div>
        </div>
        <div class="flex items-center gap-3 mt-2">
          <span class="text-[9px] text-gray-300">少</span>
          <div class="flex gap-[2px]">
            <div v-for="c in heatColors" :key="c" class="w-3 h-3 rounded-sm" :style="{ background: c }"></div>
          </div>
          <span class="text-[9px] text-gray-300">多</span>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()
const loading = ref(true)
const stats = ref({ monthly: [], byCategory: [], heatmap: [] })

const maxMonthlyBooks = computed(() => {
  const max = Math.max(...stats.value.monthly.map(m => m.books), 1)
  return max
})

// 生成最近90天的日期网格
const heatmapDays = computed(() => {
  const days = []
  const map = new Map(stats.value.heatmap.map(h => [h.date, h.count]))
  for (let i = 89; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const dateStr = d.toISOString().slice(0, 10)
    days.push({ date: dateStr, count: map.get(dateStr) || 0 })
  }
  return days
})

const heatColors = ['#e5e7eb', '#d1d5db', '#9ca3af', '#6b7280', '#374151']
function heatColor(count) {
  if (count === 0) return heatColors[0]
  if (count === 1) return heatColors[1]
  if (count <= 3) return heatColors[2]
  if (count <= 5) return heatColors[3]
  return heatColors[4]
}

const catColors = ['#60a5fa', '#34d399', '#fbbf24', '#f87171', '#a78bfa', '#fb923c', '#22d3ee', '#f472b6']
function catColor(name) {
  let hash = 0
  for (let i = 0; i < (name || '').length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return catColors[Math.abs(hash) % catColors.length]
}

function formatMinutes(m) {
  if (!m) return '0分钟'
  if (m < 60) return m + '分钟'
  return Math.floor(m / 60) + '小时' + (m % 60 ? m % 60 + '分钟' : '')
}

onMounted(async () => {
  try {
    const res = await fetch('/api/stats')
    const json = await res.json()
    if (json.code === 0) stats.value = json.data
  } catch (e) {}
  loading.value = false
})
</script>
