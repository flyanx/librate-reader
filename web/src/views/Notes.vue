<template>
  <div class="notes-root">
    <!-- ==================== 左侧书籍列表 ==================== -->
    <aside class="aside-rail">
      <div class="aside-header">
        <button @click="router.back()" class="back-btn">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M15 19l-7-7 7-7"/></svg>
        </button>
        <span class="aside-title">我的笔记</span>
        <span v-if="totalCount > 0" class="aside-badge">{{ totalCount }}</span>
        <button @click="exportNotes" class="ml-auto p-1.5 rounded-md hover:bg-gray-100 text-gray-400 hover:text-gray-600 tr" title="导出笔记">
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
        </button>
      </div>

      <!-- 搜索 -->
      <div class="aside-search-wrap">
        <svg class="aside-search-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
        <input
          v-model="searchQuery"
          placeholder="搜索..."
          class="aside-search"
        />
        <button v-if="searchQuery" @click="searchQuery = ''" class="aside-clear">
          <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5"><path d="M6 18L18 6M6 6l12 12"/></svg>
        </button>
      </div>

      <!-- 书籍列表 -->
      <div class="aside-list">
        <button
          v-for="group in filteredBookList"
          :key="group.book_id"
          @click="activeBookId = group.book_id"
          class="book-item"
          :class="{ active: activeBookId === group.book_id }"
        >
          <img
            v-if="group.cover_url"
            :src="group.cover_url.includes('doubanio') ? '/api/books/' + group.book_id + '/cover' : group.cover_url"
            class="book-item-cover"
            loading="lazy"
            @error="handleCoverError($event)"
          />
          <div v-else class="book-item-icon">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
              <path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>
            </svg>
          </div>
          <div class="book-item-info">
            <span class="book-item-name">{{ group.book_title || '未知书籍' }}</span>
            <span class="book-item-count">{{ group.notes.length }} 条</span>
          </div>
        </button>
      </div>
    </aside>

    <!-- ==================== 右侧笔记内容 ==================== -->
    <main class="notes-main">
      <!-- 加载 -->
      <div v-if="loading" class="notes-center">
        <div class="spinner"></div>
        <span class="notes-hint">加载中</span>
      </div>

      <!-- 空状态 -->
      <div v-else-if="currentNotes.length === 0" class="notes-center">
        <div class="empty-icon">
          <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.2">
            <path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
          </svg>
        </div>
        <p class="empty-title">{{ searchQuery ? '没有匹配的笔记' : '还没有笔记' }}</p>
        <p class="empty-sub">{{ searchQuery ? '试试其他关键词' : '在阅读时选中文字即可添加笔记' }}</p>
      </div>

      <!-- 笔记列表 -->
      <div v-else class="notes-scroll">
        <!-- 当前书籍标题栏 -->
        <div v-if="activeBookGroup" class="book-header">
          <img
            v-if="activeBookGroup.cover_url"
            :src="activeBookGroup.cover_url.includes('doubanio') ? '/api/books/' + activeBookGroup.book_id + '/cover' : activeBookGroup.cover_url"
            class="book-header-cover"
            loading="lazy"
            @error="handleCoverError($event)"
          />
          <div v-else class="book-header-placeholder">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.2">
              <path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>
            </svg>
          </div>
          <div class="book-header-info">
            <span class="book-header-title">{{ activeBookGroup.book_title || '未知书籍' }}</span>
            <span class="book-header-meta">{{ activeBookGroup.notes.length }} 条笔记</span>
          </div>
          <button @click="openBookReader(activeBookId)" class="book-header-action" title="打开阅读">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
              <path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>
            </svg>
            <span>阅读</span>
          </button>
        </div>

        <!-- 笔记卡片 -->
        <div class="note-list">
          <div
            v-for="(note, ni) in currentNotes"
            :key="note.id"
            class="note-entry"
            :style="{ animationDelay: ni * 0.03 + 's' }"
          >
            <div class="note-card" @click="openBookReader(note.book_id)">
              <!-- 色条 -->
              <div class="note-color-bar" :style="{ background: colorMap[note.color] || '#fbbf24' }"></div>
              <div class="note-body">
                <!-- 顶栏 -->
                <div class="note-top">
                  <div class="note-meta">
                    <span class="note-dot" :style="{ background: colorMap[note.color] || '#fbbf24' }"></span>
                    <span class="note-date">{{ formatDate(note.created_at) }}</span>
                    <span v-if="note.chapter_title" class="note-chapter">{{ note.chapter_title }}</span>
                  </div>
                  <button @click.stop="confirmDelete(note)" class="note-delete" title="删除">
                    <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
                      <path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                    </svg>
                  </button>
                </div>
                <!-- 原文 -->
                <div class="note-quote">
                  <span class="note-quote-text">&ldquo;{{ note.text }}&rdquo;</span>
                </div>
                <!-- 批注 -->
                <div v-if="note.note" class="note-annotation">
                  <p>{{ note.note }}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>

    <!-- Toast -->
    <Teleport to="body">
      <div v-if="toastMsg" class="toast-bar">{{ toastMsg }}</div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

