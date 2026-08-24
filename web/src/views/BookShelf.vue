<template>
  <div class="af h-screen flex flex-col overflow-hidden dark:bg-[#0f0f0f] dark:text-gray-200">

    <!-- ==================== Header ==================== -->
    <header
      class="flex items-center justify-between px-4 md:px-6 h-11 shrink-0 border-b dark:border-gray-800 bg-white dark:bg-[#1a1a1a]"
      style="border-color: rgba(0, 0, 0, 0.06); padding-top: env(safe-area-inset-top);"
    >
      <!-- 左侧：标题 + 统计（移动端搜索展开时隐藏，腾出空间） -->
      <div v-if="!(isMobile && mobileSearchOpen)" class="flex items-center gap-2 min-w-0">
        <span class="text-[14px] font-semibold text-gray-800 dark:text-gray-100 truncate">{{ t('shelf.title') }}</span>
        <span class="text-[11px] text-gray-400 shrink-0">{{ t('shelf.bookCountShort', { n: totalCount }) }}</span>
        <span v-if="autoMatching" class="text-[10px] text-emerald-600 shrink-0">
          {{ t('shelf.autoMatching', { current: autoMatchProgress.current, total: autoMatchProgress.total }) }}
        </span>
      </div>
      <!-- 中间：搜索框（桌面端） -->
      <div v-if="!isMobile" class="flex-1 max-w-[320px] mx-4">
        <div class="relative">
          <svg class="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
            <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            v-model="searchInput"
            :placeholder="t('shelf.searchPlaceholder')"
            class="w-full pl-9 pr-20 py-1.5 bg-gray-50 dark:bg-gray-800 dark:text-gray-200 rounded-lg text-[12px] text-gray-700 placeholder-gray-300 border border-transparent focus:outline-none focus:border-gray-200 focus:bg-white tr"
          />
          <!-- 搜索框内右侧：导入按钮 + 清除按钮 -->
          <div class="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            <button
              v-if="!searchInput"
              @click="showImportFolder = true"
              class="p-0.5 rounded hover:bg-gray-200 tr"
              :title="t('shelf.importFolder')"
            >
              <svg class="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
                <path d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
              </svg>
            </button>
            <button
              v-if="searchInput"
              @click="searchInput = ''"
              class="p-0.5 rounded hover:bg-gray-200 tr"
            >
              <svg class="w-3 h-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5">
                <path d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      </div>
      <!-- 右侧：操作按钮（桌面端） -->
      <div v-if="!isMobile" class="flex items-center gap-0.5">
        <!-- 管理按钮 -->
        <button
          v-if="!store.batchMode"
          @click="store.batchMode = true"
          class="px-2 py-1 text-[11px] text-gray-400 rounded hover:bg-gray-100 hover:text-gray-600 tr"
        >{{ t('shelf.manage') }}</button>
        <template v-else>
          <button @click="handleSelectAll" class="px-2 py-1 text-[11px] text-gray-600 rounded hover:bg-gray-100 tr">{{ isAllSelected ? t('shelf.deselectAll') : t('shelf.selectAll') }}</button>
          <button @click="handleCancelBatch" class="px-2 py-1 text-[11px] text-gray-400 rounded hover:bg-gray-100 tr">{{ t('common.cancel') }}</button>
        </template>
        <div class="w-px h-4 bg-gray-200 mx-1"></div>
        <!-- 推荐书籍 -->
        <button
          @click="openRecommend"
          class="p-1.5 rounded-md hover:bg-gray-100 tr"
          :title="t('shelf.recommend')"
        >
          <svg class="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
            <path d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456z"/>
          </svg>
        </button>
        <!-- 排序（用 div 包裹，避免嵌套 <button> 导致 HTML 无效与点击事件丢失） -->
        <div class="relative">
          <button
            @click.stop="showSortMenu = !showSortMenu"
            class="p-1.5 rounded-md hover:bg-gray-100 tr"
            :title="t('shelf.sort')"
          >
            <svg class="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
              <path d="M3 4h13M3 8h9M3 12h9M17 8l4 4m0 0l-4 4m4-4H7" />
            </svg>
          </button>
          <!-- 排序下拉菜单（与开关同级） -->
          <div v-if="showSortMenu" class="absolute right-0 top-full mt-1 w-36 bg-white rounded-lg shadow-lg border border-gray-100 py-1 z-50 as" @click.stop>
            <button
              v-for="opt in sortOptions"
              :key="opt.value"
              @click="setSort(opt.value)"
              class="w-full text-left px-3 py-[6px] text-[12px] tr flex items-center justify-between"
              :class="sortBy === opt.value ? 'text-gray-800 font-medium bg-gray-50' : 'text-gray-500 hover:bg-gray-50'"
            >
              {{ opt.label }}
              <svg v-if="sortBy === opt.value" class="w-3 h-3 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5"><path d="M5 13l4 4L19 7" /></svg>
            </button>
            <!-- 升/降序切换与翻转（只对非 recent 字段生效） -->
            <div class="my-1 border-t border-gray-100"></div>
            <button
              @click="toggleSortDir"
              class="w-full text-left px-3 py-[6px] text-[12px] text-gray-500 hover:bg-gray-50 tr flex items-center justify-between"
              :disabled="sortBy === 'recent'"
              :class="{ 'opacity-40 cursor-not-allowed': sortBy === 'recent' }"
            >
              {{ sortDir === 'asc' ? t('shelf.asc') : t('shelf.desc') }}
              <svg class="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                <path v-if="sortDir === 'asc'" d="M5 15l7-7 7 7" />
                <path v-else d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>
        </div>
        <div class="w-px h-4 bg-gray-200 mx-1"></div>
        <!-- 深色模式切换 -->
        <button @click="toggleTheme" class="p-1.5 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 tr" :title="theme === 'dark' ? t('shelf.toggleLight') : t('shelf.toggleDark')">
          <svg v-if="theme === 'dark'" class="w-3.5 h-3.5 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M12 3v2m0 14v2m9-9h-2M5 12H3m15.36 6.36l-1.42-1.42M7.05 7.05L5.64 5.64m12.72 0l-1.42 1.42M7.05 16.95l-1.41 1.41M16 12a4 4 0 11-8 0 4 4 0 018 0z"/></svg>
          <svg v-else class="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>
        </button>
        <!-- 笔记 -->
        <button @click="notesVisible = true" class="p-1.5 rounded-md hover:bg-gray-100 tr" :title="t('shelf.notes')">
          <svg class="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
            <path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
        </button>
        <!-- 统计 -->
        <button @click="statsVisible = true" class="p-1.5 rounded-md hover:bg-gray-100 tr" :title="t('shelf.stats')">
          <svg class="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
            <path d="M16 8v8m-4-5v5m-4-2v2m-2 4h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </button>
        <!-- 设置 -->
        <button @click="router.push('/settings')" class="p-1.5 rounded-md hover:bg-gray-100 tr" :title="t('shelf.settings')">
          <svg class="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
            <path d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.212-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z" />
            <path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
          </svg>
        </button>
      </div>

      <!-- 移动端：搜索展开时（返回按钮 + 搜索输入框） -->
      <div v-if="isMobile && mobileSearchOpen" class="flex-1 flex items-center gap-2">
        <button
          @click="mobileSearchOpen = false"
          class="p-1 -ml-1 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 tr shrink-0"
        >
          <svg class="w-[18px] h-[18px] text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.8">
            <path d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div class="flex-1 relative">
          <svg class="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
            <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            ref="mobileSearchInputRef"
            v-model="searchInput"
            :placeholder="t('shelf.searchPlaceholder')"
            class="w-full pl-9 pr-8 py-1.5 bg-gray-50 dark:bg-gray-800 dark:text-gray-200 rounded-lg text-[12px] text-gray-700 placeholder-gray-300 border border-transparent focus:outline-none focus:border-gray-200 focus:bg-white tr"
          />
          <button
            v-if="searchInput"
            @click="searchInput = ''"
            class="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-gray-200 tr"
          >
            <svg class="w-3 h-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5">
              <path d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      <!-- 移动端：搜索图标 + 汉堡菜单按钮（搜索未展开时） -->
      <div v-if="isMobile && !mobileSearchOpen" class="flex items-center gap-1 shrink-0">
        <button
          @click="mobileSearchOpen = true"
          class="p-1.5 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 tr"
        >
          <svg class="w-[18px] h-[18px] text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
            <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </button>
        <button
          @click="mobileMenuOpen = true"
          class="p-1.5 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 tr"
        >
          <svg class="w-[18px] h-[18px] text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </div>
    </header>

    <!-- ==================== 移动端汉堡菜单弹层 ==================== -->
    <Transition name="fade">
      <div v-if="isMobile && mobileMenuOpen" class="fixed inset-0 z-50" @click="mobileMenuOpen = false">
        <div class="absolute inset-0 bg-black/20"></div>
        <div
          class="absolute top-11 right-0 bg-white dark:bg-[#1a1a1a] rounded-bl-2xl shadow-2xl border border-gray-100 dark:border-gray-800 w-56 max-h-[80vh] overflow-y-auto py-2"
          @click.stop
        >
          <button
            v-for="(item, idx) in mobileMenuItems"
            :key="idx"
            @click="item.action(); mobileMenuOpen = false"
            class="w-full flex items-center gap-3 px-4 py-3 text-[13px] text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 tr"
          >
            <span class="flex items-center justify-center w-[18px] shrink-0" v-html="item.icon"></span>
            <span>{{ item.label }}</span>
          </button>
        </div>
      </div>
    </Transition>

    <!-- ==================== 移动端排序下拉 ==================== -->
    <Transition name="fade">
      <div v-if="isMobile && showSortMenu" class="fixed inset-0 z-50" @click="showSortMenu = false">
        <div class="absolute inset-0 bg-black/20"></div>
        <div
          class="absolute top-11 right-0 bg-white dark:bg-[#1a1a1a] rounded-bl-2xl shadow-2xl border border-gray-100 dark:border-gray-800 w-40 py-1"
          @click.stop
        >
          <button
            v-for="opt in sortOptions"
            :key="opt.value"
            @click="setSort(opt.value)"
            class="w-full text-left px-4 py-[8px] text-[13px] tr flex items-center justify-between"
            :class="sortBy === opt.value ? 'text-gray-800 dark:text-gray-100 font-medium bg-gray-50 dark:bg-gray-800' : 'text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'"
          >
            {{ opt.label }}
            <svg v-if="sortBy === opt.value" class="w-3.5 h-3.5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5"><path d="M5 13l4 4L19 7" /></svg>
          </button>
          <div class="my-1 border-t border-gray-100 dark:border-gray-700"></div>
          <button
            @click="toggleSortDir"
            class="w-full text-left px-4 py-[8px] text-[13px] text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 tr flex items-center justify-between"
            :disabled="sortBy === 'recent'"
            :class="{ 'opacity-40 cursor-not-allowed': sortBy === 'recent' }"
          >
            {{ sortDir === 'asc' ? t('shelf.asc') : t('shelf.desc') }}
            <svg class="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
              <path v-if="sortDir === 'asc'" d="M5 15l7-7 7 7" />
              <path v-else d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        </div>
      </div>
    </Transition>

    <!-- ==================== 分类 Tab 栏 ==================== -->
    <div class="px-4 md:px-6 pt-3 shrink-0">
      <div class="flex items-center justify-between">
        <div class="flex gap-1 overflow-x-auto noscroll">
          <button
            v-for="(tab, ti) in tabs"
            :key="tab.key"
            @click="activeTab = tab.key; localStorage.setItem('librate_active_tab', tab.key)"
            class="flex items-center gap-1 px-3 py-[4px] rounded-full text-[11px] font-medium whitespace-nowrap border tr shrink-0"
            :class="activeTab === tab.key ? 'bg-gray-800 text-white border-gray-800 shadow-sm' : 'bg-white dark:bg-[#1a1a1a] text-gray-500 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:text-gray-700 hover:border-gray-300'"
          >
            {{ tab.name }}
            <span v-if="tab.count !== undefined" class="text-[9px]" :class="activeTab === tab.key ? 'opacity-60' : 'opacity-40'">{{ tab.count }}</span>
            <span v-if="tab.editable && activeTab === tab.key" @click.stop="handleRemoveTab(tab)" class="ml-0.5 opacity-40 hover:opacity-100 text-sm leading-none">&times;</span>
          </button>
          <button @click="showAddCat = true" class="shrink-0 w-6 h-6 rounded-full border border-dashed border-gray-300 flex items-center justify-center text-gray-300 hover:text-gray-500 tr">
            <svg class="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5"><path d="M12 4v16m8-8H4" /></svg>
          </button>
        </div>
        <!-- 右侧显示当前筛选数量 -->
        <span class="text-[10px] text-gray-300 shrink-0 ml-2">{{ t('shelf.bookCountShort', { n: filteredBooks.length }) }}</span>
      </div>
    </div>

    <!-- ==================== 书籍网格 ==================== -->
    <div
      class="flex-1 min-h-0 px-4 md:px-6 py-2 md:py-3 flex flex-col relative"
      @touchstart.passive="onPullStart"
      @touchmove.passive="onPullMove"
      @touchend.passive="onPullEnd"
    >
      <!-- 移动端下拉刷新指示器 -->
      <div
        v-if="isMobile"
        class="absolute top-0 left-0 right-0 z-20 flex items-center justify-center transition-opacity duration-200 overflow-hidden"
        :style="{ height: pullDistance + 'px', opacity: pullDistance > 0 ? 1 : 0 }"
      >
        <div class="flex items-center gap-1.5 text-[11px] text-gray-400">
          <svg v-if="pullRefreshing" class="w-3.5 h-3.5 animate-spin text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
          <svg v-else class="w-3.5 h-3.5 text-gray-400" :class="pullDistance >= 50 ? 'rotate-180' : ''" style="transition: transform 0.2s;" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M19 14l-7 7m0 0l-7-7m7 7V3"/></svg>
          <span>{{ pullRefreshing ? t('shelf.refreshing') : pullDistance >= 50 ? t('shelf.releaseToRefresh') : t('shelf.pullToRefresh') }}</span>
        </div>
      </div>
      <!-- 空状态 -->
      <div v-if="filteredBooks.length === 0 && !store.loading" class="flex flex-col items-center justify-center py-20">
        <div class="w-16 h-16 rounded-2xl bg-gray-50 dark:bg-gray-800 flex items-center justify-center mb-4" style="animation: float 3s ease-in-out infinite;">
          <svg class="w-8 h-8 text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1"><path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
        </div>
        <p class="text-[13px] text-gray-400 font-medium mb-1">{{ searchQuery ? t('shelf.noResults') : t('shelf.empty') }}</p>
        <p class="text-[11px] text-gray-300 mb-4">{{ searchQuery ? t('shelf.tryOther') : t('shelf.emptyHint') }}</p>
        <button v-if="!searchQuery" @click="showImportFolder = true" class="px-4 py-2 text-[12px] text-white bg-gray-800 rounded-lg hover:bg-gray-700 tr">{{ t('shelf.importFolder') }}</button>
      </div>
      <!-- 加载骨架屏 -->
      <div v-else-if="store.loading" class="shelf-grid">
        <div v-for="n in 24" :key="'sk-' + n">
          <div class="w-full rounded-lg bg-gray-100 dark:bg-gray-800 animate-pulse" style="aspect-ratio: 2/3;"></div>
          <div class="mt-1.5 h-2.5 w-4/5 rounded bg-gray-100 dark:bg-gray-800 animate-pulse"></div>
        </div>
      </div>
      <!-- 书籍列表 - 网格视图（虚拟滚动） -->
      <RecycleScroller
        v-else-if="viewMode === 'grid'"
        class="flex-1 min-h-0"
        :items="filteredBooks"
        :item-size="gridRowHeight"
        :grid-items="gridCols"
        :item-secondary-size="gridItemWidth"
        key-field="id"
        v-slot="{ item: book, index: i }"
      >
        <div
          @click="handleBookClick(book)"
          @contextmenu.prevent="openContextMenu($event, book)"
          @touchstart="onBookTouchStart($event, book)"
          @touchend="onBookTouchEnd"
          @touchmove="onBookTouchMove"
          class="group cursor-pointer relative"
          style="padding: 0 5px 12px;"
        >
          <!-- 批量选择框 -->
          <div
            v-if="store.batchMode"
            @click.stop="store.toggleSelect(book.id)"
            class="absolute top-1.5 left-[11px] z-10 w-4 h-4 rounded border flex items-center justify-center tr"
            :class="store.selectedIds.includes(book.id) ? 'bg-gray-800 border-gray-800' : 'bg-white/80 border-gray-300'"
          >
            <svg v-if="store.selectedIds.includes(book.id)" class="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" /></svg>
          </div>
          <!-- 封面 -->
          <div
            class="relative w-full overflow-hidden rounded-lg"
            style="aspect-ratio: 2/3;"
            :class="['cv-' + ((book.id || i) % 10 + 1), store.batchMode && store.selectedIds.includes(book.id) ? 'ring-[2px] ring-gray-800 ring-offset-1' : '']"
          >
            <img
              v-if="!coverFailedIds.has(book.id) || pdfCoverCache.has(book.id)"
              :src="pdfCoverCache.has(book.id) ? pdfCoverCache.get(book.id) : getCoverUrl(book)"
              :key="pdfCoverCache.has(book.id) ? 'pdf-' + book.id : 'cover-' + book.id"
              @error="onCoverError(book.id)"
              @load="onCoverLoad(book.id)"
              loading="lazy"
              class="absolute inset-0 w-full h-full object-cover"
              alt=""
            />
            <!-- 封面加载失败占位：居中书本图标 + 书名 -->
            <div v-if="coverFailedIds.has(book.id) && !pdfCoverCache.has(book.id)" class="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-2">
              <svg class="w-8 h-8 text-white/40" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.2"><path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/></svg>
              <span class="text-white/70 text-[9px] text-center lc-2 leading-tight">{{ book.title }}</span>
            </div>
            <div
              class="absolute inset-0 transition-opacity duration-200"
              :class="coverLoadedIds.has(book.id) ? 'opacity-0' : 'opacity-100'"
            ></div>
            <div v-if="book.progress > 0" class="absolute bottom-0 left-0 right-0 h-[2px] bg-black/10">
              <div class="h-full pfill" :style="{ width: book.progress + '%' }"></div>
            </div>
          </div>
          <!-- 标题 -->
          <p class="mt-1.5 px-0.5 text-[11px] font-medium text-gray-700 dark:text-gray-300 lc-1 leading-tight">{{ book.title }}</p>
        </div>
      </RecycleScroller>
      <!-- 书籍列表 - 列表视图（虚拟滚动） -->
      <RecycleScroller
        v-else
        class="flex-1 min-h-0"
        :items="filteredBooks"
        :item-size="64"
        key-field="id"
        v-slot="{ item: book, index: i }"
      >
        <div
          @click="handleBookClick(book)"
          @contextmenu.prevent="openContextMenu($event, book)"
          @touchstart="onBookTouchStart($event, book)"
          @touchend="onBookTouchEnd"
          @touchmove="onBookTouchMove"
          class="group flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 tr"
          style="height: 64px;"
        >
          <!-- 左侧色条 -->
          <div class="w-0.5 self-stretch rounded-full shrink-0" :class="'cv-' + ((book.id || i) % 10 + 1)" style="opacity:0.6;"></div>
          <!-- 小封面 -->
          <div class="w-9 h-12 rounded sb overflow-hidden shrink-0 cv-book" :class="'cv-' + ((book.id || i) % 10 + 1)">
            <img v-if="!coverFailedIds.has(book.id)" :src="getCoverUrl(book)" @error="onCoverError(book.id)" @load="onCoverLoad(book.id)" loading="lazy" class="w-full h-full object-cover" alt="" />
            <div v-else class="w-full h-full flex items-center justify-center">
              <div class="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                <span class="text-white/90 text-[10px] font-bold">{{ (book.title || '?')[0] }}</span>
              </div>
            </div>
          </div>
          <!-- 信息 -->
          <div class="flex-1 min-w-0">
            <h4 class="text-[12px] font-medium text-gray-700 dark:text-gray-200 truncate">{{ book.title }}</h4>
            <p class="text-[10px] text-gray-400 mt-0.5">{{ book.author }}</p>
          </div>
          <!-- 进度条 -->
          <div v-if="book.progress > 0" class="flex-1 max-w-[80px] mx-2">
            <div class="h-1 rounded-full bg-gray-100 dark:bg-gray-700">
              <div class="h-full rounded-full pfill" :style="{ width: book.progress + '%' }"></div>
            </div>
          </div>
          <!-- 右侧信息 -->
          <div class="shrink-0 text-right">
            <div v-if="book.rating" class="text-[10px] text-amber-500 font-medium">{{ book.rating }}</div>
            <div v-if="book.progress > 0" class="text-[9px] text-emerald-600 mt-0.5">{{ Math.round(book.progress) }}%</div>
          </div>
        </div>
      </RecycleScroller>
    </div>

    <!-- ==================== 批量操作栏 ==================== -->
    <div
      v-if="store.batchMode && store.selectedIds.length > 0"
      class="shrink-0 bg-white border-t px-4 md:px-6 h-12 flex items-center justify-between"
      style="border-color: rgba(0, 0, 0, 0.06); padding-bottom: env(safe-area-inset-bottom);"
    >
      <span class="text-[11px] text-gray-400">
        {{ t('shelf.selected', { n: store.selectedIds.length }) }}
      </span>
      <div class="flex items-center gap-1 shrink-0">
        <button
          @click="handleBatchMoveCategory"
          class="px-2 md:px-3 py-1 text-[11px] text-gray-600 hover:bg-gray-100 rounded-md tr"
        >
          {{ t('shelf.moveCategory') }}
        </button>
        <button
          @click="handleBatchMarkRead"
          class="px-2 md:px-3 py-1 text-[11px] text-gray-600 hover:bg-gray-100 rounded-md tr"
        >
          {{ t('shelf.markRead') }}
        </button>
        <button
          @click="handleBatchDelete"
          class="px-2 md:px-3 py-1 text-[11px] text-red-500 hover:bg-red-50 rounded-md tr"
        >
          {{ t('common.delete') }}
        </button>
      </div>
    </div>

    <!-- ==================== 添加分类模态框 ==================== -->
    <div
      v-if="showAddCat"
      class="fixed inset-0 z-50 flex items-center justify-center overlay"
      @click.self="showAddCat = false"
    >
      <div class="bg-white rounded-xl shadow-xl w-72 p-4 as">
        <h3 class="text-[13px] font-semibold text-gray-800 mb-3">{{ t('shelf.addCategory') }}</h3>
        <input
          ref="addCatInputRef"
          v-model="newCatName"
          @keyup.enter="handleAddCategory"
          :placeholder="t('shelf.categoryName')"
          class="w-full px-3 py-1.5 bg-gray-50 rounded-lg text-[12px] text-gray-700 placeholder-gray-300 border border-transparent focus:outline-none focus:border-gray-200 tr mb-3"
        />
        <div class="flex justify-end gap-2">
          <button
            @click="showAddCat = false"
            class="px-3 py-1.5 text-[11px] text-gray-500 hover:bg-gray-100 rounded-md tr"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            @click="handleAddCategory"
            :disabled="!newCatName.trim()"
            class="px-3 py-1.5 text-[11px] text-white bg-gray-800 rounded-md tr disabled:opacity-30"
          >
            {{ t('shelf.add') }}
          </button>
        </div>
      </div>
    </div>

    <!-- ==================== 导入文件夹模态框 ==================== -->
    <div
      v-if="showImportFolder"
      class="fixed inset-0 z-50 flex items-center justify-center overlay"
      @click.self="showImportFolder = false"
    >
      <div class="bg-white rounded-xl shadow-xl w-96 p-5 as">
        <h3 class="text-[13px] font-semibold text-gray-800 mb-3">{{ t('shelf.importFolder') }}</h3>
        <p class="text-[11px] text-gray-400 mb-3">
          {{ t('shelf.importHint') }}
        </p>
        <div
          class="border-2 border-dashed border-gray-200 rounded-lg p-8 text-center hover:border-gray-400 tr cursor-pointer mb-3"
          @click="triggerFolderInput"
        >
          <svg class="w-8 h-8 text-gray-300 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
            <path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          <p class="text-[11px] text-gray-400">{{ importFolderPath || t('shelf.selectFolder') }}</p>
          <p class="text-[10px] text-gray-300 mt-1">{{ t('shelf.folderExample') }}</p>
        </div>
        <input
          ref="folderInputRef"
          type="file"
          webkitdirectory
          directory
          class="hidden"
          @change="handleFolderSelected"
        />
        <div class="flex justify-end gap-2">
          <button
            @click="showImportFolder = false"
            class="px-3 py-1.5 text-[11px] text-gray-500 hover:bg-gray-100 rounded-md tr"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            @click="handleImportFolder"
            :disabled="!importFolderPath"
            class="px-3 py-1.5 text-[11px] text-white bg-gray-800 rounded-md tr disabled:opacity-30"
          >
            {{ t('shelf.import') }}
          </button>
        </div>
      </div>
    </div>

    <!-- ==================== 移入分类模态框 ==================== -->
    <div
      v-if="showMoveCatModal"
      class="fixed inset-0 z-50 flex items-center justify-center overlay"
      @click.self="showMoveCatModal = false"
    >
      <div class="bg-white rounded-xl shadow-xl w-72 p-4 as">
        <h3 class="text-[13px] font-semibold text-gray-800 mb-3">{{ t('shelf.moveCategory') }}</h3>
        <div class="space-y-1 max-h-48 overflow-y-auto noscroll mb-3">
          <button
            v-for="cat in store.categories"
            :key="cat.id"
            @click="handleConfirmMoveCategory(cat.id)"
            class="w-full text-left px-3 py-2 text-[12px] text-gray-700 rounded-lg hover:bg-gray-100 tr"
          >
            {{ cat.name }}
            <span class="text-[10px] text-gray-300 ml-1">({{ cat.book_count || 0 }})</span>
          </button>
        </div>
        <div class="flex justify-end gap-2">
          <button
            @click="showMoveCatModal = false"
            class="px-3 py-1.5 text-[11px] text-gray-500 hover:bg-gray-100 rounded-md tr"
          >
            {{ t('common.cancel') }}
          </button>
        </div>
      </div>
    </div>

    <!-- ==================== 右键菜单 ==================== -->
    <div
      v-if="contextMenu.visible"
      class="fixed z-[60] min-w-[160px] bg-white rounded-lg shadow-lg border border-gray-100 py-1 as"
      :style="{ left: contextMenu.x + 'px', top: contextMenu.y + 'px' }"
      @click.stop
    >
      <button
        @click="handleContextDetail"
        class="w-full text-left px-3 py-[6px] text-[12px] text-gray-700 hover:bg-gray-50 tr flex items-center gap-2"
      >
        <svg class="w-3.5 h-3.5 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
          <path d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
        </svg>
        {{ t('shelf.bookDetail') }}
      </button>
      <button
        @click="handleContextDouban"
        class="w-full text-left px-3 py-[6px] text-[12px] text-gray-700 hover:bg-gray-50 tr flex items-center gap-2"
      >
        <svg class="w-3.5 h-3.5 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
          <path d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
        </svg>
        {{ t('shelf.scrapeDouban') }}
      </button>
      <button
        @click="handleContextEdit"
        class="w-full text-left px-3 py-[6px] text-[12px] text-gray-700 hover:bg-gray-50 tr flex items-center gap-2"
      >
        <svg class="w-3.5 h-3.5 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
          <path d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
        </svg>
        {{ t('shelf.editInfo') }}
      </button>
      <button
        @click="toggleFavorite(contextMenu.book)"
        class="w-full text-left px-3 py-[6px] text-[12px] tr flex items-center gap-2"
        :class="favoriteIds.has(contextMenu.book?.id) ? 'text-amber-500 hover:bg-amber-50' : 'text-gray-700 hover:bg-gray-50'"
      >
        <svg class="w-3.5 h-3.5 shrink-0" :fill="favoriteIds.has(contextMenu.book?.id) ? 'currentColor' : 'none'" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
          <path d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z"/>
        </svg>
        {{ favoriteIds.has(contextMenu.book?.id) ? t('shelf.removeFromFavorites') : t('shelf.addToFavorites') }}
      </button>
      <button
        @click="handleContextMoveCat"
        class="w-full text-left px-3 py-[6px] text-[12px] text-gray-700 hover:bg-gray-50 tr flex items-center gap-2"
      >
        <svg class="w-3.5 h-3.5 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
          <path d="M13.5 16.875h3.375m0 0h3.375m-3.375 0V13.5m0 3.375v3.375M6 10.5h2.25a2.25 2.25 0 002.25-2.25V6a2.25 2.25 0 00-2.25-2.25H6A2.25 2.25 0 003.75 6v2.25A2.25 2.25 0 006 10.5zm0 9.75h2.25A2.25 2.25 0 0010.5 18v-2.25a2.25 2.25 0 00-2.25-2.25H6a2.25 2.25 0 00-2.25 2.25V18A2.25 2.25 0 006 20.25zm9.75-9.75H18a2.25 2.25 0 002.25-2.25V6A2.25 2.25 0 0018 3.75h-2.25A2.25 2.25 0 0013.5 6v2.25a2.25 2.25 0 002.25 2.25z" />
        </svg>
        {{ t('shelf.moveCategory') }}
      </button>
      <div class="my-1 border-t border-gray-100"></div>
      <button
        @click="handleContextDelete"
        class="w-full text-left px-3 py-[6px] text-[12px] text-red-500 hover:bg-red-50 tr flex items-center gap-2"
      >
        <svg class="w-3.5 h-3.5 text-red-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
          <path d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
        </svg>
        {{ t('shelf.deleteBook') }}
      </button>
    </div>

    <!-- ==================== 推荐书籍弹窗 ==================== -->
    <Transition name="rec">
      <div v-if="recommendVisible" class="fixed inset-0 z-50 flex items-end sm:items-center justify-center" @click.self="recommendVisible = false">
        <div class="absolute inset-0 bg-black/20 backdrop-blur-sm" @click="recommendVisible = false"></div>
        <div class="relative bg-white rounded-t-2xl sm:rounded-2xl w-full sm:w-[480px] max-h-[85vh] overflow-hidden shadow-2xl" @click.stop>
          <!-- 头部：标题 + 筛选 + 刷新 -->
          <div class="px-5 pt-5 pb-4">
            <div class="flex items-center justify-between mb-4">
              <h2 class="text-[15px] font-semibold text-gray-900">{{ t('shelf.recommendTitle') }}</h2>
              <button @click="recommendVisible = false" class="w-7 h-7 rounded-full flex items-center justify-center hover:bg-gray-100 text-gray-300 hover:text-gray-500 tr">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>
            <div class="flex items-center gap-2">
              <select v-model="recommendCatFilter" class="flex-1 text-[11px] px-3 py-[6px] rounded-lg border border-gray-200 text-gray-600 bg-gray-50 outline-none focus:border-gray-300 tr" @change="refreshRecommend">
                <option value="">{{ t('shelf.allCategories') }}</option>
                <option v-for="cat in store.categories" :key="cat.id" :value="cat.id">{{ cat.name }}</option>
              </select>
              <button
                @click="refreshRecommend"
                class="shrink-0 flex items-center gap-1 px-3 py-[6px] rounded-lg border border-gray-200 text-[11px] text-gray-500 bg-gray-50 hover:bg-gray-100 hover:border-gray-300 tr"
                :class="{ 'animate-spin-once': recommendRefreshing }"
              >
                <svg class="w-3 h-3" :class="{ 'animate-spin': recommendRefreshing }" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
                {{ t('shelf.refresh') }}
              </button>
            </div>
          </div>
          <!-- 书籍网格 -->
          <div class="px-5 pb-6 overflow-y-auto" style="max-height: calc(85vh - 140px);">
            <div v-if="recommendBooks.length === 0" class="py-12 text-center">
              <svg class="w-10 h-10 text-gray-200 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1"><path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/></svg>
              <p class="text-[12px] text-gray-400">{{ t('shelf.noRecommend') }}</p>
            </div>
            <div v-else class="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div
                v-for="(book, i) in recommendBooks"
                :key="book.id"
                @click="goToReader(book); recommendVisible = false"
                class="group cursor-pointer"
                style="animation: rec-enter 0.3s ease both; animation-delay: i * 50ms;"
              >
                <div class="relative overflow-hidden rounded-lg" style="aspect-ratio:2/3;" :class="'cv-' + ((book.id || i) % 10 + 1)">
                  <img
                    :src="getCoverUrl(book)"
                    class="absolute inset-0 w-full h-full object-cover"
                    loading="lazy"
                    @error="$event.target.style.display='none'"
                  />
                  <div v-if="book.progress > 0" class="absolute bottom-0 left-0 right-0 h-[2px] bg-black/10">
                    <div class="h-full pfill" :style="{ width: book.progress + '%' }"></div>
                  </div>
                </div>
                <p class="mt-1.5 text-[11px] font-medium text-gray-700 lc-1 leading-tight">{{ book.title }}</p>
                <p v-if="book.author" class="text-[9px] text-gray-400 mt-0.5 truncate">{{ book.author }}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ==================== 豆瓣刮削弹窗 ==================== -->
    <div
      v-if="showDoubanModal"
      class="fixed inset-0 z-50 flex items-center justify-center overlay"
      @click.self="showDoubanModal = false"
    >
      <div class="bg-white rounded-xl shadow-xl w-[520px] max-w-[92vw] max-h-[80vh] flex flex-col as">
        <!-- 标题 -->
        <div class="px-5 pt-4 pb-3 border-b border-gray-100 shrink-0">
          <h3 class="text-[13px] font-semibold text-gray-800">{{ t('shelf.scrapeDouban') }}</h3>
          <p class="text-[11px] text-gray-400 mt-0.5">
            {{ t('shelf.doubanHint') }}
          </p>
        </div>
        <!-- 搜索框 -->
        <div class="px-5 py-3 shrink-0">
          <div class="flex gap-2">
            <input
              v-model="doubanKeyword"
              @keyup.enter="handleDoubanSearch"
              :placeholder="t('shelf.searchDoubanPlaceholder')"
              class="flex-1 px-3 py-1.5 bg-gray-50 rounded-lg text-[12px] text-gray-700 placeholder-gray-300 border border-transparent focus:outline-none focus:border-gray-200 tr"
            />
            <button
              @click="handleDoubanSearch"
              :disabled="doubanLoading || !doubanKeyword.trim()"
              class="px-3 py-1.5 text-[11px] text-white bg-gray-800 rounded-lg tr disabled:opacity-30 shrink-0"
            >
              {{ doubanLoading ? t('shelf.searching') : t('shelf.search') }}
            </button>
          </div>
        </div>
        <!-- 搜索结果列表 -->
        <div class="flex-1 overflow-y-auto px-5 pb-4 noscroll">
          <!-- 加载中 -->
          <div v-if="doubanLoading" class="flex items-center justify-center py-12">
            <div class="text-[12px] text-gray-300">{{ t('shelf.searchingDouban') }}</div>
          </div>
          <!-- 无结果或错误 -->
          <div v-else-if="doubanResults.length === 0" class="flex flex-col items-center justify-center py-12">
            <svg class="w-8 h-8 text-gray-200 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1">
              <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <p class="text-[11px] text-gray-300">{{ doubanErrorMsg || t('shelf.enterKeyword') }}</p>
          </div>
          <!-- 结果列表 -->
          <div v-else class="space-y-2">
            <div
              v-for="(item, idx) in doubanResults"
              :key="idx"
              class="flex gap-3 p-3 rounded-lg hover:bg-gray-50 tr border border-transparent hover:border-gray-100"
            >
              <!-- 封面缩略图 -->
              <img
                v-if="item.cover"
                :src="item.cover"
                :alt="item.title"
                class="w-12 h-16 object-cover rounded-md bg-gray-100 shrink-0"
              />
              <div v-else class="w-12 h-16 rounded-md bg-gray-100 shrink-0 flex items-center justify-center">
                <svg class="w-5 h-5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1">
                  <path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
              </div>
              <!-- 信息 -->
              <div class="flex-1 min-w-0">
                <h4 class="text-[12px] font-semibold text-gray-800 lc-1">{{ item.title }}</h4>
                <p class="text-[11px] text-gray-500 mt-0.5">{{ item.author }}</p>
                <div class="flex items-center gap-2 mt-1">
                  <span v-if="item.rating" class="text-[10px] text-amber-600 font-medium">{{ item.rating }}</span>
                  <span v-if="item.isbn" class="text-[10px] text-gray-300">ISBN: {{ item.isbn }}</span>
                </div>
                <p v-if="item.summary" class="text-[10px] text-gray-400 mt-1 lc-2 leading-relaxed">{{ item.summary }}</p>
              </div>
              <!-- 使用按钮 -->
              <div class="shrink-0 flex items-start pt-1">
                <button
                  @click="handleApplyDoubanResult(item, idx)"
                  :disabled="doubanApplying === idx"
                  class="px-2.5 py-1 text-[10px] text-white bg-gray-800 rounded-md tr disabled:opacity-50 hover:bg-gray-700"
                >
                  {{ doubanApplying === idx ? t('shelf.applying') : t('shelf.useResult') }}
                </button>
              </div>
            </div>
          </div>
        </div>
        <!-- 底部关闭 -->
        <div class="px-5 py-3 border-t border-gray-100 shrink-0 flex justify-end">
          <button
            @click="showDoubanModal = false"
            class="px-3 py-1.5 text-[11px] text-gray-500 hover:bg-gray-100 rounded-md tr"
          >
            {{ t('common.close') }}
          </button>
        </div>
      </div>
    </div>

    <!-- ==================== 编辑信息弹窗 ==================== -->
    <div
      v-if="showEditModal"
      class="fixed inset-0 z-50 flex items-center justify-center overlay"
      @click.self="showEditModal = false"
    >
      <div class="bg-white rounded-xl shadow-xl w-72 p-4 as">
        <h3 class="text-[13px] font-semibold text-gray-800 mb-3">{{ t('shelf.editInfo') }}</h3>
        <div class="space-y-2 mb-3">
          <input
            v-model="editTitle"
            :placeholder="t('shelf.bookTitle')"
            class="w-full px-3 py-1.5 bg-gray-50 rounded-lg text-[12px] text-gray-700 placeholder-gray-300 border border-transparent focus:outline-none focus:border-gray-200 tr"
          />
          <input
            v-model="editAuthor"
            :placeholder="t('shelf.authorName')"
            class="w-full px-3 py-1.5 bg-gray-50 rounded-lg text-[12px] text-gray-700 placeholder-gray-300 border border-transparent focus:outline-none focus:border-gray-200 tr"
          />
        </div>
        <div class="flex justify-end gap-2">
          <button
            @click="showEditModal = false"
            class="px-3 py-1.5 text-[11px] text-gray-500 hover:bg-gray-100 rounded-md tr"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            @click="handleSaveEdit"
            class="px-3 py-1.5 text-[11px] text-white bg-gray-800 rounded-md tr"
          >
            {{ t('common.save') }}
          </button>
        </div>
      </div>
    </div>

    <!-- ==================== 书籍详情弹窗 ==================== -->
    <div v-if="detailBook" class="fixed inset-0 z-50 flex items-center justify-center" @click="detailBook = null">
      <div class="fixed inset-0 bg-black/30"></div>
      <div class="relative z-10 w-[480px] max-w-[92vw] max-h-[85vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden bg-white" @click.stop>
        <!-- 头部 -->
        <div class="flex items-center justify-between px-5 py-3.5 border-b border-gray-100 shrink-0">
          <h3 class="text-[14px] font-semibold text-gray-800">{{ t('shelf.bookDetail') }}</h3>
          <button @click="detailBook = null" class="p-1 rounded-md hover:bg-gray-100 tr">
            <svg class="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <!-- 内容 -->
        <div class="flex-1 overflow-y-auto px-5 py-4">
          <div class="flex gap-4 mb-4">
            <!-- 封面 -->
            <div class="shrink-0 w-[100px] h-[150px] rounded-lg overflow-hidden shadow-sm" :class="'cv-' + ((detailBook.id || 0) % 10 + 1)">
              <img v-if="getCoverUrl(detailBook)" :src="getCoverUrl(detailBook)" class="w-full h-full object-cover" @error="$event.target.style.display='none'" />
            </div>
            <!-- 基本信息 -->
            <div class="flex-1 min-w-0">
              <h2 class="text-[15px] font-semibold text-gray-800 leading-snug mb-1">{{ detailBook.title }}</h2>
              <p v-if="detailBook.author" class="text-[12px] text-gray-500 mb-2">{{ detailBook.author }}</p>
              <div class="flex flex-wrap gap-2 mb-2">
                <span v-if="detailBook.rating" class="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-amber-50 rounded text-[10px] text-amber-600 font-medium">
                  <svg class="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>
                  {{ detailBook.rating }}
                </span>
                <span v-if="detailBook.isbn" class="px-1.5 py-0.5 bg-gray-50 rounded text-[10px] text-gray-400">ISBN: {{ detailBook.isbn }}</span>
              </div>
              <div class="text-[10px] text-gray-400 space-y-0.5">
                <p v-if="detailBook.publisher">{{ t('shelf.publisher') }}{{ detailBook.publisher }}</p>
                <p v-if="detailBook.pub_date">{{ t('shelf.pubDate') }}{{ detailBook.pub_date }}</p>
                <p>{{ t('shelf.format') }}{{ detailBook.file_path?.split('.').pop()?.toUpperCase() || t('shelf.unknown') }}</p>
              </div>
            </div>
          </div>
          <!-- 简介 -->
          <div v-if="detailBook.description" class="mb-4">
            <h4 class="text-[11px] font-semibold text-gray-500 mb-1.5">{{ t('shelf.summary') }}</h4>
            <p class="text-[12px] text-gray-600 leading-relaxed whitespace-pre-line">{{ detailBook.description }}</p>
          </div>
          <!-- 阅读进度 -->
          <div v-if="detailBook.progress > 0 || detailBook.last_read" class="mb-4">
            <h4 class="text-[11px] font-semibold text-gray-500 mb-1.5">{{ t('shelf.readProgress') }}</h4>
            <div class="flex items-center gap-2 mb-1">
              <div class="flex-1 h-1.5 rounded-full bg-gray-100">
                <div class="h-full rounded-full pfill" :style="{ width: detailBook.progress + '%' }"></div>
              </div>
              <span class="text-[10px] text-gray-500">{{ Math.round(detailBook.progress) }}%</span>
            </div>
            <p v-if="detailBook.last_read" class="text-[10px] text-gray-400">{{ t('shelf.lastRead') }}{{ detailBook.last_read }}</p>
          </div>
          <!-- 操作按钮 -->
          <div class="flex gap-2 pt-2 border-t border-gray-50">
            <button @click="openReaderFromDetail" class="flex-1 py-2 text-[12px] text-white bg-gray-800 rounded-lg hover:bg-gray-700 tr">
              {{ detailBook.progress > 0 ? t('shelf.continueReading') : t('shelf.startReading') }}
            </button>
            <button @click="scrapeFromDetail" class="px-3 py-2 text-[12px] text-gray-600 bg-gray-50 rounded-lg hover:bg-gray-100 tr">
              {{ t('shelf.reScrape') }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ==================== 统计弹窗 ==================== -->
    <StatsPopup :visible="statsVisible" @close="statsVisible = false" />

    <!-- ==================== 笔记弹窗 ==================== -->
    <NotesPopup :visible="notesVisible" @close="notesVisible = false" />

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
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { useBooksStore } from '@/stores/books'
import { useTheme } from '@/composables/useTheme'
import { useLocale } from '@/composables/useLocale'
import { useDevice } from '@/composables/useDevice'
import { getLocalPosition } from '@/utils/readingPosition'
import StatsPopup from '@/components/StatsPopup.vue'
import NotesPopup from '@/components/NotesPopup.vue'
import {
  fetchBooks,
  fetchCategories,
  fetchFolders,
  importFolder as apiImportFolder,
  batchUpdateBooks,
  batchDeleteBooks,
  createCategory,
  deleteCategory,
  deleteBook,
  updateBook,
  searchDouban,
  applyDoubanMeta,
  matchDouban
} from '@/api'

const router = useRouter()
const store = useBooksStore()

// 全局深色模式（手动开关）
const { theme, toggleTheme } = useTheme()

// 国际化翻译
const { t } = useLocale()

// 设备检测（移动端适配）
const { isMobile } = useDevice()

// ==================== 本地状态 ====================
// 搜索：本地即时输入 + 200ms 防抖后写入 searchQuery（减少大库逐键过滤卡顿）
const searchInput = ref('')
let searchDebounceTimer = null
const searchQuery = ref('')
const activeTab = ref(localStorage.getItem('librate_active_tab') || '全部')
const viewMode = ref(localStorage.getItem('librate_view_mode') || 'grid')
const showAddCat = ref(false)
const windowWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 1280)
const favoriteIds = ref(new Set())
const recommendVisible = ref(false)
const recommendBooks = ref([])
const recommendCatFilter = ref('')
const recommendRefreshing = ref(false)

