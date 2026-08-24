<template>
  <div class="af dark:bg-[#0f0f0f] dark:text-gray-200" style="height: 100%; display: flex; flex-direction: column;">

    <!-- ==================== 顶部导航栏 ==================== -->
    <header
      class="flex items-center gap-2 px-4 md:px-6 h-11 shrink-0 border-b bg-white dark:bg-[#1a1a1a] dark:border-gray-800"
      style="border-color: rgba(0, 0, 0, 0.06); padding-top: env(safe-area-inset-top);"
    >
      <button @click="goBack" class="p-1 rounded-md hover:bg-gray-100 tr">
        <svg class="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
          <path d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <span class="text-[14px] font-semibold text-gray-800">{{ t('settings.title') }}</span>
    </header>

    <!-- ==================== 设置内容区域（可滚动） ==================== -->
    <div class="flex-1 overflow-y-auto px-4 md:px-6 py-4 min-h-0">

      <!-- ========== 分组1：书籍管理 ========== -->
      <div class="mb-5">
        <h2 class="text-[10px] font-bold text-gray-300 uppercase tracking-widest mb-3 px-1">{{ t('settings.bookManagement') }}</h2>

        <!-- 书籍目录路径 -->
        <section class="mb-4">
          <h3 class="text-[12px] font-semibold text-gray-700 mb-2">{{ t('settings.bookPath') }}</h3>
          <div class="flex items-center gap-2">
            <input
              v-model="form.bookPath"
              placeholder="例如：/data/books"
              class="flex-1 px-3 py-2 bg-gray-50 rounded-lg text-[12px] text-gray-700 placeholder-gray-300 border border-transparent focus:outline-none focus:border-gray-200 tr"
            />
          </div>
          <p class="text-[10px] text-gray-400 mt-1">
            {{ t('settings.bookPathHint') }}
          </p>
        </section>

        <!-- 预扫描与维护 -->
        <section class="mb-4">
          <h3 class="text-[12px] font-semibold text-gray-700 mb-2">{{ t('settings.scanMaintenance') }}</h3>
          <div class="flex items-center gap-2 flex-wrap">
            <button
              @click="handleScan"
              :disabled="scanning"
              class="px-4 py-2 text-[12px] text-white bg-gray-800 rounded-lg hover:bg-gray-700 tr disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span v-if="scanning">{{ t('settings.scanning') }}</span>
              <span v-else>{{ t('settings.scanBooks') }}</span>
            </button>
            <button
              @click="handleMigratePaths"
              :disabled="migrating"
              class="px-4 py-2 text-[12px] text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 tr disabled:opacity-40 disabled:cursor-not-allowed border border-gray-200"
            >
              <span v-if="migrating">{{ t('settings.fixing') }}</span>
              <span v-else>{{ t('settings.fixPaths') }}</span>
            </button>
            <button
              @click="handlePrecacheCovers(false)"
              :disabled="precaching"
              class="px-4 py-2 text-[12px] text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 tr disabled:opacity-40 disabled:cursor-not-allowed border border-gray-200"
            >
              <span v-if="precaching">{{ t('settings.precaching') }}</span>
              <span v-else>{{ t('settings.precacheCovers') }}</span>
            </button>
            <button
              @click="handlePrecacheCovers(true)"
              :disabled="precaching"
              class="px-4 py-2 text-[12px] text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 tr disabled:opacity-40 disabled:cursor-not-allowed border border-gray-200"
            >
              <span v-if="precaching">{{ t('settings.rebuilding') }}</span>
              <span v-else>{{ t('settings.rebuildCovers') }}</span>
            </button>
          </div>
          <p class="text-[10px] text-gray-400 mt-1">
            {{ t('settings.scanHint') }}
          </p>
          <p v-if="scanResult" class="text-[10px] mt-1.5 px-2 py-1.5 rounded-lg" :class="scanSuccess ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'">
            {{ scanResult }}
          </p>
          <p v-if="migrateResult" class="text-[10px] mt-1.5 px-2 py-1.5 rounded-lg" :class="migrateCount === 0 ? 'bg-gray-100 text-gray-500' : 'bg-blue-50 text-blue-700'">
            {{ migrateResult }}
          </p>
          <p v-if="precacheResult" class="text-[10px] mt-1.5 px-2 py-1.5 rounded-lg" :class="precacheSuccess ? 'bg-blue-50 text-blue-700' : 'bg-red-50 text-red-600'">
            {{ precacheResult }}
          </p>
        </section>
      </div>

      <!-- ========== 分组2：豆瓣刮削 ========== -->
      <div class="mb-5">
        <h2 class="text-[10px] font-bold text-gray-300 uppercase tracking-widest mb-3 px-1">{{ t('settings.douban') }}</h2>

        <section class="mb-4">
          <div class="flex items-center gap-2 mb-2">
            <h3 class="text-[12px] font-semibold text-gray-700">{{ t('settings.doubanApi') }}</h3>
            <span
              class="inline-flex items-center gap-1 px-1.5 py-[1px] rounded-full text-[9px] font-medium"
              :class="health.douban.ok ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'"
            >
              <span class="w-1.5 h-1.5 rounded-full" :class="health.douban.ok ? 'bg-emerald-400' : 'bg-red-400'"></span>
              {{ health.douban.ok ? t('common.online') : t('common.offline') }}
              <span v-if="health.douban.ok" class="opacity-60">{{ health.douban.latency }}ms</span>
            </span>
            <button @click="checkHealth" class="ml-auto text-[10px] text-gray-400 hover:text-gray-600">{{ t('settings.recheck') }}</button>
          </div>
          <p v-if="!health.douban.ok && health.douban.error" class="text-[10px] text-red-400 mb-2 bg-red-50 rounded-lg px-2 py-1.5">
            {{ health.douban.error }}
          </p>
          <input
            v-model="form.doubanApi"
            placeholder="http://douban-api:80"
            class="w-full px-3 py-2 bg-gray-50 rounded-lg text-[12px] text-gray-700 placeholder-gray-300 border border-transparent focus:outline-none focus:border-gray-200 tr"
          />
          <p class="text-[10px] text-gray-400 mt-1">
            {{ t('settings.doubanApiHint') }}
          </p>

          <!-- 批量刮削 -->
          <div class="mt-3 bg-gray-50 rounded-lg p-3">
            <div class="flex items-center justify-between mb-2">
              <span class="text-[11px] font-medium text-gray-600">{{ t('settings.batchScrape') }}</span>
              <span v-if="batchScrape.running" class="text-[9px] text-blue-500">{{ batchScrape.done }}/{{ batchScrape.total }}</span>
            </div>
            <p class="text-[10px] text-gray-400 mb-2">{{ t('settings.batchScrapeHint') }}</p>
            <div v-if="batchScrape.running" class="mb-2">
              <div class="h-1.5 rounded-full bg-gray-200 overflow-hidden">
                <div class="h-full bg-blue-400 rounded-full transition-all" :style="{ width: (batchScrape.done / batchScrape.total * 100) + '%' }"></div>
              </div>
              <p class="text-[9px] text-gray-400 mt-1 truncate">{{ t('settings.current', { name: batchScrape.current }) }}</p>
              <div class="flex items-center gap-3 mt-1">
                <span class="text-[9px] text-emerald-500">{{ t('settings.successCount', { n: batchScrape.success }) }}</span>
                <span class="text-[9px] text-red-400">{{ t('settings.failedCount', { n: batchScrape.failed }) }}</span>
              </div>
            </div>
            <div class="flex gap-2">
              <button
                v-if="!batchScrape.running"
                @click="startBatchScrape"
                class="px-3 py-1.5 text-[11px] text-white bg-gray-800 rounded-lg hover:bg-gray-700 tr"
              >
                {{ t('settings.startBatchScrape') }}
              </button>
              <button
                v-else
                @click="stopBatchScrape"
                class="px-3 py-1.5 text-[11px] text-red-500 bg-red-50 rounded-lg hover:bg-red-100 tr"
              >
                {{ t('settings.stop') }}
              </button>
              <button
                v-if="!batchScrape.running && batchScrape.done > 0"
                @click="loadBooks()"
                class="px-3 py-1.5 text-[11px] text-gray-500 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 tr"
              >
                {{ t('settings.refreshShelf') }}
              </button>
            </div>
          </div>
        </section>
      </div>

      <!-- ========== 分组3：AI 功能 ========== -->
      <div class="mb-5">
        <h2 class="text-[10px] font-bold text-gray-300 uppercase tracking-widest mb-3 px-1">{{ t('settings.ai') }}</h2>

        <section class="mb-4">
          <h3 class="text-[12px] font-semibold text-gray-700 mb-2">{{ t('settings.deepseekApi') }}</h3>
          <div class="space-y-2">
            <div>
              <label class="text-[10px] text-gray-400 mb-1 block">{{ t('settings.apiKey') }}</label>
              <div class="relative">
                <input
                  v-model="form.deepseekKey"
                  :type="showDeepseekKey ? 'text' : 'password'"
                  placeholder="sk-xxxxxxxxxxxxxxxx"
                  class="w-full px-3 py-2 pr-8 bg-gray-50 rounded-lg text-[12px] text-gray-700 placeholder-gray-300 border border-transparent focus:outline-none focus:border-gray-200 tr"
                />
                <button
                  @click="showDeepseekKey = !showDeepseekKey"
                  class="absolute right-2.5 top-1/2 -translate-y-1/2"
                >
                  <svg class="w-3.5 h-3.5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                    <path v-if="!showDeepseekKey" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path v-if="!showDeepseekKey" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    <path v-else d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.542-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L6.636 6.636m3.242 3.242l4.242 4.242m0 0l3.242 3.242" />
                  </svg>
                </button>
              </div>
            </div>
            <div>
              <label class="text-[10px] text-gray-400 mb-1 block">{{ t('settings.baseUrl') }}</label>
              <input
                v-model="form.deepseekBaseUrl"
                placeholder="https://api.deepseek.com/v1"
                class="w-full px-3 py-2 bg-gray-50 rounded-lg text-[12px] text-gray-700 placeholder-gray-300 border border-transparent focus:outline-none focus:border-gray-200 tr"
              />
            </div>
          </div>
          <p class="text-[10px] text-gray-400 mt-1">
            {{ t('settings.aiHint') }}
          </p>
        </section>
      </div>

      <!-- ========== 分组：语言 ========== -->
      <div class="mb-5">
        <h2 class="text-[10px] font-bold text-gray-300 uppercase tracking-widest mb-3 px-1">{{ t('settings.language') }}</h2>
        <section class="mb-4">
          <div class="flex items-center gap-2">
            <button
              @click="setLocale('zh')"
              class="px-4 py-2 text-[12px] rounded-lg tr border"
              :class="locale === 'zh' ? 'bg-gray-800 text-white border-gray-800' : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'"
            >{{ t('settings.chinese') }}</button>
            <button
              @click="setLocale('en')"
              class="px-4 py-2 text-[12px] rounded-lg tr border"
              :class="locale === 'en' ? 'bg-gray-800 text-white border-gray-800' : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'"
            >{{ t('settings.english') }}</button>
          </div>
          <p class="text-[10px] text-gray-400 mt-1">{{ t('settings.languageHint') }}</p>
        </section>
      </div>

      <!-- ========== 分组4：数据与备份 ========== -->
      <div class="mb-5">
        <h2 class="text-[10px] font-bold text-gray-300 uppercase tracking-widest mb-3 px-1">{{ t('settings.dataBackup') }}</h2>

        <!-- 数据备份 -->
        <section class="mb-4">
          <h3 class="text-[12px] font-semibold text-gray-700 mb-2">{{ t('settings.backup') }}</h3>
          <div class="flex items-center gap-2 mb-3">
            <button
              @click="handleBackup"
              :disabled="backingUp"
              class="px-4 py-2 text-[12px] text-white bg-gray-800 rounded-lg hover:bg-gray-700 tr disabled:opacity-40"
            >
              <span v-if="backingUp">{{ t('settings.backingUp') }}</span>
              <span v-else>{{ t('settings.backupNow') }}</span>
            </button>
            <span class="text-[10px] text-gray-400">{{ t('settings.backupHint') }}</span>
          </div>
          <div v-if="backups.length > 0" class="bg-gray-50 rounded-lg overflow-hidden">
            <div
              v-for="b in backups"
              :key="b.name"
              class="flex items-center justify-between px-3 py-2 border-b border-gray-100 last:border-0"
            >
              <div class="flex items-center gap-2 min-w-0">
                <svg class="w-3.5 h-3.5 text-gray-300 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                <span class="text-[11px] text-gray-600 truncate">{{ b.name }}</span>
                <span class="text-[9px] text-gray-400 shrink-0">{{ formatSize(b.size) }}</span>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button @click="handleRestore(b.name)" class="px-2 py-1 text-[10px] text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded tr">{{ t('common.restore') }}</button>
                <button @click="handleDeleteBackup(b.name)" class="px-2 py-1 text-[10px] text-red-400 hover:text-red-600 hover:bg-red-50 rounded tr">{{ t('common.delete') }}</button>
              </div>
            </div>
          </div>
          <p v-else class="text-[10px] text-gray-400">{{ t('settings.noBackups') }}</p>
        </section>

        <!-- 数据库信息 -->
        <section class="mb-4">
          <h3 class="text-[12px] font-semibold text-gray-700 mb-2">{{ t('settings.dbInfo') }}</h3>
          <div class="bg-gray-50 dark:bg-gray-800 rounded-lg px-4 py-3 space-y-1.5">
            <div class="flex items-center justify-between">
              <span class="text-[11px] text-gray-500">{{ t('settings.totalBooks') }}</span>
              <span class="text-[11px] text-gray-800 font-medium">{{ dbInfo.totalBooks }}</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-[11px] text-gray-500">{{ t('settings.totalCategories') }}</span>
              <span class="text-[11px] text-gray-800 font-medium">{{ dbInfo.totalCategories }}</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-[11px] text-gray-500">{{ t('settings.totalFolders') }}</span>
              <span class="text-[11px] text-gray-800 font-medium">{{ dbInfo.totalFolders }}</span>
            </div>
          </div>
        </section>
      </div>

      <!-- 保存按钮 -->
      <div class="pb-6 sticky bottom-0 bg-white dark:bg-[#0f0f0f] pt-2 -mx-4 md:-mx-6 px-4 md:px-6 border-t border-gray-50">
        <button
          @click="handleSave"
          :disabled="saving"
          class="w-full py-2.5 text-[13px] text-white bg-gray-800 rounded-lg hover:bg-gray-700 tr disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <span v-if="saving">{{ t('common.saving') }}</span>
          <span v-else>{{ t('settings.saveSettings') }}</span>
        </button>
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
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useLocale } from '@/composables/useLocale'