const colorMap = {
  y: '#f59e0b',
  g: '#10b981',
  b: '#3b82f6',
  r: '#ef4444',
  o: '#f97316',
  p: '#8b5cf6',
}

const notes = ref([])
const loading = ref(false)
const searchQuery = ref('')
const activeBookId = ref(null)
const toastMsg = ref('')
let toastTimer = null

const totalCount = computed(() => notes.value.length)

// 按书籍分组
const groupedNotes = computed(() => {
  const map = new Map()
  for (const note of notes.value) {
    const bookId = note.book_id
    if (!map.has(bookId)) {
      map.set(bookId, {
        book_id: bookId,
        book_title: note.book_title || '未知书籍',
        cover_url: note.cover_url || '',
        notes: [],
      })
    }
    map.get(bookId).notes.push(note)
  }
  return Array.from(map.values())
})

// 左侧书籍列表（带搜索过滤）
const filteredBookList = computed(() => {
  const kw = searchQuery.value.trim().toLowerCase()
  if (!kw) return groupedNotes.value
  return groupedNotes.value
    .map((g) => ({
      ...g,
      notes: g.notes.filter(
        (n) =>
          (n.text || '').toLowerCase().includes(kw) ||
          (n.note || '').toLowerCase().includes(kw) ||
          (g.book_title || '').toLowerCase().includes(kw)
      ),
    }))
    .filter((g) => g.notes.length > 0)
})

// 当前选中的笔记列表
const currentNotes = computed(() => {
  if (!activeBookId.value) return []
  const group = groupedNotes.value.find((g) => g.book_id === activeBookId.value)
  if (!group) return []
  const kw = searchQuery.value.trim().toLowerCase()
  if (!kw) return group.notes
  return group.notes.filter(
    (n) =>
      (n.text || '').toLowerCase().includes(kw) ||
      (n.note || '').toLowerCase().includes(kw)
  )
})

// 当前选中书籍的分组信息（用于头部显示）
const activeBookGroup = computed(() => {
  if (activeBookId.value === null) return null
  return groupedNotes.value.find((g) => g.book_id === activeBookId.value) || null
})

onMounted(() => { loadNotes() })

async function loadNotes() {
  loading.value = true
  try {
    const res = await fetch('/api/notes')
    const data = await res.json()
    if (data.code === 0) {
      notes.value = data.data || []
      // 自动选中第一本书
      if (!activeBookId.value && groupedNotes.value.length > 0) {
        activeBookId.value = groupedNotes.value[0].book_id
      }
    }
  } catch (err) {
    console.error('获取笔记失败:', err)
    notes.value = []
  } finally {
    loading.value = false
  }
}

function openBookReader(bookId) {
  if (!bookId) return
  router.push({ name: 'Reader', params: { id: bookId } })
}

function handleCoverError(e) {
  e.target.style.display = 'none'
}

async function confirmDelete(note) {
  if (!confirm('确定删除这条笔记吗？')) return
  try {
    await fetch('/api/notes/' + note.id, { method: 'DELETE' })
    notes.value = notes.value.filter((n) => n.id !== note.id)
    showToast('笔记已删除')
  } catch (err) {
    console.error('删除笔记失败:', err)
    showToast('删除失败')
  }
}