// 统计与笔记弹窗
const statsVisible = ref(false)
const notesVisible = ref(false)

// 排序
const showSortMenu = ref(false)
const sortBy = ref(localStorage.getItem('librate_sort_by') || 'recent') // recent, title, author, rating, progress
const sortDir = ref(localStorage.getItem('librate_sort_dir') || 'asc') // asc | desc
const sortOptions = computed(() => [
  { label: t('shelf.sortRecent'), value: 'recent' },
  { label: t('shelf.sortTitle'), value: 'title' },
  { label: t('shelf.sortAuthor'), value: 'author' },
  { label: t('shelf.sortRating'), value: 'rating' },
  { label: t('shelf.sortProgress'), value: 'progress' },
])
function setSort(v) {
  sortBy.value = v
  localStorage.setItem('librate_sort_by', v)
  showSortMenu.value = false
}
function toggleSortDir() {
  if (sortBy.value === 'recent') return
  sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  localStorage.setItem('librate_sort_dir', sortDir.value)
}


const showImportFolder = ref(false)
const detailBook = ref(null)

// ==================== 移动端菜单状态 ====================
const mobileMenuOpen = ref(false)
const mobileSearchOpen = ref(false)
const mobileSearchInputRef = ref(null)

// 搜索框展开时自动聚焦输入框
watch(mobileSearchOpen, (open) => {
  if (open) nextTick(() => mobileSearchInputRef.value?.focus())
})

