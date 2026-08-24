<template>
  <Teleport to="body">
    <div v-if="visible" class="notes-popup-wrapper">
      <!-- 主笔记弹窗 -->
      <div class="notes-overlay" :class="{ 'notes-visible': showOverlay }" @click.self="handleClose">
        <div class="notes-modal notes-modal-wide">
          <!-- 头部 -->
          <div class="notes-header">
            <div class="notes-header-left">
              <div class="notes-icon-wrap">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.8">
                  <path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
              </div>
              <h2 class="notes-title">{{ t('notes.title') }}</h2>
              <span v-if="notes.length > 0" class="notes-badge">{{ notes.length }}</span>
            </div>
            <div class="notes-header-right">
              <button @click="exportNotes" class="notes-action-btn" :title="t('notes.export')">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
              </button>
              <button @click="handleClose" class="notes-close">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
          </div>

          <!-- 主体：左侧图书 + 右侧笔记列表 -->
          <div class="notes-main">
            <!-- 左侧图书目录 -->
            <div v-if="!isMobile" class="notes-sidebar">
              <!-- 全部笔记 -->
              <div
                class="book-sidebar-item"
                :class="{ active: selectedBookId === null }"
                @click="selectedBookId = null"
              >
                <div class="book-sidebar-icon all-notes-icon">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.8"><path d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/></svg>
                </div>
                <div class="book-sidebar-info">
                  <span class="book-sidebar-title">{{ t('notes.allNotes') }}</span>
                  <span class="book-sidebar-count">{{ t('notes.count', { n: notes.length }) }}</span>
                </div>
              </div>

              <div class="notes-sidebar-divider"></div>

              <!-- 图书列表 -->
              <div class="notes-sidebar-list">
                <div
                  v-for="book in booksWithNotes"
                  :key="book.id"
                  class="book-sidebar-item"
                  :class="{ active: selectedBookId === book.id }"
                  @click="selectedBookId = book.id"
                >
                  <div class="book-sidebar-cover" :class="'cv-' + ((book.id || 0) % 10 + 1)">
                    <img v-if="book.cover_url" :src="getBookCover(book)" class="book-sidebar-cover-img" @error="$event.target.style.display='none'" />
                  </div>
                  <div class="book-sidebar-info">
                    <span class="book-sidebar-title">{{ book.title }}</span>
                    <span class="book-sidebar-count">{{ t('notes.noteCount', { n: book.noteCount }) }}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- 右侧笔记内容区 -->
            <div class="notes-content">
              <!-- 移动端图书筛选下拉 -->
              <select v-if="isMobile"
                :value="selectedBookId === null ? '' : String(selectedBookId)"
                @change="selectedBookId = $event.target.value ? Number($event.target.value) : null"
                class="notes-mobile-select">
                <option value="">{{ t('notes.allNotes') }} ({{ notes.length }})</option>
                <option v-for="book in booksWithNotes" :key="book.id" :value="String(book.id)">
                  {{ book.title }} ({{ book.noteCount }})
                </option>
              </select>
              <!-- 搜索栏 -->
              <div class="notes-search-wrap">
                <svg class="notes-search-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                <input v-model="searchQuery" :placeholder="selectedBookId ? t('notes.searchInBook') : t('notes.searchAll')" class="notes-search-input" />
                <button v-if="searchQuery" @click="searchQuery = ''" class="notes-search-clear">
                  <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5"><path d="M6 18L18 6M6 6l12 12"/></svg>
                </button>
              </div>

              <!-- 内容区 -->
              <div class="notes-body">
                <div v-if="loading" class="notes-loading">
                  <div class="notes-spinner"></div>
                </div>

                <div v-else-if="filteredNotes.length === 0" class="notes-empty">
                  <div class="notes-empty-icon">
                    <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.2">
                      <path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                    </svg>
                  </div>
                  <p class="notes-empty-title">{{ emptyTextTitle }}</p>
                  <p class="notes-empty-sub">{{ emptyTextSub }}</p>
                </div>

                <!-- 笔记列表 -->
                <div v-else class="notes-list">
                  <div
                    v-for="(note, ni) in filteredNotes"
                    :key="note.id"
                    class="note-item"
                    :style="{ animationDelay: Math.min(ni * 0.03, 0.3) + 's' }"
                    @click="openNoteDetail(note)"
                  >
                    <div class="note-item-color" :style="{ background: colorMap[note.color] || colorMap.y }"></div>
                    <div class="note-item-content">
                      <div class="note-item-top">
                        <span v-if="!selectedBookId" class="note-item-book">{{ note.book_title || t('notes.unknownBook') }}</span>
                        <span class="note-item-date">{{ formatDate(note.created_at) }}</span>
                      </div>
                      <p class="note-item-quote lc-2">{{ note.text }}</p>
                      <p v-if="note.note" class="note-item-annotation lc-1">{{ note.note }}</p>
                      <div v-if="note.chapter_title" class="note-item-chapter">
                        <svg class="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>
                        {{ note.chapter_title }}
                      </div>
                    </div>
                    <div class="note-item-actions">
                      <button @click.stop="openNoteDetail(note)" class="note-action" :title="t('notes.viewDetail')">
                        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ==================== 笔记详情子弹窗 ==================== -->
      <div v-if="visible && selectedNote" class="detail-overlay" :class="{ 'detail-visible': showDetail }" @click.self="closeDetail">
        <div class="detail-modal">
          <!-- 头部 -->
          <div class="detail-header">
            <div class="detail-header-left">
              <div class="detail-color-dot" :style="{ background: colorMap[selectedNote.color] || colorMap.y }"></div>
              <span class="detail-book-name">{{ selectedNote.book_title || t('notes.unknownBook') }}</span>
            </div>
            <button @click="selectedNote = null" class="detail-close">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>

          <!-- 内容区 -->
          <div class="detail-body">
            <!-- 元信息 -->
            <div class="detail-meta">
              <span v-if="selectedNote.chapter_title" class="detail-chip">
                <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>
                {{ selectedNote.chapter_title }}
              </span>
              <span class="detail-chip detail-chip-date">
                <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
                {{ formatDate(selectedNote.created_at) }}
              </span>
            </div>

            <!-- 原文 -->
            <div class="detail-section">
              <div class="detail-section-label">
                <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 01.865-.501 48.172 48.172 0 003.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z"/></svg>
                {{ t('notes.original') }}
              </div>
              <div class="detail-quote" :style="{ borderLeftColor: colorMap[selectedNote.color] || colorMap.y }">
                {{ selectedNote.text }}
              </div>
            </div>

            <!-- 批注 -->
            <div class="detail-section">
              <div class="detail-section-label">
                <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"/></svg>
                {{ t('notes.annotation') }}
              </div>
              <!-- 查看模式 -->
              <div v-if="!editing" class="detail-annotation">
                <p v-if="selectedNote.note">{{ selectedNote.note }}</p>
                <p v-else class="detail-annotation-empty">{{ t('notes.annotationEmpty') }}</p>
              </div>
              <!-- 编辑模式 -->
              <div v-else class="detail-edit">
                <textarea
                  v-model="editText"
                  class="detail-edit-textarea"
                  :placeholder="t('notes.editPlaceholder')"
                  rows="4"
                ></textarea>
                <div class="detail-edit-colors">
                  <button
                    v-for="(color, key) in colorMap"
                    :key="key"
                    @click="editColor = key"
                    class="color-btn"
                    :class="{ active: editColor === key }"
                    :style="{ background: color }"
                  ></button>
                </div>
              </div>
            </div>
          </div>

          <!-- 底部操作栏 -->
          <div class="detail-footer">
            <template v-if="!editing">
              <button @click="jumpToOriginal" class="detail-btn detail-btn-primary">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.8"><path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/></svg>
                {{ t('notes.jumpToOriginal') }}
              </button>
              <button @click="startEdit" class="detail-btn detail-btn-secondary">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.8"><path d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"/></svg>
                {{ t('notes.edit') }}
              </button>
              <button @click="confirmDelete" class="detail-btn detail-btn-danger">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.8"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                {{ t('common.delete') }}
              </button>
            </template>
            <template v-else>
              <button @click="cancelEdit" class="detail-btn detail-btn-secondary">{{ t('common.cancel') }}</button>
              <button @click="saveEdit" class="detail-btn detail-btn-primary" :disabled="saving">
                {{ saving ? t('common.saving') : t('common.save') }}
              </button>
            </template>
          </div>
        </div>
      </div>

      <!-- Toast -->
      <div v-if="toastMsg" class="notes-toast">{{ toastMsg }}</div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { saveLocalPosition } from '@/utils/readingPosition'