const router = useRouter()
const { t, locale, setLocale } = useLocale()

const form = reactive({
  bookPath: '',
  doubanApi: '',
  deepseekKey: '',
  deepseekBaseUrl: 'https://api.deepseek.com/v1',
})

const showDeepseekKey = ref(false)
const saving = ref(false)
const scanning = ref(false)
const migrating = ref(false)
const precaching = ref(false)
const scanResult = ref('')
const migrateResult = ref('')
const precacheResult = ref('')
const scanSuccess = ref(false)
const migrateCount = ref(-1)
const precacheSuccess = ref(false)
const toastMsg = ref('')
const toastTimer = ref(null)

const dbInfo = reactive({
  totalBooks: 0,
  totalCategories: 0,
  totalFolders: 0,
})

const health = ref({ douban: { ok: false, latency: 0 } })

const backups = ref([])
const backingUp = ref(false)

const batchScrape = ref({ running: false, total: 0, done: 0, success: 0, failed: 0, current: '' })
let batchTimer = null

onMounted(async () => {
  await loadSettings()
  loadDbInfo()
  checkHealth()
  loadBackups()
  try {
    const res = await fetch('/api/douban/batch-status')
    const json = await res.json()
    if (json.code === 0 && json.data.running) {
      batchScrape.value = json.data
      pollBatchStatus()
    }
  } catch (e) {}
})