// 移动端菜单图标（复用桌面端 SVG 图标，保持视觉一致）
const MENU_ICON = {
  import: '<svg class="w-[18px] h-[18px] text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" /></svg>',
  manage: '<svg class="w-[18px] h-[18px] text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>',
  recommend: '<svg class="w-[18px] h-[18px] text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456z"/></svg>',
  sort: '<svg class="w-[18px] h-[18px] text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M3 4h13M3 8h9M3 12h9M17 8l4 4m0 0l-4 4m4-4H7" /></svg>',
  sun: '<svg class="w-[18px] h-[18px] text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M12 3v2m0 14v2m9-9h-2M5 12H3m15.36 6.36l-1.42-1.42M7.05 7.05L5.64 5.64m12.72 0l-1.42 1.42M7.05 16.95l-1.41 1.41M16 12a4 4 0 11-8 0 4 4 0 018 0z"/></svg>',
  moon: '<svg class="w-[18px] h-[18px] text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>',
  notes: '<svg class="w-[18px] h-[18px] text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>',
  stats: '<svg class="w-[18px] h-[18px] text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M16 8v8m-4-5v5m-4-2v2m-2 4h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>',
  settings: '<svg class="w-[18px] h-[18px] text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.212-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.281Z" /><path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" /></svg>',
}

