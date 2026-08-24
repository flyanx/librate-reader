<template>
  <Teleport to="body">
    <div v-if="visible" class="stats-overlay" :class="{ 'stats-visible': showOverlay }" @click.self="handleClose">
      <div class="stats-modal">
          <!-- 头部 -->
          <div class="stats-header">
            <div class="stats-header-left">
              <div class="stats-icon-wrap">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.8">
                  <path d="M16 8v8m-4-5v5m-4-2v2m-2 4h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <h2 class="stats-title">{{ t('stats.title') }}</h2>
            </div>
            <button @click="$emit('close')" class="stats-close">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>

          <!-- 内容区 -->
          <div class="stats-body">
            <div v-if="loading" class="stats-loading">
              <div class="stats-spinner"></div>
            </div>

            <template v-else>
              <!-- 汇总卡片 -->
              <div class="stats-cards">
                <div class="stat-card" v-for="card in summaryCards" :key="card.label">
                  <div class="stat-card-icon" :style="{ background: card.bg, color: card.color }">
                    <span v-html="card.icon"></span>
                  </div>
                  <div class="stat-card-info">
                    <span class="stat-card-value">{{ card.value }}</span>
                    <span class="stat-card-label">{{ card.label }}</span>
                  </div>
                </div>
              </div>

              <!-- 平均进度条 -->
              <div class="stats-section" v-if="stats.totalBooks > 0">
                <div class="stats-section-header">
                  <span class="stats-section-title">{{ t('stats.avgProgress') }}</span>
                  <span class="stats-section-meta">{{ stats.avgProgress }}%</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill" :style="{ width: stats.avgProgress + '%' }"></div>
                </div>
              </div>

              <!-- 月度趋势 -->
              <div class="stats-section">
                <div class="stats-section-header">
                  <span class="stats-section-title">{{ t('stats.monthlyTrend') }}</span>
                </div>
                <div v-if="stats.monthly.length === 0" class="stats-empty">{{ t('stats.noRecords') }}</div>
                <div v-else class="monthly-chart">
                  <div v-for="m in monthlyReversed" :key="m.month" class="monthly-bar-wrap">
                    <div class="monthly-bar-track">
                      <div class="monthly-bar" :style="{ height: (m.books / maxMonthlyBooks) * 100 + '%' }">
                        <span v-if="m.books > 0" class="monthly-bar-value">{{ m.books }}</span>
                      </div>
                    </div>
                    <span class="monthly-bar-label">{{ m.month.slice(5) }}</span>
                  </div>
                </div>
              </div>

              <!-- 分类分布 -->
              <div class="stats-section" v-if="stats.byCategory.length > 0">
                <div class="stats-section-header">
                  <span class="stats-section-title">{{ t('stats.categoryDist') }}</span>
                </div>
                <div class="category-list">
                  <div v-for="(c, i) in stats.byCategory" :key="c.name" class="category-item">
                    <span class="category-dot" :style="{ background: catColor(i) }"></span>
                    <span class="category-name">{{ c.name || t('stats.uncategorized') }}</span>
                    <div class="category-bar-wrap">
                      <div class="category-bar" :style="{ width: (c.count / maxCategoryCount) * 100 + '%', background: catColor(i) }"></div>
                    </div>
                    <span class="category-count">{{ c.count }}</span>
                  </div>
                </div>
              </div>

              <!-- 阅读热力图 -->
              <div class="stats-section">
                <div class="stats-section-header">
                  <span class="stats-section-title">{{ t('stats.heatmap') }}</span>
                  <span class="stats-section-meta">{{ t('stats.recentWeeks', { n: heatmapWeeks }) }}</span>
                </div>
                <div v-if="heatmapDays.length === 0" class="stats-empty">{{ t('stats.noData') }}</div>
                <div v-else class="heatmap-wrap">
                  <div class="heatmap-grid">
                    <div v-for="(week, wi) in heatmapWeeksArr" :key="wi" class="heatmap-col">
                      <div
                        v-for="(day, di) in week"
                        :key="day ? day.date : 'empty-' + di"
                        class="heatmap-cell"
                        :class="{ 'heatmap-empty': !day }"
                        :style="day ? { background: heatColor(day.count) } : {}"
                        :title="day ? day.date + (day.count ? ' · ' + day.count + t('stats.books') : ' · ' + t('stats.noReading')) : ''"
                      ></div>
                    </div>
                  </div>
                  <div class="heatmap-legend">
                    <span class="heatmap-legend-text">{{ t('stats.less') }}</span>
                    <div v-for="(c, i) in legendColors" :key="i" class="heatmap-cell-sm" :style="{ background: c }"></div>
                    <span class="heatmap-legend-text">{{ t('stats.more') }}</span>
                  </div>
                </div>
              </div>

              <!-- 最近阅读 -->
              <div class="stats-section" v-if="stats.recentBooks && stats.recentBooks.length > 0">
                <div class="stats-section-header">
                  <span class="stats-section-title">{{ t('stats.recentReading') }}</span>
                </div>
                <div class="recent-list">
                  <div v-for="book in stats.recentBooks" :key="book.id" class="recent-item" @click="openBook(book)">
                    <div class="recent-cover" :class="'cv-' + ((book.id || 0) % 10 + 1)">
                      <img v-if="book.cover_url" :src="coverUrl(book)" class="recent-cover-img" @error="$event.target.style.display='none'" />
                    </div>
                    <div class="recent-info">
                      <span class="recent-title">{{ book.title }}</span>
                      <span class="recent-author">{{ book.author || '未知作者' }}</span>
                    </div>
                    <div class="recent-progress">
                      <div class="recent-progress-track">
                        <div class="recent-progress-fill" :style="{ width: (book.progress || 0) + '%' }"></div>
                      </div>
                      <span class="recent-progress-text">{{ Math.round(book.progress || 0) }}%</span>
                    </div>
                  </div>
                </div>
              </div>
            </template>
          </div>
        </div>
      </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useLocale } from '@/composables/useLocale'