function goBack() {
  router.back()
}

async function loadSettings() {
  try {
    const res = await fetch('/api/settings')
    const json = await res.json()
    if (json.code === 0 && json.data) {
      form.bookPath = json.data.bookPath || ''
      form.doubanApi = json.data.doubanApi || ''
      form.deepseekKey = json.data.deepseekKey || ''
      form.deepseekBaseUrl = json.data.deepseekBaseUrl || 'https://api.deepseek.com/v1'
    }
  } catch (e) {}
}

async function loadDbInfo() {
  try {
    const res = await fetch('/api/books?limit=1')
    const json = await res.json()
    if (json.code === 0) {
      dbInfo.totalBooks = json.data?.total || 0
    }
    const catRes = await fetch('/api/categories')
    const catJson = await catRes.json()
    if (catJson.code === 0) {
      dbInfo.totalCategories = catJson.data?.length || 0
    }
    const folderRes = await fetch('/api/folders')
    const folderJson = await folderRes.json()
    if (folderJson.code === 0) {
      dbInfo.totalFolders = folderJson.data?.length || 0
    }
  } catch (e) {}
}

async function handleSave() {
  saving.value = true
  try {
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    const json = await res.json()
    showToast(json.message || t('settings.saved'))
  } catch (e) {
    showToast(t('common.fail'))
  }
  saving.value = false
}