function formatDate(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function showToast(msg) {
  if (toastTimer) clearTimeout(toastTimer)
  toastMsg.value = msg
  toastTimer = setTimeout(() => { toastMsg.value = ''; toastTimer = null }, 2000)
}

function exportNotes() {
  const url = activeBookId.value
    ? `/api/notes/export?book_id=${activeBookId.value}&format=md`
    : '/api/notes/export?format=md'
  window.open(url, '_blank')
}
</script>

<style scoped>
.notes-root {
  display: flex;
  height: 100vh;
  overflow: hidden;
  font-family: 'Noto Sans SC', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  background: #f3f2ed;
  color: #2c2c2c;
}

/* ========== 左侧书脊 ========== */
.aside-rail {
  width: 240px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: #faf9f5;
  border-right: 1px solid rgba(0,0,0,0.06);
}

.aside-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 16px 16px 12px;
}

.back-btn {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #6b6b5a;
  background: transparent;
  border: none;
  cursor: pointer;
  transition: background 0.15s;
}
.back-btn:hover { background: rgba(0,0,0,0.05); }

.aside-title {
  font-size: 14px;
  font-weight: 600;
  color: #2c2c2c;
  flex: 1;
}

.aside-badge {
  font-size: 10px;
  font-weight: 500;
  color: #8b8b7a;
  background: rgba(0,0,0,0.04);
  padding: 2px 8px;
  border-radius: 999px;
}

.aside-search-wrap {
  position: relative;
  margin: 0 12px 10px;
}

.aside-search-icon {
  position: absolute;
  left: 9px;
  top: 50%;
  transform: translateY(-50%);
  width: 13px;
  height: 13px;
  color: #c0bfb6;
  pointer-events: none;
}

.aside-search {
  width: 100%;
  padding: 6px 28px 6px 30px;
  font-size: 12px;
  border-radius: 8px;
  border: none;
  outline: none;
  background: rgba(0,0,0,0.04);
  color: #2c2c2c;
  transition: background 0.15s;
}
.aside-search::placeholder { color: #c0bfb6; }
.aside-search:focus { background: rgba(0,0,0,0.06); }

.aside-clear {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  padding: 2px;
  border: none;
  background: none;
  color: #c0bfb6;
  cursor: pointer;
  border-radius: 4px;
}
.aside-clear:hover { color: #8b8b7a; background: rgba(0,0,0,0.06); }

.aside-list {
  flex: 1;
  overflow-y: auto;
  padding: 0 8px 12px;
}

.aside-list::-webkit-scrollbar { width: 3px; }
.aside-list::-webkit-scrollbar-track { background: transparent; }
.aside-list::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.08); border-radius: 2px; }

.book-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px;
  border-radius: 10px;
  border: none;
  background: transparent;
  cursor: pointer;
  text-align: left;
  transition: background 0.15s;
  margin-bottom: 2px;
}

.book-item:hover { background: rgba(0,0,0,0.04); }
.book-item.active { background: rgba(16,185,129,0.08); }

.book-item-cover {
  width: 32px;
  height: 44px;
  object-fit: cover;
  border-radius: 4px;
  flex-shrink: 0;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
}

.book-item-icon {
  width: 32px;
  height: 44px;
  border-radius: 4px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0,0,0,0.04);
  color: #b0afa6;
}

.book-item-icon.all-icon {
  background: rgba(16,185,129,0.08);
  color: #10b981;
}

.book-item-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.book-item-name {
  font-size: 12px;
  font-weight: 500;
  color: #2c2c2c;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.book-item-count {
  font-size: 10px;
  color: #b0afa6;
}

/* ========== 右侧主内容 ========== */
.notes-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  position: relative;
}

.notes-center {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.notes-hint {
  font-size: 12px;
  color: #b0afa6;
}

.spinner {
  width: 20px;
  height: 20px;
  border: 2px solid rgba(0,0,0,0.06);
  border-top-color: #b0afa6;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.empty-icon {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(16,185,129,0.06);
  color: #10b981;
}

.empty-title {
  font-size: 13px;
  font-weight: 500;
  color: #6b6b5a;
}

.empty-sub {
  font-size: 11px;
  color: #b0afa6;
}

/* 可滚动区域 */
.notes-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 24px 32px 32px;
}

.notes-scroll::-webkit-scrollbar { width: 5px; }
.notes-scroll::-webkit-scrollbar-track { background: transparent; }
.notes-scroll::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.06); border-radius: 3px; }
.notes-scroll::-webkit-scrollbar-thumb:hover { background: rgba(0,0,0,0.12); }