import { useLocale } from '@/composables/useLocale'
import { useDevice } from '@/composables/useDevice'
const { t } = useLocale()
const { isMobile } = useDevice()

const props = defineProps({
  visible: Boolean,
})
const emit = defineEmits(['close'])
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
const selectedNote = ref(null)
const editing = ref(false)
const editText = ref('')
const editColor = ref('y')
const saving = ref(false)
const toastMsg = ref('')
let toastTimer = null

const showOverlay = ref(false)
const showDetail = ref(false)
const selectedBookId = ref(null)

watch(() => props.visible, (val) => {
  if (val) {
    showOverlay.value = false
    showDetail.value = false
    selectedNote.value = null
    editing.value = false
    selectedBookId.value = null
    loadNotes()
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        showOverlay.value = true
      })
    })
  } else {
    showOverlay.value = false
    showDetail.value = false
  }
})

function handleClose() {
  showOverlay.value = false
  showDetail.value = false
  setTimeout(() => emit('close'), 200)
}

function closeDetail() {
  showDetail.value = false
  setTimeout(() => { selectedNote.value = null }, 200)
}

const filteredNotes = computed(() => {
  const kw = searchQuery.value.trim().toLowerCase()
  let list = notes.value
  if (selectedBookId.value !== null) {
    list = list.filter(n => n.book_id === selectedBookId.value)
  }
  if (!kw) return list
  return list.filter(n =>
    (n.text || '').toLowerCase().includes(kw) ||
    (n.note || '').toLowerCase().includes(kw) ||
    (n.book_title || '').toLowerCase().includes(kw)
  )
})