async function handleScan() {
  scanning.value = true
  scanResult.value = ''
  scanSuccess.value = false
  try {
    const res = await fetch('/api/books/scan', { method: 'POST' })
    const json = await res.json()
    if (json.code === 0) {
      scanSuccess.value = true
      scanResult.value = t('settings.scanSuccess', { imported: json.data?.imported || 0, skipped: json.data?.skipped || 0 })
      loadDbInfo()
    } else {
      scanResult.value = t('settings.scanFailed', { msg: json.message })
    }
  } catch (e) {
    scanResult.value = t('settings.scanNetworkError')
  }
  scanning.value = false
}

async function handleMigratePaths() {
  migrating.value = true
  migrateResult.value = ''
  migrateCount.value = -1
  try {
    const res = await fetch('/api/books/migrate-paths', { method: 'POST' })
    const json = await res.json()
    if (json.code === 0) {
      migrateCount.value = json.data?.fixed || 0
      migrateResult.value = t('settings.pathsFixed', { n: json.data?.fixed || 0 })
    } else {
      migrateCount.value = -1
      migrateResult.value = t('settings.pathsFixFailed', { msg: json.message })
    }
  } catch (e) {
    migrateCount.value = -1
    migrateResult.value = t('settings.pathsNetworkError')
  }
  migrating.value = false
}