import { useDevice } from '@/composables/useDevice'

const { t } = useLocale()
const { isMobile } = useDevice()

const props = defineProps({
  visible: Boolean,
})
const emit = defineEmits(['close'])
const router = useRouter()

const showOverlay = ref(false)
const loading = ref(false)
const stats = ref({
  totalBooks: 0,
  readingCount: 0,
  finishedCount: 0,
  unreadCount: 0,
  notesCount: 0,
  avgProgress: 0,
  monthly: [],
  byCategory: [],
  heatmap: [],
  recentBooks: [],
})

watch(() => props.visible, (val) => {
  if (val) {
    showOverlay.value = false
    loadStats()
    // 下一帧触发进入动画
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        showOverlay.value = true
      })
    })
  } else {
    showOverlay.value = false
  }
})

function handleClose() {
  showOverlay.value = false
  setTimeout(() => emit('close'), 200)
}

async function loadStats() {
  loading.value = true
  try {
    const res = await fetch('/api/stats')
    const json = await res.json()
    if (json.code === 0) stats.value = { ...stats.value, ...json.data }
  } catch (e) {
    console.error('加载统计失败:', e)
  }
  loading.value = false
}

const summaryCards = computed(() => [
  {
    label: t('stats.totalBooks'),
    value: stats.value.totalBooks,
    color: '#3b82f6',
    bg: 'rgba(59,130,248,0.1)',
    icon: '<svg fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.8" width="16" height="16"><path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/></svg>',
  },
  {
    label: t('stats.reading'),
    value: stats.value.readingCount,
    color: '#10b981',
    bg: 'rgba(16,185,129,0.1)',
    icon: '<svg fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.8" width="16" height="16"><path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/></svg>',
  },
  {
    label: t('stats.finished'),
    value: stats.value.finishedCount,
    color: '#8b5cf6',
    bg: 'rgba(139,92,246,0.1)',
    icon: '<svg fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.8" width="16" height="16"><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>',
  },
  {
    label: t('stats.notesCount'),
    value: stats.value.notesCount,
    color: '#f59e0b',
    bg: 'rgba(245,158,11,0.1)',
    icon: '<svg fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.8" width="16" height="16"><path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>',
  },
])

const maxMonthlyBooks = computed(() => Math.max(...stats.value.monthly.map(m => m.books), 1))
const monthlyReversed = computed(() => [...stats.value.monthly].reverse())
const maxCategoryCount = computed(() => Math.max(...stats.value.byCategory.map(c => c.count), 1))

// 热力图：生成最近 N 周的日期网格（每周一列，每天一行）
const heatColors = ['#ebedf0', '#c6e48b', '#7bc96f', '#239a3b', '#196127']
const heatColorsDark = ['#1a1a1a', '#0e4429', '#006d32', '#26a641', '#39d353']

const legendColors = computed(() => {
  return document.documentElement.classList.contains('dark') ? heatColorsDark : heatColors
})

function heatColor(count) {
  const colors = document.documentElement.classList.contains('dark') ? heatColorsDark : heatColors
  if (!count || count === 0) return colors[0]
  if (count === 1) return colors[1]
  if (count <= 3) return colors[2]
  if (count <= 5) return colors[3]
  return colors[4]
}

const heatmapDays = computed(() => {
  const map = new Map(stats.value.heatmap.map(h => [h.date, h.count]))
  const days = []
  for (let i = 90; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const dateStr = d.toISOString().slice(0, 10)
    days.push({ date: dateStr, count: map.get(dateStr) || 0 })
  }
  return days
})