// 移动端汉堡菜单项（与桌面端按钮调用相同的函数）
const mobileMenuItems = computed(() => [
  { label: t('shelf.importFolder'), icon: MENU_ICON.import, action: () => { showImportFolder.value = true } },
  {
    label: store.batchMode ? t('common.cancel') : t('shelf.manage'),
    icon: MENU_ICON.manage,
    action: () => {
      if (store.batchMode) handleCancelBatch()
      else store.batchMode = true
    },
  },
  { label: t('shelf.recommend'), icon: MENU_ICON.recommend, action: () => { openRecommend() } },
  { label: t('shelf.sort'), icon: MENU_ICON.sort, action: () => { showSortMenu.value = true } },
  {
    label: theme.value === 'dark' ? t('shelf.toggleLight') : t('shelf.toggleDark'),
    icon: theme.value === 'dark' ? MENU_ICON.sun : MENU_ICON.moon,
    action: () => { toggleTheme() },
  },
  { label: t('shelf.notes'), icon: MENU_ICON.notes, action: () => { notesVisible.value = true } },
  { label: t('shelf.stats'), icon: MENU_ICON.stats, action: () => { statsVisible.value = true } },
  { label: t('shelf.settings'), icon: MENU_ICON.settings, action: () => { router.push('/settings') } },
])