// 按笔记数量分组的图书列表
const booksWithNotes = computed(() => {
  const map = new Map()
  for (const note of notes.value) {
    const bookId = note.book_id
    if (!map.has(bookId)) {
      map.set(bookId, {
        id: bookId,
        title: note.book_title || t('notes.unknownBook'),
        cover_url: note.cover_url || '',
        noteCount: 0,
      })
    }
    map.get(bookId).noteCount++
  }
  return Array.from(map.values()).sort((a, b) => b.noteCount - a.noteCount)
})

const emptyTextTitle = computed(() => {
  if (searchQuery.value) return t('notes.noMatching')
  if (selectedBookId.value !== null) return t('notes.noNotes')
  return t('notes.noNotes')
})

const emptyTextSub = computed(() => {
  if (searchQuery.value) return t('notes.tryOther')
  if (selectedBookId.value !== null) return t('notes.addInReader')
  return t('notes.emptyHint')
})

function getBookCover(book) {
  if (book.cover_url && book.cover_url.includes('doubanio')) {
    return `/api/books/${book.id}/cover`
  }
  if (book.cover_url) return book.cover_url
  return `/api/books/${book.id}/cover`
}

async function loadNotes() {
  loading.value = true
  try {
    const res = await fetch('/api/notes')
    const data = await res.json()
    if (data.code === 0) notes.value = data.data || []
  } catch (err) {
    console.error('获取笔记失败:', err)
    notes.value = []
  }
  loading.value = false
}

function openNoteDetail(note) {
  selectedNote.value = note
  editing.value = false
  showDetail.value = false
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      showDetail.value = true
    })
  })
}

function startEdit() {
  editText.value = selectedNote.value?.note || ''
  editColor.value = selectedNote.value?.color || 'y'
  editing.value = true
}

function cancelEdit() {
  editing.value = false
}