const heatmapWeeks = computed(() => Math.ceil(heatmapDays.value.length / 7))

const heatmapWeeksArr = computed(() => {
  const days = heatmapDays.value
  const weeks = []
  // 对齐到周一开始：找到第一个日期是周几，前面补 null
  const firstDay = days.length > 0 ? new Date(days[0].date).getDay() : 0
  const offset = firstDay === 0 ? 6 : firstDay - 1
  const padded = [...Array(offset).fill(null), ...days]
  for (let i = 0; i < padded.length; i += 7) {
    weeks.push(padded.slice(i, i + 7))
  }
  return weeks
})

const catPalette = ['#60a5fa', '#34d399', '#fbbf24', '#f87171', '#a78bfa', '#fb923c', '#22d3ee', '#f472b6', '#94a3b8', '#4ade80']
function catColor(idx) {
  return catPalette[idx % catPalette.length]
}

function coverUrl(book) {
  if (book.cover_url && book.cover_url.includes('doubanio')) {
    return `/api/books/${book.id}/cover`
  }
  if (book.cover_url) return book.cover_url
  return `/api/books/${book.id}/cover`
}

function openBook(book) {
  handleClose()
  setTimeout(() => router.push({ name: 'Reader', params: { id: book.id } }), 200)
}
</script>

<style scoped>
.stats-overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.25);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  opacity: 0;
  transition: opacity 0.2s ease;
  pointer-events: none;
}

.stats-overlay.stats-visible {
  opacity: 1;
  pointer-events: auto;
}

.stats-modal {
  width: 520px;
  max-width: 92vw;
  max-height: 85vh;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border-radius: 16px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(0, 0, 0, 0.03);
  overflow: hidden;
  transform: scale(0.96) translateY(12px);
  opacity: 0;
  transition: all 0.28s cubic-bezier(0.16, 1, 0.3, 1);
}

.stats-overlay.stats-visible .stats-modal {
  transform: scale(1) translateY(0);
  opacity: 1;
}

/* Header */
.stats-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 20px 14px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.05);
  flex-shrink: 0;
}

.stats-header-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.stats-icon-wrap {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(16, 185, 129, 0.1);
  color: #10b981;
}

.stats-title {
  font-size: 15px;
  font-weight: 600;
  color: #1a1a1a;
}

.stats-close {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: #c0c0c0;
  cursor: pointer;
  transition: all 0.15s;
}
.stats-close:hover {
  background: rgba(0, 0, 0, 0.05);
  color: #666;
}

/* Body */
.stats-body {
  flex: 1;
  overflow-y: auto;
  padding: 16px 20px 20px;
}
.stats-body::-webkit-scrollbar { width: 4px; }
.stats-body::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.08); border-radius: 2px; }

.stats-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 60px 0;
}

.stats-spinner {
  width: 22px;
  height: 22px;
  border: 2px solid rgba(0, 0, 0, 0.06);
  border-top-color: #10b981;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* Summary cards */
.stats-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin-bottom: 20px;
}

.stat-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 8px;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.02);
  transition: transform 0.2s;
}
.stat-card:hover { transform: translateY(-2px); }

.stat-card-icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stat-card-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
}

.stat-card-value {
  font-size: 18px;
  font-weight: 700;
  color: #1a1a1a;
  line-height: 1;
}

.stat-card-label {
  font-size: 10px;
  color: #999;
}

/* Section */
.stats-section {
  margin-bottom: 18px;
}
.stats-section:last-child { margin-bottom: 0; }

.stats-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.stats-section-title {
  font-size: 12px;
  font-weight: 600;
  color: #555;
}

.stats-section-meta {
  font-size: 10px;
  color: #bbb;
}

.stats-empty {
  font-size: 11px;
  color: #ccc;
  padding: 16px 0;
  text-align: center;
}

/* Progress track */
.progress-track {
  height: 6px;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.04);
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 3px;
  background: linear-gradient(90deg, #34d399, #10b981);
  transition: width 0.6s ease;
}

/* Monthly chart */
.monthly-chart {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  height: 100px;
  padding: 4px 0;
}