// 封面加载状态追踪
const coverFailedIds = ref(new Set())   // 封面加载失败的书籍 ID
const coverLoadedIds = ref(new Set())   // 封面加载成功的书籍 ID
const showMoveCatModal = ref(false)
const newCatName = ref('')
const importFolderPath = ref('')
const toastMsg = ref('')
const toastTimer = ref(null)

// 模板引用
const addCatInputRef = ref(null)
const folderInputRef = ref(null)

// ==================== 右键菜单状态 ====================
const contextMenu = ref({ visible: false, x: 0, y: 0, book: null })

// ==================== 豆瓣刮削弹窗状态 ====================
const showDoubanModal = ref(false)
const doubanKeyword = ref('')
const doubanResults = ref([])
const doubanTargetBook = ref(null)
const doubanLoading = ref(false)
const doubanApplying = ref(null) // 正在应用的豆瓣结果索引
const doubanErrorMsg = ref('') // 豆瓣搜索错误信息

// ==================== 编辑信息弹窗状态 ====================
const showEditModal = ref(false)
const editBook = ref(null)
const editTitle = ref('')
const editAuthor = ref('')

// ==================== 自动刮削状态 ====================
const autoMatching = ref(false) // 是否正在进行自动刮削
const autoMatchProgress = ref({ current: 0, total: 0 })