async function handlePrecacheCovers(rebuild = false) {
  precaching.value = true
  precacheResult.value = ''
  precacheSuccess.value = false
  try {
    const res = await fetch('/api/books/precache-covers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force: rebuild }),
    })
    const json = await res.json()
    if (json.code === 0) {
      precacheSuccess.value = true
      precacheResult.value = t('settings.cacheDone', { n: json.data?.cached || 0 })
    } else {
      precacheResult.value = t('settings.cacheFailed', { msg: json.message })
    }
  } catch (e) {
    precacheResult.value = t('settings.cacheNetworkError')
  }
  precaching.value = false
}

async function checkHealth() {
  try {
    const res = await fetch('/api/health')
    const json = await res.json()
    if (json.code === 0 && json.data) {
      health.value = json.data
    }
  } catch (e) {}
}

function showToast(msg) {
  if (toastTimer.value) clearTimeout(toastTimer.value)
  toastMsg.value = msg
  toastTimer.value = setTimeout(() => {
    toastMsg.value = ''
    toastTimer.value = null
  }, 2000)
}

// ==================== 备份 ====================

async function loadBackups() {
  try {
    const res = await fetch('/api/backups')
    const json = await res.json()
    if (json.code === 0) backups.value = json.data || []
  } catch (e) {}
}

async function handleBackup() {
  backingUp.value = true
  try {
    const res = await fetch('/api/backups', { method: 'POST' })
    const json = await res.json()
    showToast(json.message)
    if (json.code === 0) loadBackups()
  } catch (e) {
    showToast(t('settings.backupFailed'))
  }
  backingUp.value = false
}

async function handleRestore(name) {
  if (!confirm(t('settings.restoreConfirm', { name }))) return
  try {
    const res = await fetch(`/api/backups/${encodeURIComponent(name)}/restore`, { method: 'POST' })
    const json = await res.json()
    showToast(json.message)
  } catch (e) {
    showToast(t('settings.restoreFailed'))
  }
}

async function handleDeleteBackup(name) {
  if (!confirm(t('settings.deleteBackupConfirm', { name }))) return
  try {
    const res = await fetch(`/api/backups/${encodeURIComponent(name)}`, { method: 'DELETE' })
    const json = await res.json()
    showToast(json.message)
    if (json.code === 0) loadBackups()
  } catch (e) {
    showToast(t('settings.deleteFailed'))
  }
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

// ==================== 批量刮削 ====================

async function startBatchScrape() {
  try {
    const res = await fetch('/api/douban/batch-scrape', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) })
    const json = await res.json()
    if (json.code !== 0) {
      showToast(json.message)
      return
    }
    showToast('批量刮削已启动')
    pollBatchStatus()
  } catch (e) {
    showToast('启动失败')
  }
}

async function stopBatchScrape() {
  try {
    await fetch('/api/douban/batch-stop', { method: 'POST' })
    showToast('已停止')
  } catch (e) {}
}

function pollBatchStatus() {
  if (batchTimer) clearInterval(batchTimer)
  batchTimer = setInterval(async () => {
    try {
      const res = await fetch('/api/douban/batch-status')
      const json = await res.json()
      if (json.code === 0) {
        batchScrape.value = json.data
        if (!json.data.running) {
          clearInterval(batchTimer)
          batchTimer = null
        }
      }
    } catch (e) {}
  }, 1500)
}

function loadBooks() {
  // 返回书架页面（BookShelf 的 onMounted 会自动重新加载书籍数据）
  router.push('/')
}
</script>