async function saveEdit() {
  if (!selectedNote.value) return
  saving.value = true
  try {
    const res = await fetch(`/api/notes/${selectedNote.value.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note_text: editText.value, color: editColor.value }),
    })
    const data = await res.json()
    if (data.code === 0) {
      // 更新本地数据
      const idx = notes.value.findIndex(n => n.id === selectedNote.value.id)
      if (idx >= 0) {
        notes.value[idx].note = editText.value
        notes.value[idx].color = editColor.value
      }
      selectedNote.value = { ...selectedNote.value, note: editText.value, color: editColor.value }
      editing.value = false
      showToast(t('notes.saved'))
    } else {
      showToast(t('notes.saveFailed'))
    }
  } catch (err) {
    console.error('保存笔记失败:', err)
    showToast(t('notes.saveFailed'))
  }
  saving.value = false
}

async function confirmDelete() {
  if (!selectedNote.value) return
  if (!confirm(t('notes.deleteConfirm'))) return
  try {
    await fetch(`/api/notes/${selectedNote.value.id}`, { method: 'DELETE' })
    notes.value = notes.value.filter(n => n.id !== selectedNote.value.id)
    selectedNote.value = null
    showToast(t('notes.deleted'))
  } catch (err) {
    console.error('删除笔记失败:', err)
    showToast(t('notes.deleteFailed'))
  }
}

function jumpToOriginal() {
  if (!selectedNote.value) return
  const note = selectedNote.value
  // 笔记的 cfi 是范围格式（如 epubcfi(/6/8!/4/10,/34/2/1:19,/36/2/1:40)）
  // rendition.display() 需要单个 CFI，提取范围的起点（第一个逗号前部分 + 闭合括号）
  if (note.cfi) {
    let cfi = note.cfi
    if (cfi.includes(',')) {
      // epubcfi(/6/8!/4/10,/34/2/1:19,/36/2/1:40) → epubcfi(/6/8!/4/10,/34/2/1:19)
      const parts = cfi.split(',')
      if (parts.length >= 2) {
        cfi = parts[0] + ',' + parts[1] + ')'
      }
    }
    saveLocalPosition(note.book_id, cfi, null)
  }
  handleClose()
  setTimeout(() => router.push({ name: 'Reader', params: { id: note.book_id } }), 200)
}

function exportNotes() {
  window.open('/api/notes/export?format=md', '_blank')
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
</script>

<style scoped>
/* ========== Overlay & Modal ========== */
/* ========== Wrapper ========== */
.notes-popup-wrapper {
  position: fixed;
  inset: 0;
  z-index: 100;
  pointer-events: none;
}

.notes-overlay {
  position: fixed;
  inset: 0;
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

.notes-overlay.notes-visible {
  opacity: 1;
  pointer-events: auto;
}

.notes-modal {
  width: 560px;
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

.notes-modal.notes-modal-wide {
  width: 780px;
}

.notes-overlay.notes-visible .notes-modal {
  transform: scale(1) translateY(0);
  opacity: 1;
}

/* ========== Main Layout ========== */
.notes-main {
  display: flex;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

/* ========== Sidebar ========== */
.notes-sidebar {
  width: 200px;
  flex-shrink: 0;
  border-right: 1px solid rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  padding: 10px 0;
}
.notes-sidebar::-webkit-scrollbar { width: 3px; }
.notes-sidebar::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.08); border-radius: 2px; }

.notes-sidebar-divider {
  height: 1px;
  margin: 8px 12px;
  background: rgba(0, 0, 0, 0.05);
}

.book-sidebar-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  cursor: pointer;
  transition: all 0.15s;
  border-left: 2px solid transparent;
}

.book-sidebar-item:hover {
  background: rgba(0, 0, 0, 0.03);
}

.book-sidebar-item.active {
  background: rgba(245, 158, 11, 0.06);
  border-left-color: #f59e0b;
}

.book-sidebar-icon {
  width: 28px;
  height: 36px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: rgba(245, 158, 11, 0.1);
  color: #f59e0b;
}

.all-notes-icon {
  border-radius: 6px;
}

.book-sidebar-cover {
  width: 28px;
  height: 38px;
  border-radius: 3px;
  overflow: hidden;
  flex-shrink: 0;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.book-sidebar-cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.book-sidebar-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.book-sidebar-title {
  font-size: 11px;
  font-weight: 500;
  color: #444;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.3;
}

.book-sidebar-item.active .book-sidebar-title {
  color: #d97706;
  font-weight: 600;
}

.book-sidebar-count {
  font-size: 9px;
  color: #bbb;
}

.book-sidebar-item.active .book-sidebar-count {
  color: #f59e0b;
}

/* ========== Content ========== */
.notes-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 12px 16px 16px;
}

.notes-content .notes-search-wrap {
  margin: 0 0 10px 0;
  flex-shrink: 0;
}

/* 移动端图书筛选下拉 */
.notes-mobile-select {
  width: 100%;
  margin-bottom: 8px;
  padding: 8px 12px;
  font-size: 13px;
  border-radius: 10px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: #ffffff;
  color: #333;
  outline: none;
  flex-shrink: 0;
  appearance: none;
  -webkit-appearance: none;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}
.notes-mobile-select:focus { border-color: #f59e0b; }

/* ========== Detail Sub-popup ========== */
.detail-overlay {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.3);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  opacity: 0;
  transition: opacity 0.2s ease;
  pointer-events: none;
  z-index: 110;
}

.detail-overlay.detail-visible {
  opacity: 1;
  pointer-events: auto;
}

.detail-modal {
  transform: scale(0.94) translateY(8px);
  opacity: 0;
  transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}

.detail-overlay.detail-visible .detail-modal {
  transform: scale(1) translateY(0);
  opacity: 1;
}

/* ========== Header ========== */
.notes-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 20px 12px;
  flex-shrink: 0;
}

.notes-header-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.notes-header-right {
  display: flex;
  align-items: center;
  gap: 4px;
}

.notes-icon-wrap {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(245, 158, 11, 0.1);
  color: #f59e0b;
}

.notes-title {
  font-size: 15px;
  font-weight: 600;
  color: #1a1a1a;
}

.notes-badge {
  font-size: 10px;
  font-weight: 600;
  color: #999;
  background: rgba(0, 0, 0, 0.04);
  padding: 2px 8px;
  border-radius: 999px;
}

.notes-action-btn {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: #999;
  cursor: pointer;
  transition: all 0.15s;
}
.notes-action-btn:hover { background: rgba(0,0,0,0.05); color: #555; }

.notes-close {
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
.notes-close:hover { background: rgba(0,0,0,0.05); color: #666; }

/* ========== Search ========== */
.notes-search-wrap {
  position: relative;
  flex-shrink: 0;
}

.notes-search-icon {
  position: absolute;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  width: 14px;
  height: 14px;
  color: #c0c0c0;
  pointer-events: none;
}

.notes-search-input {
  width: 100%;
  padding: 8px 32px 8px 32px;
  font-size: 12px;
  border-radius: 10px;
  border: none;
  outline: none;
  background: rgba(0, 0, 0, 0.03);
  color: #333;
  transition: background 0.15s;
}
.notes-search-input::placeholder { color: #c0c0c0; }
.notes-search-input:focus { background: rgba(0, 0, 0, 0.05); }

.notes-search-clear {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  padding: 2px;
  border: none;
  background: none;
  color: #c0c0c0;
  cursor: pointer;
  border-radius: 4px;
}
.notes-search-clear:hover { color: #999; background: rgba(0,0,0,0.05); }

/* ========== Body ========== */
.notes-body {
  flex: 1;
  overflow-y: auto;
}
.notes-body::-webkit-scrollbar { width: 4px; }
.notes-body::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.08); border-radius: 2px; }

.notes-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 60px 0;
}

.notes-spinner {
  width: 22px;
  height: 22px;
  border: 2px solid rgba(0,0,0,0.06);
  border-top-color: #f59e0b;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.notes-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 50px 0;
  gap: 10px;
}

.notes-empty-icon {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(245, 158, 11, 0.08);
  color: #f59e0b;
}

.notes-empty-title {
  font-size: 13px;
  font-weight: 500;
  color: #888;
}

.notes-empty-sub {
  font-size: 11px;
  color: #bbb;
}

/* ========== Note List ========== */
.notes-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.note-item {
  display: flex;
  gap: 10px;
  padding: 12px;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.015);
  cursor: pointer;
  transition: all 0.2s;
  animation: noteItemEnter 0.3s ease both;
  position: relative;
  overflow: hidden;
}

@keyframes noteItemEnter {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

.note-item:hover {
  background: rgba(0, 0, 0, 0.03);
  transform: translateX(2px);
}

.note-item-color {
  width: 3px;
  border-radius: 2px;
  flex-shrink: 0;
  align-self: stretch;
}

.note-item-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.note-item-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.note-item-book {
  font-size: 11px;
  font-weight: 600;
  color: #555;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.note-item-date {
  font-size: 9px;
  color: #c0c0c0;
  flex-shrink: 0;
}

.note-item-quote {
  font-size: 12px;
  line-height: 1.6;
  color: #444;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.note-item-annotation {
  font-size: 11px;
  line-height: 1.5;
  color: #999;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-style: italic;
}

.note-item-chapter {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 9px;
  color: #bbb;
}

.note-item-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  opacity: 0;
  transition: opacity 0.15s;
}
.note-item:hover .note-item-actions { opacity: 1; }

.note-action {
  width: 28px;
  height: 28px;
  border-radius: 7px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: #c0c0c0;
  cursor: pointer;
  transition: all 0.15s;
}
.note-action:hover { background: rgba(0,0,0,0.05); color: #555; }

/* ========== Detail Sub-popup ========== */
.detail-overlay {
  position: fixed;
  inset: 0;
  z-index: 110;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.3);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.detail-modal {
  width: 440px;
  max-width: 90vw;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border-radius: 16px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);
  overflow: hidden;
  animation: detailEnter 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes detailEnter {
  from { opacity: 0; transform: scale(0.94) translateY(8px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}

.detail-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 18px 12px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.04);
  flex-shrink: 0;
}

.detail-header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.detail-color-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.detail-book-name {
  font-size: 13px;
  font-weight: 600;
  color: #333;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.detail-close {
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
  flex-shrink: 0;
}
.detail-close:hover { background: rgba(0,0,0,0.05); color: #666; }

.detail-body {
  flex: 1;
  overflow-y: auto;
  padding: 14px 18px;
}
.detail-body::-webkit-scrollbar { width: 4px; }
.detail-body::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.08); border-radius: 2px; }

.detail-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 14px;
}

.detail-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 10px;
  color: #888;
  background: rgba(0, 0, 0, 0.03);
}

.detail-chip-date { color: #aaa; }

.detail-section {
  margin-bottom: 14px;
}
.detail-section:last-child { margin-bottom: 0; }

.detail-section-label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  font-weight: 600;
  color: #aaa;
  margin-bottom: 6px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.detail-quote {
  font-size: 13px;
  line-height: 1.75;
  color: #444;
  padding: 10px 14px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.02);
  border-left: 3px solid #f59e0b;
}

.detail-annotation {
  font-size: 13px;
  line-height: 1.7;
  color: #666;
  padding: 10px 14px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.015);
}

.detail-annotation-empty {
  color: #ccc;
  font-style: italic;
}

/* Edit mode */
.detail-edit {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.detail-edit-textarea {
  width: 100%;
  padding: 10px 14px;
  font-size: 13px;
  line-height: 1.7;
  color: #444;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.015);
  outline: none;
  resize: vertical;
  min-height: 80px;
  font-family: inherit;
  transition: border-color 0.15s;
}
.detail-edit-textarea:focus { border-color: #10b981; background: #fff; }
.detail-edit-textarea::placeholder { color: #ccc; }

.detail-edit-colors {
  display: flex;
  gap: 8px;
  align-items: center;
}

.color-btn {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2px solid transparent;
  cursor: pointer;
  transition: all 0.15s;
  padding: 0;
}
.color-btn:hover { transform: scale(1.15); }
.color-btn.active {
  border-color: #fff;
  box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.2);
  transform: scale(1.1);
}

/* Footer */
.detail-footer {
  display: flex;
  gap: 8px;
  padding: 12px 18px;
  border-top: 1px solid rgba(0, 0, 0, 0.04);
  flex-shrink: 0;
}

.detail-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 8px 14px;
  border-radius: 9px;
  font-size: 12px;
  font-weight: 500;
  border: none;
  cursor: pointer;
  transition: all 0.15s;
  white-space: nowrap;
}

.detail-btn:disabled { opacity: 0.5; cursor: not-allowed; }

.detail-btn-primary {
  flex: 1;
  background: linear-gradient(135deg, #34d399, #10b981);
  color: #fff;
  justify-content: center;
}
.detail-btn-primary:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(16,185,129,0.3); }

.detail-btn-secondary {
  background: rgba(0, 0, 0, 0.04);
  color: #666;
  justify-content: center;
}
.detail-btn-secondary:hover { background: rgba(0, 0, 0, 0.08); }

.detail-btn-danger {
  background: rgba(239, 68, 68, 0.08);
  color: #ef4444;
  justify-content: center;
}
.detail-btn-danger:hover { background: rgba(239, 68, 68, 0.15); }

/* ========== Toast ========== */
.notes-toast {
  position: fixed;
  top: 24px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 200;
  padding: 8px 20px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 500;
  background: #1a1a1a;
  color: #fff;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
  animation: toastIn 0.25s ease;
}

@keyframes toastIn {
  from { opacity: 0; transform: translate(-50%, -8px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}

.toast-enter-active, .toast-leave-active { transition: all 0.25s ease; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translate(-50%, -8px); }

/* ========== Dark Mode ========== */
html.dark .notes-modal { background: #1a1a1a; box-shadow: 0 20px 60px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.06); }
html.dark .notes-title { color: #e5e5e5; }
html.dark .notes-badge { background: rgba(255,255,255,0.06); color: #888; }
html.dark .notes-action-btn { color: #666; }
html.dark .notes-action-btn:hover { background: rgba(255,255,255,0.06); color: #aaa; }
html.dark .notes-close { color: #555; }
html.dark .notes-close:hover { background: rgba(255,255,255,0.06); color: #aaa; }
html.dark .notes-search-input { background: rgba(255,255,255,0.06); color: #ddd; }
html.dark .notes-search-input::placeholder { color: #555; }
html.dark .notes-body::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.08); }
html.dark .notes-sidebar { border-right-color: rgba(255,255,255,0.06); }
html.dark .notes-sidebar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.06); }
html.dark .notes-sidebar-divider { background: rgba(255,255,255,0.06); }
html.dark .book-sidebar-item:hover { background: rgba(255,255,255,0.04); }
html.dark .book-sidebar-item.active { background: rgba(245, 158, 11, 0.1); }
html.dark .book-sidebar-title { color: #ccc; }
html.dark .book-sidebar-item.active .book-sidebar-title { color: #f59e0b; }
html.dark .book-sidebar-count { color: #666; }
html.dark .book-sidebar-item.active .book-sidebar-count { color: #f59e0b; }
html.dark .notes-spinner { border-color: rgba(255,255,255,0.08); border-top-color: #f59e0b; }
html.dark .notes-empty-title { color: #888; }
html.dark .notes-empty-sub { color: #555; }
html.dark .note-item { background: rgba(255,255,255,0.02); }
html.dark .note-item:hover { background: rgba(255,255,255,0.05); }
html.dark .note-item-book { color: #ccc; }
html.dark .note-item-quote { color: #ddd; }
html.dark .note-item-annotation { color: #888; }
html.dark .note-item-chapter { color: #555; }
html.dark .note-action { color: #555; }
html.dark .note-action:hover { background: rgba(255,255,255,0.06); color: #aaa; }

html.dark .detail-modal { background: #1a1a1a; box-shadow: 0 20px 60px rgba(0,0,0,0.6); }
html.dark .detail-header { border-bottom-color: rgba(255,255,255,0.06); }
html.dark .detail-book-name { color: #e5e5e5; }
html.dark .detail-close { color: #555; }
html.dark .detail-close:hover { background: rgba(255,255,255,0.06); color: #aaa; }
html.dark .detail-body::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.08); }
html.dark .detail-chip { background: rgba(255,255,255,0.06); color: #aaa; }
html.dark .detail-chip-date { color: #666; }
html.dark .detail-section-label { color: #666; }
html.dark .detail-quote { background: rgba(255,255,255,0.03); color: #ddd; }
html.dark .detail-annotation { background: rgba(255,255,255,0.02); color: #ccc; }
html.dark .detail-annotation-empty { color: #555; }
html.dark .detail-edit-textarea { background: rgba(255,255,255,0.03); color: #ddd; border-color: rgba(255,255,255,0.08); }
html.dark .detail-edit-textarea:focus { background: rgba(255,255,255,0.06); border-color: #10b981; }
html.dark .detail-edit-textarea::placeholder { color: #555; }
html.dark .detail-footer { border-top-color: rgba(255,255,255,0.06); }
html.dark .detail-btn-secondary { background: rgba(255,255,255,0.06); color: #ccc; }
html.dark .detail-btn-secondary:hover { background: rgba(255,255,255,0.1); }
html.dark .color-btn.active { border-color: #1a1a1a; box-shadow: 0 0 0 2px rgba(255,255,255,0.3); }
html.dark .notes-toast { background: #e5e5e5; color: #1a1a1a; }
html.dark .notes-mobile-select {
  background: rgba(255, 255, 255, 0.06);
  color: #ddd;
  border-color: rgba(255, 255, 255, 0.08);
}
html.dark .notes-mobile-select:focus { border-color: #f59e0b; }

/* ========== Mobile Responsive ========== */
@media (max-width: 767px) {
  .notes-modal.notes-modal-wide {
    width: 100vw;
    max-width: 100vw;
    max-height: 100vh;
    border-radius: 0;
  }
  .notes-overlay {
    padding: 0;
  }
  .detail-modal {
    width: 100vw;
    max-width: 100vw;
    max-height: 100vh;
    border-radius: 0;
  }
  .note-item {
    padding: 10px 8px;
  }
  .notes-content {
    padding: 10px 12px 12px;
  }
}
</style>