// ==================== 计算属性 ====================

/** 总书籍数 */
const totalCount = computed(() => store.books.length)

/** 封面固定宽度（px）— 根据密度精确计算，确保所有封面大小一致 */
// 固定每行8列，使用 CSS Grid 铺满容器宽度
// 小屏自适应减少列数

function onWindowResize() { windowWidth.value = window.innerWidth }

/** 虚拟滚动：网格列数（与 .shelf-grid 响应式断点保持一致） */
const gridCols = computed(() => {
  const w = windowWidth.value
  if (w <= 380) return 3
  if (w <= 540) return 4
  if (w <= 768) return 5
  if (w <= 1024) return 6
  if (w <= 1280) return 7
  return 8
})
/** 可用内宽（减去容器水平 padding：移动端 px-4=32px，桌面端 px-6=48px） */
const shelfInnerWidth = computed(() => {
  const pad = windowWidth.value < 768 ? 32 : 48
  return Math.max(300, windowWidth.value - pad)
})
/** 每列宽度（含间距，由卡片内边距模拟 gap） */
const gridItemWidth = computed(() => Math.floor(shelfInnerWidth.value / gridCols.value))
/** 行高：封面高(宽×1.5) + 标题与间距 */
const gridRowHeight = computed(() => Math.ceil((gridItemWidth.value - 10) * 1.5) + 34)

/** 标签页列表（含系统标签和自定义分类） */
const tabs = computed(() => {
  const allCount = store.books.length
  const readingCount = store.books.filter((b) => b.progress > 0 && b.progress < 100).length
  const finished = store.books.filter((b) => b.progress >= 100).length
  const unreadCount = store.books.filter((b) => b.progress === 0).length

  const systemTabs = [
    { key: '全部', name: t('shelf.all'), count: allCount },
    { key: '正在阅读', name: t('shelf.reading'), count: readingCount },
    { key: '已读完', name: t('shelf.finished'), count: finished },
    { key: '未开始', name: t('shelf.unread'), count: unreadCount },
    { key: '收藏夹', name: t('shelf.favorites'), count: favoriteIds.value.length, icon: 'star' },
  ]

  const customTabs = store.categories
    .filter((c) => !c.is_default)
    .map((c) => ({
      key: String(c.id),
      name: c.name,
      count: c.book_count || 0,
      editable: true,
      id: c.id,
    }))

  return [...systemTabs, ...customTabs]
})

/** 根据当前 Tab 过滤书籍 */
const tabFilteredBooks = computed(() => {
  let list = store.books
  const tab = activeTab.value

  if (tab === '正在阅读') {
    list = list.filter((b) => b.progress > 0 && b.progress < 100)
  } else if (tab === '已读完') {
    list = list.filter((b) => b.progress >= 100)
  } else if (tab === '未开始') {
    list = list.filter((b) => b.progress === 0)
  } else if (tab === '收藏夹') {
    list = list.filter((b) => favoriteIds.value.has(b.id))
  } else if (tab !== '全部') {
    // 自定义分类 - tab key 是分类 ID 字符串
    const categoryId = parseInt(tab, 10)
    list = list.filter((b) => b.category_id === categoryId)
  }

  return list
})

/** 搜索过滤 + 排序 */
const filteredBooks = computed(() => {
  const kw = searchQuery.value.trim().toLowerCase()
  let list = tabFilteredBooks.value

  if (kw) {
    list = list.filter(
      (b) =>
        b.title?.toLowerCase().includes(kw) ||
        b.author?.toLowerCase().includes(kw)
    )
  }

  return applySort([...list])
})

function applySort(sorted) {
  const dir = sortDir.value === 'asc' ? 1 : -1
  switch (sortBy.value) {
    case 'title':
      sorted.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'zh') * dir)
      break
    case 'author':
      sorted.sort((a, b) => (a.author || '').localeCompare(b.author || '', 'zh') * dir)
      break
    case 'rating':
      // 评分：默认高到低（asc=从高到低更直觉，desc=从低到高）
      sorted.sort((a, b) => ((parseFloat(b.rating) || 0) - (parseFloat(a.rating) || 0)) * dir)
      break
    case 'progress':
      sorted.sort((a, b) => ((b.progress || 0) - (a.progress || 0)) * dir)
      break
    case 'recent':
    default: {
      // 最近阅读：显式按时间戳倒序（最新在前），不再依赖后端排序。
      // last_read 形如 '2025-01-15 14:30:00'，未读为 '' → 视为 0 排在最后。
      const parseTime = (v) => {
        if (!v) return 0
        const ts = Date.parse(typeof v === 'string' ? v.replace(' ', 'T') : v)
        return isNaN(ts) ? 0 : ts
      }
      // 合并本地阅读快照时间戳（同步写入、即时），避免刚读完的书因服务端未落库而不置顶。
      // 预计算一次（O(n)），避免在比较器里重复读 localStorage。
      const localTs = {}
      for (const b of sorted) {
        const lp = getLocalPosition(b.id)
        if (lp && lp.ts) localTs[b.id] = lp.ts
      }
      const effTime = (b) => Math.max(parseTime(b.last_read), localTs[b.id] || 0)
      sorted.sort((a, b) => effTime(b) - effTime(a))
      break
    }
  }
  return sorted
}

/** 是否全选 */
const isAllSelected = computed(() => {
  if (filteredBooks.value.length === 0) return false
  return filteredBooks.value.every((b) => store.selectedIds.includes(b.id))
})

// ==================== 监听器 ====================

// 搜索关键词同步到 store
watch(searchQuery, (val) => {
  store.setSearch(val)
})

// 搜索输入防抖：200ms 后才写入 searchQuery
watch(searchInput, (val) => {
  clearTimeout(searchDebounceTimer)
  searchDebounceTimer = setTimeout(() => { searchQuery.value = val }, 200)
})

// 添加分类模态框打开时自动聚焦输入框
watch(showAddCat, (val) => {
  if (val) {
    newCatName.value = ''
    nextTick(() => {
      addCatInputRef.value?.focus()
    })
  }
})

// ==================== 生命周期 ====================
function closeMenus() { showSortMenu.value = false }

onMounted(async () => {
  await Promise.all([
    loadBooks(),
    loadCategories(),
    loadFolders(),
    loadFavorites(),
  ])
  // 全局点击关闭右键菜单和排序菜单
  document.addEventListener('click', closeContextMenu)
  document.addEventListener('click', closeMenus)
  window.addEventListener('resize', onWindowResize)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', closeContextMenu)
  document.removeEventListener('click', closeMenus)
  window.removeEventListener('resize', onWindowResize)
})

// ==================== 数据加载 ====================

/** 加载书籍列表（失败时自动重试，不清空已有列表） */
async function loadBooks(retry = 0) {
  try {
    const res = await fetchBooks({ limit: 9999 })
    // API 响应格式: { code: 0, data: { list, total }, message: 'ok' }
    // Axios 拦截器已经返回了 response.data，所以 res = { code, data, message }
    const list = res?.data?.list || (Array.isArray(res?.data) ? res.data : null)
    if (res?.code === 0 && Array.isArray(list)) {
      store.books = list
      // 重置封面加载状态，让所有书籍重新请求封面
      coverFailedIds.value = new Set()
      coverLoadedIds.value = new Set()
    } else {
      // 响应异常：保留旧数据，不清空
      throw new Error('响应格式异常')
    }
  } catch (err) {
    console.error('获取书籍列表失败:', err)
    // 不清空 store.books（避免书架瞬间变空），自动重试最多 2 次
    if (retry < 2) {
      showToast(t('shelf.toast.loadFailedRetry'))
      setTimeout(() => loadBooks(retry + 1), 1500)
    } else if (!store.books.length) {
      showToast(t('shelf.toast.loadFailed'))
    }
  }
}

/** 加载分类列表 */
async function loadCategories() {
  try {
    await store.fetchCategories()
  } catch (err) {
    console.error('获取分类失败:', err)
  }
}

/** 加载文件夹列表 */
async function loadFolders() {
  try {
    await store.fetchFolders()
  } catch (err) {
    console.error('获取文件夹失败:', err)
  }
}