.monthly-bar-wrap {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.monthly-bar-track {
  flex: 1;
  width: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.monthly-bar {
  width: 70%;
  min-height: 3px;
  border-radius: 4px 4px 0 0;
  background: linear-gradient(180deg, #34d399, #10b981);
  position: relative;
  transition: height 0.4s ease;
  animation: barGrow 0.5s ease both;
}

@keyframes barGrow {
  from { height: 0 !important; }
}

.monthly-bar-value {
  position: absolute;
  top: -16px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 9px;
  font-weight: 600;
  color: #10b981;
}

.monthly-bar-label {
  font-size: 9px;
  color: #aaa;
  white-space: nowrap;
}

/* Category list */
.category-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.category-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.category-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.category-name {
  font-size: 11px;
  color: #555;
  width: 60px;
  flex-shrink: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.category-bar-wrap {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.03);
  overflow: hidden;
}

.category-bar {
  height: 100%;
  border-radius: 3px;
  transition: width 0.5s ease;
}

.category-count {
  font-size: 10px;
  font-weight: 600;
  color: #888;
  width: 20px;
  text-align: right;
  flex-shrink: 0;
}

/* Heatmap */
.heatmap-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.heatmap-grid {
  display: flex;
  gap: 2px;
  overflow-x: auto;
  padding-bottom: 2px;
}
.heatmap-grid::-webkit-scrollbar { height: 3px; }
.heatmap-grid::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.08); border-radius: 2px; }

.heatmap-col {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.heatmap-cell {
  width: 11px;
  height: 11px;
  border-radius: 2px;
  transition: transform 0.1s;
}
.heatmap-cell:hover { transform: scale(1.3); }
.heatmap-empty { background: transparent !important; }

.heatmap-cell-sm {
  width: 11px;
  height: 11px;
  border-radius: 2px;
}

.heatmap-legend {
  display: flex;
  align-items: center;
  gap: 4px;
  justify-content: flex-end;
}

.heatmap-legend-text {
  font-size: 9px;
  color: #bbb;
}

/* Recent books */
.recent-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.recent-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  border-radius: 10px;
  cursor: pointer;
  transition: background 0.15s;
}
.recent-item:hover { background: rgba(0, 0, 0, 0.03); }

.recent-cover {
  width: 28px;
  height: 38px;
  border-radius: 4px;
  overflow: hidden;
  flex-shrink: 0;
}

.recent-cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.recent-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.recent-title {
  font-size: 12px;
  font-weight: 500;
  color: #333;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.recent-author {
  font-size: 10px;
  color: #aaa;
}

.recent-progress {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.recent-progress-track {
  width: 50px;
  height: 3px;
  border-radius: 2px;
  background: rgba(0, 0, 0, 0.05);
  overflow: hidden;
}

.recent-progress-fill {
  height: 100%;
  border-radius: 2px;
  background: linear-gradient(90deg, #34d399, #10b981);
}

.recent-progress-text {
  font-size: 9px;
  color: #10b981;
  font-weight: 600;
  width: 28px;
  text-align: right;
}

/* Dark mode */
html.dark .stats-modal { background: #1a1a1a; box-shadow: 0 20px 60px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.06); }
html.dark .stats-title { color: #e5e5e5; }
html.dark .stats-close { color: #555; }
html.dark .stats-close:hover { background: rgba(255,255,255,0.06); color: #aaa; }
html.dark .stats-body::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.08); }
html.dark .stat-card { background: rgba(255,255,255,0.03); }
html.dark .stat-card-value { color: #e5e5e5; }
html.dark .stat-card-label { color: #666; }
html.dark .stats-section-title { color: #aaa; }
html.dark .stats-section-meta { color: #555; }
html.dark .stats-empty { color: #444; }
html.dark .progress-track { background: rgba(255,255,255,0.06); }
html.dark .monthly-bar-label { color: #555; }
html.dark .category-name { color: #aaa; }
html.dark .category-bar-wrap { background: rgba(255,255,255,0.04); }
html.dark .category-count { color: #888; }
html.dark .heatmap-legend-text { color: #555; }
html.dark .recent-item:hover { background: rgba(255,255,255,0.04); }
html.dark .recent-title { color: #ddd; }
html.dark .recent-author { color: #666; }
html.dark .recent-progress-track { background: rgba(255,255,255,0.06); }
html.dark .stats-spinner { border-color: rgba(255,255,255,0.08); border-top-color: #10b981; }
html.dark .stats-header { border-bottom-color: rgba(255,255,255,0.06); }

/* ========== Mobile Responsive ========== */
@media (max-width: 767px) {
  .stats-modal {
    width: 100vw;
    max-width: 100vw;
    max-height: 100vh;
    border-radius: 0;
  }
  .stats-overlay {
    padding: 0;
  }
  .stats-body {
    padding: 12px 14px 16px;
  }
  .stats-header {
    padding: 14px 16px 10px;
  }
  .stats-cards {
    grid-template-columns: repeat(2, 1fr);
    gap: 8px;
  }
  .stat-card {
    padding: 10px 6px;
  }
  .heatmap-cell {
    width: 9px;
    height: 9px;
  }
  .heatmap-cell-sm {
    width: 9px;
    height: 9px;
  }
}
</style>