/* 书籍头部 */
.book-header {
  display: flex;
  align-items: center;
  gap: 14px;
  padding-bottom: 20px;
  margin-bottom: 20px;
  border-bottom: 1px solid rgba(0,0,0,0.06);
  animation: fadeSlideIn 0.3s ease both;
}

.book-header-cover {
  width: 44px;
  height: 60px;
  object-fit: cover;
  border-radius: 6px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
  flex-shrink: 0;
}

.book-header-placeholder {
  width: 44px;
  height: 60px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0,0,0,0.04);
  color: #c0bfb6;
  flex-shrink: 0;
}

.book-header-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.book-header-title {
  font-size: 16px;
  font-weight: 600;
  color: #2c2c2c;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.book-header-meta {
  font-size: 11px;
  color: #b0afa6;
}

.book-header-action {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 6px 14px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 500;
  color: #10b981;
  background: rgba(16,185,129,0.08);
  border: none;
  cursor: pointer;
  transition: background 0.15s;
  flex-shrink: 0;
}
.book-header-action:hover { background: rgba(16,185,129,0.14); }

/* 笔记列表 */
.note-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.note-entry {
  animation: fadeSlideIn 0.3s ease both;
}

@keyframes fadeSlideIn {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}

.note-card {
  background: #fff;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid rgba(0,0,0,0.05);
  cursor: pointer;
  transition: box-shadow 0.2s, transform 0.2s;
}

.note-card:hover {
  box-shadow: 0 4px 16px rgba(0,0,0,0.05);
  transform: translateY(-1px);
}

.note-color-bar {
  height: 3px;
  width: 100%;
}

.note-body {
  padding: 14px 16px;
}

.note-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.note-meta {
  display: flex;
  align-items: center;
  gap: 6px;
}

.note-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}

.note-date {
  font-size: 10px;
  color: #c0bfb6;
}

.note-chapter {
  font-size: 10px;
  color: #b0afa6;
  max-width: 200px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.note-delete {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: #d4d4cc;
  cursor: pointer;
  opacity: 0;
  transition: all 0.15s;
}
.note-card:hover .note-delete { opacity: 1; }
.note-delete:hover { background: rgba(239,68,68,0.06); color: #ef4444; }

.note-quote {
  margin-bottom: 8px;
}

.note-quote-text {
  font-size: 12px;
  line-height: 1.75;
  color: #5a5a4a;
  display: inline;
  background: rgba(0,0,0,0.025);
  padding: 2px 6px;
  border-radius: 4px;
  border: 1px solid rgba(0,0,0,0.03);
}

.note-annotation {
  padding-top: 10px;
  border-top: 1px solid rgba(0,0,0,0.04);
}

.note-annotation p {
  font-size: 11px;
  line-height: 1.65;
  color: #8b8b7a;
}

/* Toast */
.toast-bar {
  position: fixed;
  top: 20px;
  left: 50%;
  transform: translateX(-50%);
  padding: 8px 20px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 500;
  background: #2c2c2c;
  color: #f3f2ed;
  box-shadow: 0 4px 16px rgba(0,0,0,0.15);
  z-index: 100;
  animation: toastIn 0.25s ease both;
}
@keyframes toastIn {
  from { opacity: 0; transform: translate(-50%, -6px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}

/* ========== 深色模式覆盖（全局手动开关 html.dark） ========== */
html.dark .notes-root { background: #0f0f0f; color: #d4d4d4; }
html.dark .aside-rail { background: #161616; border-right-color: rgba(255,255,255,0.06); }
html.dark .aside-title { color: #e5e5e5; }
html.dark .back-btn { color: #b0b0b0; }
html.dark .back-btn:hover { background: rgba(255,255,255,0.06); }
html.dark .aside-search { background: rgba(255,255,255,0.06); color: #d4d4d4; }
html.dark .aside-search::placeholder { color: #6b6b6b; }
html.dark .note-card { background: #1a1a1a; border-color: rgba(255,255,255,0.07); }
html.dark .note-card:hover { box-shadow: 0 4px 16px rgba(0,0,0,0.5); }
html.dark .book-header-action:hover { background: rgba(16,185,129,0.22); }
/* 书名/标题/正文等显式深色文本翻为浅色 */
html.dark .notes-root [class*="title"],
html.dark .notes-root [class*="name"],
html.dark .notes-root [class*="text"],
html.dark .notes-root [class*="content"] { color: #e0e0e0; }
</style>