// ==================== 交互方法 ====================

/** 获取书籍封面 URL
 * 优先使用数据库中的 cover_url（如豆瓣刮削的封面）
 * 否则使用后端 API 从 EPUB 文件动态提取
 */
function getCoverUrl(book) {
  // 豆瓣封面走后端代理（避免防盗链），其他外链和本地路径直接用
  if (book.cover_url && book.cover_url.includes('doubanio')) {
    return `/api/books/${book.id}/cover`
  }
  if (book.cover_url) return book.cover_url
  return `/api/books/${book.id}/cover`
}

/** PDF 封面缓存（id → dataURL） */
const pdfCoverCache = ref(new Map())

/** PDF 渲染锁：防止同一本书重复渲染 */
const pdfRendering = ref(new Set())

/** 判断书籍是否为 PDF 格式 */
function isPdfBook(book) {
  if (!book) return false
  // 优先检查 file_path 扩展名
  const fp = book.file_path || ''
  if (fp.toLowerCase().endsWith('.pdf')) return true
  // 兜底：检查 title 是否以 .pdf 结尾（扫描时 title 来自文件名去扩展名，此处为保险）
  return false
}

/** 刷新 Set 类型的 ref 以触发 Vue 响应式更新 */
function refreshSet(refVal) {
  refVal.value = new Set(refVal.value)
}

/** 封面图片加载失败 — 尝试 PDF 渲染或回退到纯色背景 */
async function onCoverError(bookId) {
  coverFailedIds.value.add(bookId)
  coverLoadedIds.value.delete(bookId)
  refreshSet(coverFailedIds)

  // 尝试 PDF 封面渲染
  const book = store.books.find(b => b.id === bookId)
  if (!isPdfBook(book)) return

  // 检查缓存（可能之前已渲染过）
  if (pdfCoverCache.value.has(bookId)) {
    coverFailedIds.value.delete(bookId)
    refreshSet(coverFailedIds)
    coverLoadedIds.value.add(bookId)
    refreshSet(coverLoadedIds)
    return
  }

  // 防止重复渲染
  if (pdfRendering.value.has(bookId)) return
  pdfRendering.value.add(bookId)

  try {
    console.log(`[BookShelf] 开始渲染 PDF 封面: bookId=${bookId}, file=${book?.file_path}`)
    const dataUrl = await renderPdfCover(bookId)
    if (dataUrl) {
      pdfCoverCache.value.set(bookId, dataUrl)
      pdfCoverCache.value = new Map(pdfCoverCache.value)
      coverFailedIds.value.delete(bookId)
      refreshSet(coverFailedIds)
      coverLoadedIds.value.add(bookId)
      refreshSet(coverLoadedIds)
      console.log(`[BookShelf] PDF 封面渲染成功: bookId=${bookId}`)
    }
  } catch (e) {
    console.warn('[BookShelf] PDF cover render failed, bookId=' + bookId + ':', e)
  } finally {
    pdfRendering.value.delete(bookId)
  }
}

/** 用 pdfjs-dist 渲染 PDF 第一页为封面 */
async function renderPdfCover(bookId) {
  const pdfjs = await import('pdfjs-dist')

  // 配置 worker（与 Reader.vue 保持一致），避免运行时警告
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    try {
      const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
    } catch {
      // worker 加载失败时回退到主线程渲染（性能较差但可用）
      console.warn('[BookShelf] PDF worker 加载失败，回退到主线程渲染')
    }
  }

  const url = `/api/books/${bookId}/file`
  const res = await fetch(url)
  if (!res.ok) throw new Error('fetch PDF file failed: ' + res.status)
  const arrayBuffer = await res.arrayBuffer()
  const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise
  const page = await pdf.getPage(1)
  const viewport = page.getViewport({ scale: 0.4 })
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  canvas.width = viewport.width
  canvas.height = viewport.height
  await page.render({ canvasContext: ctx, viewport }).promise
  return canvas.toDataURL('image/jpeg', 0.8)
}

/** 封面图片加载成功 — 记录 ID，隐藏文字层 */
function onCoverLoad(bookId) {
  coverLoadedIds.value.add(bookId)
  coverFailedIds.value.delete(bookId)
  // 触发响应式更新
  coverLoadedIds.value = new Set(coverLoadedIds.value)
}

/** 打开阅读器 */
function openReader(book) {
  // 路由跳转失败（如懒加载 chunk 404）时兜底硬导航，避免“点了没反应”
  Promise.resolve(router.push({ name: 'Reader', params: { id: book.id } })).catch(() => {
    window.location.assign('/reader/' + book.id)
  })
}

/** 打开文件夹详情 */
function openFolder(folder) {
  router.push({ name: 'FolderDetail', params: { id: folder.id } })
}

/** 全选 / 取消全选 */
function handleSelectAll() {
  const ids = filteredBooks.value.map((b) => b.id)
  if (isAllSelected.value) {
    // 取消全选 - 移除当前过滤列表中的
    store.selectedIds = store.selectedIds.filter(
      (id) => !ids.includes(id)
    )
  } else {
    // 全选 - 合并当前过滤列表
    const newIds = ids.filter((id) => !store.selectedIds.includes(id))
    store.selectedIds.push(...newIds)
  }
}

/** 取消批量模式 */
function handleCancelBatch() {
  store.exitBatchMode()
}

/** 删除自定义分类 */
async function handleRemoveTab(tab) {
  if (!tab.editable || !tab.id) return
  try {
    await store.deleteCategory(tab.id)
    activeTab.value = '全部'
    showToast(t('shelf.toast.categoryDeleted'))
  } catch (err) {
    showToast(t('shelf.toast.deleteCategoryFailed'))
  }
}

/** 添加分类 */
async function handleAddCategory() {
  const name = newCatName.value.trim()
  if (!name) return
  try {
    await store.createCategory({ name })
    showAddCat.value = false
    showToast(t('shelf.toast.categoryAdded'))
  } catch (err) {
    showToast(t('shelf.toast.addCategoryFailed'))
  }
}

/** 触发文件夹选择 */
function triggerFolderInput() {
  folderInputRef.value?.click()
}

/** 文件夹选择回调 */
function handleFolderSelected(event) {
  const files = event.target.files
  if (files && files.length > 0) {
    // 获取第一个文件的相对路径作为文件夹路径
    const firstPath = files[0].webkitRelativePath || ''
    const folderPath = firstPath.split('/')[0] || ''
    if (folderPath) {
      importFolderPath.value = folderPath
    }
  }
}

/** 导入文件夹 */
async function handleImportFolder() {
  if (!importFolderPath.value) return
  try {
    const res = await store.importFolder(importFolderPath.value)
    showImportFolder.value = false
    importFolderPath.value = ''
    // 重新加载数据
    await loadBooks()
    await loadFolders()
    await loadCategories()
    showToast(t('shelf.toast.importSuccess'))
    // 导入完成后自动触发豆瓣匹配（限流每本间隔 500ms）
    autoMatchDouban()
  } catch (err) {
    showToast(t('shelf.toast.importFailed'))
  }
}

/**
 * 自动刮削豆瓣：对所有没有元数据的书籍自动匹配
 * 每本书间隔 500ms 避免请求过快
 */
async function autoMatchDouban() {
  // 筛选没有 author（即未刮削过）的书籍
  const unmatched = store.books.filter(b => !b.author)
  if (unmatched.length === 0) return

  autoMatching.value = true
  autoMatchProgress.value = { current: 0, total: unmatched.length }

  for (const book of unmatched) {
    try {
      await matchDouban(book.id)
      autoMatchProgress.value.current++
    } catch (e) {
      // 单本匹配失败不中断，继续下一本
      console.warn(`自动刮削失败 [${book.title}]:`, e.message)
      autoMatchProgress.value.current++
    }
    // 限流：每本间隔 500ms
    await new Promise(resolve => setTimeout(resolve, 500))
  }

  // 刷新列表
  await loadBooks()
  autoMatching.value = false
  showToast(t('shelf.toast.autoMatchDone', { n: unmatched.length }))
}

/** 批量操作 - 移入分类 */
function handleBatchMoveCategory() {
  showMoveCatModal.value = true
}

/** 确认移入分类 */
async function handleConfirmMoveCategory(categoryId) {
  try {
    await batchUpdateBooks({
      ids: store.selectedIds,
      action: 'move-category',
      category_id: categoryId,
    })
    showMoveCatModal.value = false
    store.exitBatchMode()
    await loadBooks()
    await loadCategories()
    showToast(t('shelf.toast.movedToCategory'))
  } catch (err) {
    showToast(t('shelf.toast.operationFailed'))
  }
}

/** 批量操作 - 标记已读 */
async function handleBatchMarkRead() {
  try {
    await batchUpdateBooks({
      ids: store.selectedIds,
      action: 'mark-read',
    })
    store.exitBatchMode()
    await loadBooks()
    showToast(t('shelf.toast.markedRead'))
  } catch (err) {
    showToast(t('shelf.toast.operationFailed'))
  }
}

/** 批量操作 - 删除 */
async function handleBatchDelete() {
  if (!confirm(t('shelf.confirmBatchDelete', { n: store.selectedIds.length }))) return
  try {
    await batchDeleteBooks(store.selectedIds)
    store.exitBatchMode()
    await loadBooks()
    await loadCategories()
    showToast(t('shelf.toast.deleted'))
  } catch (err) {
    showToast(t('shelf.toast.deleteFailed'))
  }
}

// ==================== 移动端长按手势 ====================
let longPressTimer = null
let longPressTriggered = false
let longPressStartX = 0, longPressStartY = 0

/** 书卡片触摸开始：启动长按定时器 */
function onBookTouchStart(e, book) {
  longPressTriggered = false
  const touch = e.touches?.[0]
  if (!touch) return
  longPressStartX = touch.clientX
  longPressStartY = touch.clientY
  longPressTimer = setTimeout(() => {
    longPressTriggered = true
    // 触发上下文菜单
    openContextMenu({
      preventDefault: () => {},
      stopPropagation: () => {},
      clientX: longPressStartX,
      clientY: longPressStartY,
    }, book)
  }, 500)
}

/** 书卡片触摸移动：取消长按（手指滑动超过阈值） */
function onBookTouchMove(e) {
  const touch = e.touches?.[0]
  if (!touch || !longPressTimer) return
  const dx = Math.abs(touch.clientX - longPressStartX)
  const dy = Math.abs(touch.clientY - longPressStartY)
  if (dx > 10 || dy > 10) {
    clearTimeout(longPressTimer)
    longPressTimer = null
  }
}

/** 书卡片触摸结束：清除长按定时器 */
function onBookTouchEnd() {
  if (longPressTimer) {
    clearTimeout(longPressTimer)
    longPressTimer = null
  }
}

/** 书卡片点击处理（长按触发后阻止误触） */
function handleBookClick(book) {
  if (longPressTriggered) {
    longPressTriggered = false
    return
  }
  if (store.batchMode) store.toggleSelect(book.id)
  else openReader(book)
}

// ==================== 移动端下拉刷新 ====================
const pullRefreshing = ref(false)
const pullDistance = ref(0)
let pullStartY = 0
let pullActive = false

/** 检测虚拟滚动容器是否在顶部 */
function getScrollerTop() {
  const scroller = document.querySelector('.recycle-scroller')
  return scroller ? scroller.scrollTop : 0
}

function onPullStart(e) {
  if (!isMobile.value || pullRefreshing.value) return
  if (getScrollerTop() > 0) return
  const t = e.touches?.[0]
  if (!t) return
  pullStartY = t.clientY
  pullActive = true
}

function onPullMove(e) {
  if (!pullActive || pullRefreshing.value) return
  const t = e.touches?.[0]
  if (!t) return
  const dy = t.clientY - pullStartY
  if (dy > 0) {
    pullDistance.value = Math.min(dy * 0.5, 80)
  }
}

async function onPullEnd() {
  if (!pullActive) return
  pullActive = false
  if (pullDistance.value >= 50) {
    pullRefreshing.value = true
    pullDistance.value = 50
    try { await loadBooks() } catch {}
    pullRefreshing.value = false
  }
  pullDistance.value = 0
}

// ==================== 右键菜单方法 ====================

/** 打开右键菜单（含边界检测，防止移动端超出屏幕） */
function openContextMenu(event, book) {
  event.preventDefault()
  event.stopPropagation()
  const menuW = 180, menuH = 320 // 预估菜单尺寸
  const vw = window.innerWidth, vh = window.innerHeight
  let x = event.clientX, y = event.clientY
  if (x + menuW > vw) x = vw - menuW - 8
  if (y + menuH > vh) y = vh - menuH - 8
  if (x < 8) x = 8
  if (y < 8) y = 8
  contextMenu.value = {
    visible: true,
    x,
    y,
    book
  }
}

/** 关闭右键菜单 */
function closeContextMenu() {
  contextMenu.value = { visible: false, x: 0, y: 0, book: null }
}

/** 切换收藏 */
async function toggleFavorite(book) {
  const isFav = favoriteIds.value.has(book.id)
  try {
    if (isFav) {
      await fetch(`/api/books/${book.id}/favorite`, { method: 'DELETE' })
      favoriteIds.value.delete(book.id)
      showToast(t('shelf.toast.favoriteRemoved'))
    } else {
      await fetch(`/api/books/${book.id}/favorite`, { method: 'POST' })
      favoriteIds.value.add(book.id)
      showToast(t('shelf.toast.favoriteAdded'))
    }
    favoriteIds.value = new Set(favoriteIds.value)
  } catch (e) { showToast(t('shelf.toast.operationFailed')) }
  closeContextMenu()
}

/** 加载收藏列表 */
async function loadFavorites() {
  try {
    const res = await fetch('/api/books/favorites')
    const json = await res.json()
    if (json.code === 0) {
      favoriteIds.value = new Set((json.data || []).map((b) => b.id))
    }
  } catch (e) {}
}

/** 打开推荐弹窗 */
async function openRecommend() {
  recommendRefreshing.value = true
  try {
    const url = recommendCatFilter.value ? `/api/books/random?category_id=${recommendCatFilter.value}&count=6` : '/api/books/random?count=6'
    const res = await fetch(url)
    const json = await res.json()
    if (json.code === 0) { recommendBooks.value = json.data || [] }
  } catch (e) { recommendBooks.value = [] }
  recommendRefreshing.value = false
  recommendVisible.value = true
}

function refreshRecommend() { openRecommend() }

function goToReader(book) { router.push({ name: 'Reader', params: { id: book.id } }) }

/** 右键菜单 - 书籍详情 */
function handleContextDetail() {
  const book = contextMenu.value.book
  closeContextMenu()
  if (!book) return
  detailBook.value = book
}

/** 详情弹窗 - 打开阅读器 */
function openReaderFromDetail() {
  const id = detailBook.value?.id
  detailBook.value = null
  if (id) router.push('/reader/' + id)
}

/** 详情弹窗 - 重新刮削 */
function scrapeFromDetail() {
  const book = detailBook.value
  detailBook.value = null
  if (!book) return
  doubanTargetBook.value = book
  doubanKeyword.value = [book.title, book.author].filter(Boolean).join(' ')
  doubanResults.value = []
  showDoubanModal.value = true
}

/** 右键菜单 - 刮削豆瓣 */
function handleContextDouban() {
  const book = contextMenu.value.book || detailBook.value
  closeContextMenu()
  if (!book) return
  doubanTargetBook.value = book
  // 用书名+作者拼搜索关键词
  doubanKeyword.value = [book.title, book.author].filter(Boolean).join(' ')
  doubanResults.value = []
  showDoubanModal.value = true
  // 自动搜索
  nextTick(() => handleDoubanSearch())
}

/** 右键菜单 - 编辑信息 */
function handleContextEdit() {
  const book = contextMenu.value.book
  closeContextMenu()
  if (!book) return
  editBook.value = book
  editTitle.value = book.title || ''
  editAuthor.value = book.author || ''
  showEditModal.value = true
}

/** 右键菜单 - 移入分类 */
function handleContextMoveCat() {
  const book = contextMenu.value.book
  closeContextMenu()
  if (!book) return
  // 复用已有的批量移入分类逻辑：先把该书设为选中，再打开模态框
  store.selectedIds = [book.id]
  showMoveCatModal.value = true
}

/** 右键菜单 - 删除书籍 */
async function handleContextDelete() {
  const book = contextMenu.value.book
  closeContextMenu()
  if (!book) return
  if (!confirm(t('shelf.confirmDeleteBook', { title: book.title }))) return
  try {
    await deleteBook(book.id)
    await loadBooks()
    await loadCategories()
    showToast(t('shelf.toast.deleted'))
  } catch (err) {
    showToast(t('shelf.toast.deleteFailed'))
  }
}

// ==================== 豆瓣刮削方法 ====================

/** 搜索豆瓣 */
async function handleDoubanSearch() {
  const keyword = doubanKeyword.value.trim()
  if (!keyword) return
  doubanLoading.value = true
  doubanResults.value = []
  doubanErrorMsg.value = ''
  try {
    const res = await searchDouban(keyword)
    // 后端返回格式: { code: 0, data: [...] } 或 { code: -1, data: null, message: '...' }
    if (res.code === 0 && res.data) {
      // douban-api 可能返回 { results: [...] } 或直接返回数组
      const results = Array.isArray(res.data) ? res.data : (res.data.results || res.data.list || [])
      doubanResults.value = results
    } else {
      doubanErrorMsg.value = res.message || t('shelf.doubanSearchFailed')
      doubanResults.value = []
    }
  } catch (err) {
    console.error('豆瓣搜索失败:', err)
    doubanErrorMsg.value = t('shelf.doubanNetworkError')
    showToast(t('shelf.toast.searchFailed'))
  } finally {
    doubanLoading.value = false
  }
}

/** 应用豆瓣结果到书籍 */
async function handleApplyDoubanResult(result, index) {
  const book = doubanTargetBook.value
  if (!book) return
  doubanApplying.value = index
  try {
    await applyDoubanMeta(book.id, {
      title: result.title,
      author: result.author,
      cover: result.cover || result.coverUrl || '',
      cover_url: result.cover || result.coverUrl || '',
      summary: result.summary || result.description || '',
      description: result.summary || result.description || '',
      rating: result.rating,
      isbn: result.isbn,
      publisher: result.publisher || '',
      pubdate: result.pubdate || ''
    })
    showDoubanModal.value = false
    doubanTargetBook.value = null
    await loadBooks()
    showToast(t('shelf.toast.metaUpdated'))
  } catch (err) {
    console.error('应用豆瓣数据失败:', err)
    showToast(t('shelf.toast.applyFailed'))
  } finally {
    doubanApplying.value = null
  }
}

// ==================== 编辑信息方法 ====================

/** 保存编辑信息 */
async function handleSaveEdit() {
  const book = editBook.value
  if (!book) return
  const title = editTitle.value.trim()
  const author = editAuthor.value.trim()
  if (!title) {
    showToast(t('shelf.toast.titleRequired'))
    return
  }
  try {
    await updateBook(book.id, { title, author })
    showEditModal.value = false
    await loadBooks()
    showToast(t('shelf.toast.infoUpdated'))
  } catch (err) {
    console.error('更新书籍信息失败:', err)
    showToast(t('shelf.toast.updateFailed'))
  }
}

// ==================== Toast ====================

function showToast(msg) {
  if (toastTimer.value) clearTimeout(toastTimer.value)
  toastMsg.value = msg
  toastTimer.value = setTimeout(() => {
    toastMsg.value = ''
    toastTimer.value = null
  }, 2000)
}
</script>
