<template>
  <div
    ref="rootRef"
    class="reader-root af relative flex flex-col"
    :data-theme="readerTheme"
    style="height:100vh; overflow:hidden;"
  >
    <!-- ==================== 阅读区域（flex-1 自适应剩余空间） ==================== -->
    <div
        ref="readerAreaRef"
        class="relative flex-1 min-h-0 overflow-hidden"
        style="background:var(--r-bg); padding-top:calc(40px + env(safe-area-inset-top));"
        @touchstart.passive="onReaderTouchStart"
        @touchend.passive="onReaderTouchEnd"
      >
      <!-- 常显顶部栏：返回 | 章节标题 | 菜单 -->
      <div class="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-4 py-2.5 pointer-events-none" style="padding-top: calc(10px + env(safe-area-inset-top));">
        <button @click="goBack" class="pointer-events-auto w-8 h-8 rounded-full flex items-center justify-center rhover tr" style="background:var(--r-panel); border:1px solid var(--r-border);" title="返回书架">
          <svg class="w-4 h-4 rt2" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M15 19l-7-7 7-7"/></svg>
        </button>
        <span class="text-[15px] font-medium rt3 max-w-[40vw] truncate">{{ store.chapterTitle || store.currentBook?.title || '' }}</span>
        <button @click="panelVisible = true" class="pointer-events-auto w-8 h-8 rounded-full flex items-center justify-center rhover tr" style="background:var(--r-panel); border:1px solid var(--r-border);" title="菜单">
          <svg class="w-4 h-4 rt2" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg>
        </button>
      </div>

      <!-- 加载中 -->
      <div v-if="loading && !errorMsg" class="absolute inset-0 flex items-center justify-center z-10">
        <div class="px-4 py-2 rounded-full text-[12px] rt3 shadow" style="background:var(--r-panel);">
          {{ converting ? '正在转换格式...' : loadingMsg }}
        </div>
      </div>

      <!-- 错误提示 -->
      <div v-if="errorMsg" class="absolute inset-0 flex items-center justify-center z-20">
        <div class="max-w-md px-6 py-5 rounded-xl text-center shadow-lg" style="background:var(--r-panel); border:1px solid var(--r-border);">
          <p class="text-[14px] rt2 font-medium mb-2">加载失败</p>
          <p class="text-[12px] rt3 leading-relaxed mb-4">{{ errorMsg }}</p>
          <button @click.stop="goBack" class="px-4 py-1.5 text-[12px] rt2 rounded-md rhover tr" style="border:1px solid var(--r-border);">返回书架</button>
        </div>
      </div>

      <!-- EPUB 容器：填满阅读区域 -->
      <div v-show="fmtIsEpubLike && !errorMsg" ref="bookRef" class="absolute inset-0"></div>

      <!-- TXT 容器 -->
      <div v-if="format === 'txt' && !errorMsg" ref="txtScrollRef" class="absolute inset-0 overflow-y-auto">
        <div
          class="rtxt serif max-w-3xl mx-auto px-5 md:px-10 py-8"
          :style="readerTextStyle"
          style="min-height:100%; white-space:pre-wrap; word-break:break-word;"
          v-html="txtRenderHtml"
          @mouseup="handleTxtMouseup"
          @contextmenu.prevent
        ></div>
      </div>

      <!-- PDF 容器 -->
      <div v-if="format === 'pdf' && !errorMsg" class="absolute inset-0 overflow-y-auto flex items-center justify-center py-6" ref="pdfContainerRef">
        <div class="flex items-center justify-center gap-2">
          <canvas ref="pdfCanvas" style="box-shadow:0 2px 12px rgba(0,0,0,0.15);"></canvas>
          <canvas v-if="doublePage && pdfPageNum < pdfTotal" ref="pdfCanvasRight" style="box-shadow:0 2px 12px rgba(0,0,0,0.15);"></canvas>
        </div>
      </div>

      <!-- 漫画容器 -->
      <div v-if="fmtIsComic && !errorMsg" class="absolute inset-0 flex items-center justify-center overflow-hidden gap-1">
        <img
          v-if="comicTotal > 0"
          :src="getComicImageUrl(comicPageIdx)"
          class="comic-page-img"
          :style="doublePage ? 'max-width:49.5%;' : 'max-width:100%;'"
          loading="eager"
          @load="comicImageLoaded"
        />
        <img
          v-if="doublePage && comicPageIdx + 1 < comicTotal"
          :src="getComicImageUrl(comicPageIdx + 1)"
          class="comic-page-img"
          style="max-width:49.5%;"
          loading="eager"
        />
        <div v-if="comicTotal === 0 && !loading" class="text-center py-20 rt3 text-[12px]">暂无图片</div>
      </div>

      <!-- 常显页码 -->
      <div v-if="fmtIsEpubLike || fmtIsPdf || fmtIsComic" class="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 text-[10px] rt3">
        {{ pageInfoText }}
      </div>

      <!-- 翻页按钮：左下角（上一页） -->
      <div v-if="fmtIsEpubLike || fmtIsPdf || fmtIsComic || format === 'txt'" class="absolute bottom-14 left-4 z-10">
        <button
          @click="prevPage"
          class="w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 hover:scale-110 rt2"
          style="background:rgba(0,0,0,0.06); backdrop-filter:blur(4px); border:1px solid rgba(0,0,0,0.08);"
          title="上一页"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M15 19l-7-7 7-7"/></svg>
        </button>
      </div>

      <!-- 翻页按钮：右下角（下一页） -->
      <div v-if="fmtIsEpubLike || fmtIsPdf || fmtIsComic || format === 'txt'" class="absolute bottom-14 right-4 z-10">
        <button
          @click="nextPage"
          class="w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 hover:scale-110 rt2"
          style="background:rgba(0,0,0,0.06); backdrop-filter:blur(4px); border:1px solid rgba(0,0,0,0.08);"
          title="下一页"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M9 5l7 7-7 7"/></svg>
        </button>
      </div>

      <!-- 底部进度条 -->
      <div class="absolute bottom-0 left-0 right-0 z-10 cursor-pointer group"
        ref="progressBarRef" @mousedown="startProgressDrag"
        style="padding-bottom: env(safe-area-inset-bottom);">
        <div class="h-[3px] transition-all duration-200 group-hover:h-[6px]" style="background:var(--r-border);">
          <div class="h-full rounded-full tr" :style="{ width: readerProgressDisplay + '%' }" style="background:var(--r-accent);"></div>
        </div>
        <div class="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
          :style="{ left: `calc(${readerProgressDisplay}% - 5px)` }" style="background:var(--r-accent);"></div>
      </div>
    </div>

    <!-- ==================== 右侧面板遮罩 ==================== -->
    <div v-if="panelVisible" class="absolute inset-0 z-[35]" @click="panelVisible = false"></div>

    <!-- ==================== 右侧面板 ==================== -->
    <div
      class="reader-panel absolute z-40 flex flex-col rpanel transition-transform duration-300 ease-in-out"
      :class="[
        isMobile 
          ? 'left-0 right-0 bottom-0 h-[70vh] rounded-t-2xl border-t' 
          : 'top-0 right-0 bottom-0 w-[360px] max-w-[90vw] border-l',
        panelVisible 
          ? (isMobile ? 'translate-y-0' : 'translate-x-0') 
          : (isMobile ? 'translate-y-full pointer-events-none' : 'translate-x-full pointer-events-none')
      ]"
      style="border-color:var(--r-border);"
    >
      <!-- 移动端拖拽指示条 -->
      <div v-if="isMobile" class="flex justify-center pt-2 pb-1 shrink-0">
        <div class="w-10 h-1 rounded-full bg-gray-300 dark:bg-gray-600"></div>
      </div>

      <!-- 面板标题 + 关闭 -->
      <div class="flex items-center justify-between px-4 h-10 border-b shrink-0" style="border-color:var(--r-border);">
        <span class="text-[12px] font-medium rt">{{ panelTabs.find(t => t.id === activePanel)?.label || '' }}</span>
        <button @click="panelVisible = false" class="p-1 rounded-md rhover tr rt3">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>

      <!-- Tabs -->
      <div class="flex border-b shrink-0 px-1 overflow-x-auto noscroll" style="border-color:var(--r-border);">
        <button v-for="pt in panelTabs" :key="pt.id"
          @click="activePanel = pt.id"
          class="py-2 text-[11px] font-medium text-center tr"
          :class="[isMobile ? 'shrink-0 px-3' : 'flex-1', activePanel === pt.id ? 'rt border-b-2' : 'rt3 hover:opacity-80']"
          :style="activePanel === pt.id ? 'border-color:var(--r-accent); color:var(--r-text);' : ''"
        >{{ pt.label }}</button>
      </div>

      <div class="flex-1 overflow-y-auto noscroll">
        <!-- ===== 设置面板 ===== -->
        <div v-if="activePanel === 'settings'" class="p-4 space-y-3">
          <div v-if="fmtIsText">
            <label class="text-[10px] font-medium rt3 tracking-wide mb-2 block">语音朗读</label>
            <button @click="toggleTTS"
              class="w-full py-2 text-[11px] rounded-md border tr flex items-center justify-center gap-1.5"
              :class="ttsPlaying ? 'bg-gray-800 text-white border-gray-800' : 'border-gray-300 rt2 rhover'">
              {{ ttsPlaying ? '暂停朗读' : '开始朗读' }}
            </button>
          </div>

          <template v-if="fmtIsPdf">
            <div>
              <label class="text-[10px] font-medium rt3 tracking-wide mb-2 block">缩放 <span class="font-normal">{{ Math.round(pdfZoom * 100) }}%</span></label>
              <div class="flex items-center gap-2">
                <button @click="pdfSetZoom(pdfZoom - 0.2)" class="w-6 h-6 rounded flex items-center justify-center text-[9px] border border-gray-300 rt2 rhover tr">-</button>
                <input type="range" :value="pdfZoom" min="0.5" max="4" step="0.1" @input="pdfSetZoom($event.target.value)" class="flex-1">
                <button @click="pdfSetZoom(pdfZoom + 0.2)" class="w-6 h-6 rounded flex items-center justify-center text-[11px] border border-gray-300 rt2 rhover tr">+</button>
              </div>
            </div>
            <div>
              <label class="text-[10px] font-medium rt3 tracking-wide mb-2 block">跳转页码 <span class="font-normal">共 {{ pdfTotal }} 页</span></label>
              <div class="flex items-center gap-2">
                <input type="number" min="1" :max="pdfTotal" v-model.number="pdfJumpInput" class="flex-1 px-2 py-1 rounded-md text-[11px] rt border" style="background:var(--r-hover); border-color:transparent;">
                <button @click="pdfGotoPage(pdfJumpInput)" class="px-3 py-1 text-[10px] rounded-md text-white" style="background:var(--r-accent);">跳转</button>
              </div>
            </div>
          </template>

          <!-- 主题 -->
          <div v-if="fmtIsText || fmtIsComic" class="rounded-lg border" style="border-color:var(--r-border);">
            <button @click="settingsCollapsed.theme = !settingsCollapsed.theme" class="w-full flex items-center justify-between px-3 py-2 text-[10px] font-medium rt2">
              <span>主题配色 / 夜间模式</span>
              <svg class="w-3 h-3 rt3 transition-transform" :class="settingsCollapsed.theme ? '' : 'rotate-180'" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M19 9l-7 7-7-7"/></svg>
            </button>
            <div v-show="!settingsCollapsed.theme" class="px-3 pb-3 space-y-2.5">
              <div class="flex gap-2 flex-wrap">
                <button v-for="t in themes" :key="t.id" @click="setTheme(t.id)" class="flex flex-col items-center gap-1">
                  <div class="w-7 h-7 rounded-lg border-2 tr" :class="[t.bgClass, readerTheme === t.id ? 'border-gray-700 shadow-sm' : 'border-gray-300']"></div>
                  <span class="text-[8px]" :class="readerTheme === t.id ? 'rt font-medium' : 'rt3'">{{ t.label }}</span>
                </button>
              </div>
              <div class="flex gap-1">
                <button @click="setNightAuto('off')" class="flex-1 py-[3px] rounded-md text-[9px] border tr" :class="nightAuto === 'off' ? 'bg-gray-800 text-white border-gray-800' : 'border-gray-300 rt2 rhover'">关闭</button>
                <button @click="setNightAuto('20')" class="flex-1 py-[3px] rounded-md text-[9px] border tr" :class="nightAuto === '20' ? 'bg-gray-800 text-white border-gray-800' : 'border-gray-300 rt2 rhover'">20:00</button>
                <button @click="setNightAuto('21')" class="flex-1 py-[3px] rounded-md text-[9px] border tr" :class="nightAuto === '21' ? 'bg-gray-800 text-white border-gray-800' : 'border-gray-300 rt2 rhover'">21:00</button>
                <button @click="setNightAuto('22')" class="flex-1 py-[3px] rounded-md text-[9px] border tr" :class="nightAuto === '22' ? 'bg-gray-800 text-white border-gray-800' : 'border-gray-300 rt2 rhover'">22:00</button>
              </div>
            </div>
          </div>

          <!-- 字体 -->
          <div v-if="fmtIsText" class="rounded-lg border" style="border-color:var(--r-border);">
            <button @click="settingsCollapsed.font = !settingsCollapsed.font" class="w-full flex items-center justify-between px-3 py-2 text-[10px] font-medium rt2">
              <span>字体 / 字号</span>
              <svg class="w-3 h-3 rt3 transition-transform" :class="settingsCollapsed.font ? '' : 'rotate-180'" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M19 9l-7 7-7-7"/></svg>
            </button>
            <div v-show="!settingsCollapsed.font" class="px-3 pb-3 space-y-2.5">
              <div class="flex flex-wrap gap-1.5 items-center">
                <button v-for="f in fontList" :key="f" @click="setFont(f)"
                  class="px-2 py-[3px] text-[10px] rounded-md border tr"
                  :class="activeFont === f ? 'bg-gray-800 text-white border-gray-800' : 'border-gray-300 rt2'">{{ f }}</button>
                <label class="inline-flex items-center gap-1 px-2 py-[3px] text-[9px] rt2 rounded-md cursor-pointer tr border border-dashed border-gray-300 hover:border-gray-400">
                  <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
                  上传
                  <input type="file" accept=".ttf,.otf,.woff,.woff2" class="hidden" @change="uploadFont">
                </label>
              </div>
              <div class="flex items-center gap-2">
                <span class="text-[10px] rt3 whitespace-nowrap">{{ fontSize }}px</span>
                <input type="range" v-model.number="fontSize" min="12" max="30" step="1" class="flex-1" @input="onFontSizeInput">
              </div>
            </div>
          </div>

          <!-- 行间距 & 字重 -->
          <div v-if="fmtIsText" class="rounded-lg border" style="border-color:var(--r-border);">
            <button @click="settingsCollapsed.layout = !settingsCollapsed.layout" class="w-full flex items-center justify-between px-3 py-2 text-[10px] font-medium rt2">
              <span>行间距 / 字重</span>
              <svg class="w-3 h-3 rt3 transition-transform" :class="settingsCollapsed.layout ? '' : 'rotate-180'" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M19 9l-7 7-7-7"/></svg>
            </button>
            <div v-show="!settingsCollapsed.layout" class="px-3 pb-3 space-y-2.5">
              <div>
                <span class="text-[9px] rt3 mb-1 block">行间距</span>
                <div class="flex gap-1">
                  <button v-for="lh in [1.5, 1.8, 2.0, 2.2, 2.5]" :key="lh" @click="setLineHeight(lh)"
                    class="flex-1 py-[3px] rounded-md text-[10px] border tr"
                    :class="lineHeight === lh ? 'bg-gray-800 text-white border-gray-800' : 'border-gray-300 rt2 rhover'">{{ lh }}</button>
                </div>
              </div>
              <div>
                <span class="text-[9px] rt3 mb-1 block">字重</span>
                <div class="flex gap-1">
                  <button v-for="w in [300, 400, 500, 600, 700]" :key="w" @click="fontWeight = w; injectIframeStyle(); persistSettings()"
                    class="flex-1 py-[3px] rounded-md text-[10px] border tr"
                    :class="fontWeight === w ? 'bg-gray-800 text-white border-gray-800' : 'border-gray-300 rt2 rhover'">{{ w }}</button>
                </div>
              </div>
            </div>
          </div>

          <!-- 繁简切换 -->
          <div v-if="fmtIsText" class="rounded-lg border" style="border-color:var(--r-border);">
            <button @click="settingsCollapsed.traditional = !settingsCollapsed.traditional" class="w-full flex items-center justify-between px-3 py-2 text-[10px] font-medium rt2">
              <span>繁简切换</span>
              <svg class="w-3 h-3 rt3 transition-transform" :class="settingsCollapsed.traditional ? '' : 'rotate-180'" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M19 9l-7 7-7-7"/></svg>
            </button>
            <div v-show="!settingsCollapsed.traditional" class="px-3 pb-3 space-y-2.5">
              <div class="flex gap-1">
                <button @click="traditionalMode = false; applyTraditionalMode(); persistSettings()"
                  class="flex-1 py-[3px] rounded-md text-[10px] border tr"
                  :class="!traditionalMode ? 'bg-gray-800 text-white border-gray-800' : 'border-gray-300 rt2 rhover'">简体</button>
                <button @click="traditionalMode = true; applyTraditionalMode(); persistSettings()"
                  class="flex-1 py-[3px] rounded-md text-[10px] border tr"
                  :class="traditionalMode ? 'bg-gray-800 text-white border-gray-800' : 'border-gray-300 rt2 rhover'">繁体</button>
              </div>
            </div>
          </div>

          <!-- 排版：段间距 -->
          <div v-if="fmtIsText" class="rounded-lg border" style="border-color:var(--r-border);">
            <button @click="settingsCollapsed.spacing = !settingsCollapsed.spacing" class="w-full flex items-center justify-between px-3 py-2 text-[10px] font-medium rt2">
              <span>段间距</span>
              <svg class="w-3 h-3 rt3 transition-transform" :class="settingsCollapsed.spacing ? '' : 'rotate-180'" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M19 9l-7 7-7-7"/></svg>
            </button>
            <div v-show="!settingsCollapsed.spacing" class="px-3 pb-3 space-y-2.5">
              <div>
                <span class="text-[9px] rt3 mb-1 block">段间距</span>
                <div class="flex gap-1">
                  <button v-for="ps in [0.5, 1.0, 1.5, 2.0]" :key="ps" @click="setParagraphSpacing(ps)"
                    class="flex-1 py-[3px] rounded-md text-[10px] border tr"
                    :class="paragraphSpacing === ps ? 'bg-gray-800 text-white border-gray-800' : 'border-gray-300 rt2 rhover'">{{ ps }}em</button>
                </div>
              </div>
            </div>
          </div>

          <!-- 阅读模式 & 显示方式 -->
          <div v-if="fmtIsText || fmtIsComic" class="rounded-lg border" style="border-color:var(--r-border);">
            <button @click="settingsCollapsed.mode = !settingsCollapsed.mode" class="w-full flex items-center justify-between px-3 py-2 text-[10px] font-medium rt2">
              <span>阅读模式 / 显示方式</span>
              <svg class="w-3 h-3 rt3 transition-transform" :class="settingsCollapsed.mode ? '' : 'rotate-180'" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M19 9l-7 7-7-7"/></svg>
            </button>
            <div v-show="!settingsCollapsed.mode" class="px-3 pb-3 space-y-2.5">
              <div v-if="fmtIsText && format !== 'txt'">
                <span class="text-[9px] rt3 mb-1 block">阅读模式</span>
                <div class="flex gap-1">
                  <button v-for="m in ['滚动', '翻页']" :key="m" @click="setPageMode(m)"
                    class="flex-1 py-[3px] rounded-md text-[10px] border tr"
                    :class="pageMode === m ? 'bg-gray-800 text-white border-gray-800' : 'border-gray-300 rt2 rhover'">{{ m }}</button>
                </div>
              </div>
              <div v-if="!fmtIsText || format !== 'txt'">
                <span class="text-[9px] rt3 mb-1 block">显示方式</span>
                <div class="flex gap-1">
                  <button @click="setDisplayMode(false)" class="flex-1 py-[3px] rounded-md text-[10px] border tr" :class="!doublePage ? 'bg-gray-800 text-white border-gray-800' : 'border-gray-300 rt2 rhover'">单页</button>
                  <button @click="setDisplayMode(true)" class="flex-1 py-[3px] rounded-md text-[10px] border tr" :class="doublePage ? 'bg-gray-800 text-white border-gray-800' : 'border-gray-300 rt2 rhover'">双页</button>
                </div>
              </div>
            </div>
          </div>

          <button @click="resetSettings" class="w-full py-1.5 text-[10px] rt2 rounded-md border border-gray-300 rhover tr">恢复默认设置</button>
        </div>

        <!-- ===== 目录面板 ===== -->
        <div v-if="activePanel === 'catalog'" class="p-4">
          <input v-model="catalogSearch" placeholder="搜索章节..."
            class="w-full px-3 py-1.5 rounded-lg text-[11px] rt border tr mb-3"
            style="background:var(--r-hover); border-color:transparent;">
          <div v-if="loading" class="text-center py-8 rt3 text-[11px]">加载目录中...</div>
          <div v-else class="space-y-0.5">
            <div v-for="(ch, ci) in filteredChapters" :key="ci"
              @click="jumpToChapter(ci)"
              class="flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer tr text-[11px]"
              :class="ci === currentChapterIndex ? 'rt' : 'rt2 rhover'">
              <span class="w-4 text-center rt3 font-mono text-[9px]">{{ ci + 1 }}</span>
              <span class="flex-1 truncate">{{ ch.label }}</span>
              <span v-if="ci < currentChapterIndex" style="color:var(--r-accent);" class="text-[9px]">&#10003;</span>
            </div>
          </div>
          <div v-if="!loading && filteredChapters.length === 0" class="text-center py-8 rt3 text-[11px]">暂无章节</div>
        </div>

        <!-- ===== 搜索面板 ===== -->
        <div v-if="activePanel === 'search'" class="p-4 space-y-3">
          <div class="flex gap-2">
            <input v-model="searchQuery" @keyup.enter="doSearch" placeholder="搜索书内内容..." class="flex-1 px-3 py-1.5 text-[11px] rounded-lg border" style="border-color:var(--r-border); background:var(--r-bg);">
            <button @click="doSearch" class="px-3 py-1.5 text-[11px] rounded-lg rhover tr" style="background:var(--r-accent); color:white;">搜索</button>
          </div>
          <div v-if="searchResults.length > 0" class="space-y-1">
            <div v-for="(r, i) in searchResults" :key="i" @click="jumpToSearchResult(i)" class="p-2 rounded-lg cursor-pointer text-[10px] rt2 tr" :class="i === searchIndex ? 'bg-gray-100' : 'hover:bg-gray-50'" style="border:1px solid var(--r-border);">
              <p class="line-clamp-2">{{ r.excerpt }}</p>
            </div>
          </div>
        </div>

        <!-- ===== 笔记面板 ===== -->
        <div v-if="activePanel === 'notes'" class="p-4">
          <div class="flex items-center justify-between mb-3">
            <div class="flex items-center gap-2">
              <span class="text-[11px] rt3">{{ store.notes.length }}条笔记</span>
              <button @click="notesGroupBy = notesGroupBy === 'time' ? 'chapter' : 'time'; persistSettings()" class="text-[9px] px-1.5 py-0.5 rounded rt3 border tr" style="border-color:var(--r-border);">
                {{ notesGroupBy === 'time' ? '按章节' : '按时间' }}
              </button>
            </div>
            <button v-if="store.notes.length > 0" @click="exportNotes" class="text-[10px] px-2 py-1 rounded-md rhover tr" style="color:var(--r-accent);">导出</button>
          </div>
          <!-- 按章节分组 -->
          <template v-if="groupedNotes">
            <div v-for="(notes, ch) in groupedNotes" :key="ch" class="mb-3">
              <div class="text-[10px] font-medium rt2 mb-1.5 px-1" style="color:var(--r-accent);">{{ ch }} ({{ notes.length }})</div>
              <div class="space-y-2">
                <div v-for="(n, ni) in notes" :key="ni" class="p-2.5 rounded-lg tr" :class="noteColorClass(n.color || 'y')">
                  <p class="text-[11px] leading-relaxed rt">"{{ n.text }}"</p>
                  <p v-if="n.note" class="text-[10px] mt-1 pl-2 rt2" style="border-left:2px solid var(--r-border);">{{ n.note }}</p>
                  <div class="flex items-center justify-between mt-1.5">
                    <p class="text-[9px] rt3">{{ n.time || '' }}</p>
                    <div class="flex items-center gap-1">
                      <button @click="startEditNote(n)" class="text-[9px] rt3 hover:opacity-70 tr" style="color:var(--r-accent);">编辑</button>
                      <button @click="removeNote(n.id)" class="text-[9px] rt3 hover:opacity-70 tr">删除</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </template>
          <!-- 按时间（默认） -->
          <template v-else>
            <div class="space-y-2">
              <div v-for="(n, ni) in store.notes" :key="ni" class="p-2.5 rounded-lg tr" :class="noteColorClass(n.color || 'y')">
                <p class="text-[11px] leading-relaxed rt">"{{ n.text }}"</p>
                <p v-if="n.note" class="text-[10px] mt-1 pl-2 rt2" style="border-left:2px solid var(--r-border);">{{ n.note }}</p>
                <div class="flex items-center justify-between mt-1.5">
                  <p class="text-[9px] rt3">{{ n.chapter || '' }}</p>
                  <div class="flex items-center gap-1">
                    <button @click="startEditNote(n)" class="text-[9px] rt3 hover:opacity-70 tr" style="color:var(--r-accent);">编辑</button>
                    <button @click="removeNote(n.id)" class="text-[9px] rt3 hover:opacity-70 tr">删除</button>
                  </div>
                </div>
              </div>
            </div>
          </template>
          <div v-if="store.notes.length === 0" class="text-center py-8 rt3 text-[11px]">选中文字即可添加笔记</div>
          <!-- 编辑笔记弹层 -->
          <div v-if="editingNote" class="fixed inset-0 z-[95] flex items-center justify-center" @click.self="editingNote = null">
            <div class="fixed inset-0 bg-black/30"></div>
            <div class="relative z-10 w-[420px] max-w-[90vw] rounded-xl shadow-2xl p-5 space-y-4" style="background:var(--r-panel); border:1px solid var(--r-border);">
              <div class="flex items-center justify-between">
                <h3 class="text-[13px] font-medium rt">编辑笔记</h3>
                <button @click="editingNote = null" class="p-1 rounded-md rhover tr rt3"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M6 18L18 6M6 6l12 12" /></svg></button>
              </div>
              <div>
                <label class="text-[10px] rt3 mb-1 block">原文</label>
                <div class="text-[11px] rt2 p-2.5 rounded-lg max-h-16 overflow-y-auto" style="background:var(--r-hover);">{{ editingNote.text }}</div>
              </div>
              <div>
                <label class="text-[10px] rt3 mb-1 block">标注颜色</label>
                <div class="flex items-center gap-1">
                  <button v-for="c in highlightColors" :key="c.id" @click="editingNote.color = c.id"
                    class="w-5 h-5 rounded-full border tr" :class="editingNote.color === c.id ? 'ring-2 ring-offset-1' : ''"
                    :style="{ background: c.color, borderColor: 'var(--r-border)' }"></button>
                </div>
              </div>
              <div>
                <label class="text-[10px] rt3 mb-1 block">批注内容</label>
                <textarea v-model="editingNote.note" placeholder="输入批注..." class="w-full px-3 py-2 rounded-lg text-[11px] rt border resize-none" style="background:var(--r-hover); border-color:transparent; min-height:80px;" rows="3"></textarea>
              </div>
              <div class="flex justify-end gap-2">
                <button @click="editingNote = null" class="px-3 py-1.5 text-[11px] rt2 rounded-md border rhover tr" style="border-color:var(--r-border);">取消</button>
                <button @click="saveEditNote" class="px-4 py-1.5 text-[11px] text-white rounded-md tr" style="background:var(--r-accent);">保存</button>
              </div>
            </div>
          </div>
        </div>

        <!-- ===== AI 面板 ===== -->
        <div v-if="activePanel === 'ai'" class="flex flex-col" style="height:100%;">
          <div class="flex-1 overflow-y-auto noscroll p-4 space-y-3">
            <div v-for="(msg, mi) in aiMessages" :key="mi" class="flex gap-2" :class="msg.role === 'user' ? 'justify-end' : 'justify-start'">
              <div class="max-w-[85%] px-3 py-2 text-[11px] leading-relaxed" :class="msg.role === 'user' ? 'ai-u' : 'ai-b'">
                <span v-if="msg.loading" class="flex items-center gap-1 py-0.5">
                  <span class="w-1 h-1 rounded-full bg-current" style="animation:pulse 1s infinite;"></span>
                  <span class="w-1 h-1 rounded-full bg-current" style="animation:pulse 1s .2s infinite;"></span>
                  <span class="w-1 h-1 rounded-full bg-current" style="animation:pulse 1s .4s infinite;"></span>
                </span>
                <span v-else>{{ msg.content }}</span>
              </div>
            </div>
          </div>
          <div class="p-3 shrink-0 border-t" style="border-color:var(--r-border);">
            <div class="flex gap-2">
              <input v-model="aiInput" @keyup.enter="sendAI" placeholder="询问关于本章内容..."
                class="flex-1 px-3 py-1.5 rounded-lg text-[11px] rt border tr" style="background:var(--r-hover); border-color:transparent;">
              <button @click="sendAI" :disabled="!aiInput.trim() || aiLoading" class="px-3 py-1.5 rounded-lg text-[11px] font-medium text-white disabled:opacity-30 tr" style="background:var(--r-accent);">发送</button>
            </div>
          </div>
        </div>

        <!-- ===== 书签面板 ===== -->
        <div v-if="activePanel === 'bookmarks'" class="p-4">
          <div v-for="(bm, bi) in store.bookmarks" :key="bi"
            @click="jumpToBookmark(bm)"
            class="flex items-start gap-2 py-2.5 rounded-lg cursor-pointer hover:bg-black/5 tr">
            <svg class="w-3.5 h-3.5 mt-0.5 shrink-0" style="color:var(--r-accent);" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
            <div class="flex-1 min-w-0">
              <p class="text-[11px] rt truncate">{{ bm.title || '书签' }}</p>
              <p class="text-[10px] rt3">{{ bm.time || '' }}</p>
            </div>
            <button @click="removeBookmark(bm.id)" class="text-[9px] rt3 hover:opacity-70 tr shrink-0">删除</button>
          </div>
          <div v-if="store.bookmarks.length === 0" class="text-center py-8 rt3 text-[11px]">暂无书签</div>
        </div>
      </div>
    </div>

    <!-- ==================== 选中菜单 ==================== -->
    <Transition name="selection-menu">
    <div v-if="selectionMenu.visible" class="fixed z-[90]" :style="menuPositionStyle" @mousedown.stop>
      <!-- 背景层（关闭菜单） -->
      <div class="fixed inset-0 z-[-1]" @mousedown="closeSelectionMenu"></div>
      <!-- 菜单主体 -->
      <div class="relative bg-white rounded-xl shadow-2xl border border-gray-100 overflow-hidden" style="min-width:320px;">
        <!-- 颜色高亮行 -->
        <div class="flex items-center gap-1.5 px-3 py-2 bg-gray-50/50">
          <svg class="w-3.5 h-3.5 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M9.53 16.122a3 3 0 00-5.78 1.128 2.25 2.25 0 01-2.4 2.245 4.5 4.5 0 008.4-2.245c0-.399-.078-.78-.22-1.128zm0 0a15.998 15.998 0 003.388-1.62m-5.043-.025a15.994 15.994 0 011.622-3.395m3.42 3.42a15.995 15.995 0 004.764-4.648l3.876-5.814a1.151 1.151 0 00-1.597-1.597L14.146 6.32a15.996 15.996 0 00-4.649 4.763m3.42 3.42a6.776 6.776 0 00-3.42-3.42" /></svg>
          <span class="text-[10px] text-gray-400 mr-0.5">标注</span>
          <div class="flex items-center gap-1">
            <button v-for="c in highlightColors" :key="c.id" @click.stop="applyHighlight(c.id)"
              class="w-5 h-5 rounded-full border-2 border-white shadow-sm tr hover:scale-125 transition-transform"
              :style="{ background: c.color }" :title="c.label"></button>
          </div>
        </div>
        <!-- 操作按钮行 -->
        <div class="flex items-center px-1 py-1">
          <button @click.stop="openNoteModalWithColor('y')" class="flex-1 flex items-center justify-center gap-1 py-2 text-[11px] text-gray-600 rounded-lg hover:bg-gray-50 tr">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125" /></svg>
            笔记
          </button>
          <button @click.stop="lookupWord" class="flex-1 flex items-center justify-center gap-1 py-2 text-[11px] text-gray-600 rounded-lg hover:bg-gray-50 tr">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M12 6.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 12.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 18.75a.75.75 0 110-1.5.75.75 0 010 1.5z" /><path d="M7.5 3.75h9A1.5 1.5 0 0118 5.25v13.5a1.5 1.5 0 01-1.5 1.5h-9A1.5 1.5 0 016 18.75V5.25A1.5 1.5 0 017.5 3.75z" /></svg>
            查字典
          </button>
          <button @click.stop="translateSelection" class="flex-1 flex items-center justify-center gap-1 py-2 text-[11px] text-gray-600 rounded-lg hover:bg-gray-50 tr">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><path d="M10.5 21l5.25-11.25L21 21m-9-3h7.5M3 5.621a48.474 48.474 0 016-.371m0 0c1.12 0 2.233.038 3.334.114M9 5.25V3m3.334 2.364C11.176 10.658 7.69 15.08 3 17.502m9.334-12.138c.896.061 1.785.147 2.666.257m-4.589 8.495a18.023 18.023 0 01-3.827-5.802" /></svg>
            翻译
          </button>
          <button @click.stop="searchSelection" class="flex-1 flex items-center justify-center gap-1 py-2 text-[11px] text-gray-600 rounded-lg hover:bg-gray-50 tr">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></svg>
            搜索
          </button>
          <button @click.stop="copySelectedText" class="flex-1 flex items-center justify-center gap-1 py-2 text-[11px] text-gray-600 rounded-lg hover:bg-gray-50 tr">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5"><rect x="9" y="9" width="13" height="13" rx="2" ry="2" /><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" /></svg>
            复制
          </button>
        </div>
      </div>
    </div>
    </Transition>

    <!-- ==================== 笔记弹层 ==================== -->
    <div v-if="noteModal.visible" class="fixed inset-0 z-[95] flex items-center justify-center" @click.self="closeNoteModal">
      <div class="fixed inset-0 bg-black/30"></div>
      <div class="relative z-10 w-[420px] max-w-[90vw] rounded-xl shadow-2xl p-5 space-y-4" style="background:var(--r-panel); border:1px solid var(--r-border);">
        <div class="flex items-center justify-between">
          <h3 class="text-[13px] font-medium rt">添加笔记</h3>
          <button @click="closeNoteModal" class="p-1 rounded-md rhover tr rt3"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M6 18L18 6M6 6l12 12" /></svg></button>
        </div>
        <div>
          <label class="text-[10px] rt3 mb-1 block">选中文字</label>
          <div class="text-[11px] rt2 p-2.5 rounded-lg max-h-20 overflow-y-auto" style="background:var(--r-hover);">{{ noteModal.selectedText }}</div>
        </div>
        <div>
          <label class="text-[10px] rt3 mb-1 block">批注内容</label>
          <textarea v-model="noteModal.noteText" placeholder="输入你的批注..." class="w-full px-3 py-2 rounded-lg text-[11px] rt border resize-none" style="background:var(--r-hover); border-color:transparent; min-height:80px;" rows="3"></textarea>
        </div>
        <div class="flex justify-end gap-2">
          <button @click="closeNoteModal" class="px-3 py-1.5 text-[11px] rt2 rounded-md border rhover tr" style="border-color:var(--r-border);">取消</button>
          <button @click="saveNote" class="px-4 py-1.5 text-[11px] text-white rounded-md tr" style="background:var(--r-accent);">保存</button>
        </div>
      </div>
    </div>

    <!-- 笔记弹窗 -->
    <Transition name="note-popup">
      <div v-if="notePopup.visible" class="fixed z-[90] px-4 py-3 rounded-xl shadow-xl border border-gray-100 bg-white max-w-[280px]" style="left:50%;top:40%;transform:translate(-50%,-50%);" @click.stop>
        <div class="flex items-center justify-between mb-1.5">
          <span class="text-[10px] font-medium text-gray-500">笔记</span>
          <button @click.stop="closeNotePopup" class="text-gray-300 hover:text-gray-500 tr"><svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path d="M6 18L18 6M6 6l12 12" /></svg></button>
        </div>
        <p v-if="notePopup.note?.note" class="text-[10px] text-gray-500 bg-gray-50 rounded-lg px-2.5 py-1.5">{{ notePopup.note.note }}</p>
        <div class="flex items-center gap-2 mt-2 pt-2 border-t border-gray-100">
          <button @click.stop="deleteNote(notePopup.note.id)" class="text-[10px] text-red-400 hover:text-red-600 tr">删除标注</button>
        </div>
      </div>
    </Transition>

    <!-- 注释弹窗 -->
    <Transition name="footnote">
      <div v-if="footnotePopup.visible"
        class="footnote-popup-card fixed z-[92] rounded-2xl shadow-2xl border max-w-[320px] min-w-[200px] overflow-hidden backdrop-blur-md"
        style="border-color: var(--r-border); background: var(--r-panel);"
        :style="{ left: footnotePopup.x + 'px', top: footnotePopup.y + 'px' }"
        @click.stop>
        <!-- 顶部装饰条 -->
        <div class="h-1" style="background: linear-gradient(to right, #60a5fa, #818cf8, #a78bfa);"></div>
        <!-- 标题栏 -->
        <div class="px-4 pt-2.5 pb-2 flex items-center justify-between" style="border-bottom: 1px solid var(--r-border);">
          <div class="flex items-center gap-1.5">
            <svg class="w-3 h-3" style="color: #818cf8;" fill="currentColor" viewBox="0 0 20 20"><path d="M9.243 3.03a1 1 0 01.727 1.213L9.53 6h2.94l.56-2.243a1 1 0 111.94.486L14.53 6H17a1 1 0 110 2h-2.97l-1 4H15a1 1 0 110 2h-2.47l-.56 2.242a1 1 0 11-1.94-.485L10.47 14H7.53l-.56 2.242a1 1 0 11-1.94-.485L5.47 14H3a1 1 0 110-2h2.97l1-4H5a1 1 0 010-2h2.47l.56-2.243a1 1 0 011.213-.727zM9.53 8l-1 4h2.94l1-4H9.53z"/></svg>
            <span class="text-[10px] font-semibold uppercase tracking-wider" style="color: var(--r-text2); opacity: 0.5;">注释</span>
          </div>
          <button @click="footnotePopup.visible = false" class="w-5 h-5 rounded-full flex items-center justify-center transition-all" style="color: var(--r-text2); opacity: 0.4;">
            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5"><path d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <!-- 内容 -->
        <div class="px-4 pb-3.5 pt-2.5 text-[12.5px] leading-[1.7] max-h-[220px] overflow-y-auto whitespace-pre-line" style="color: var(--r-text);">{{ footnotePopup.text }}</div>
      </div>
    </Transition>

    <!-- ==================== Toast ==================== -->
    <div v-if="toastMsg" class="fixed top-12 left-1/2 -translate-x-1/2 z-[100] px-3 py-1.5 bg-gray-800 text-white text-[11px] rounded-lg shadow-lg">{{ toastMsg }}</div>


  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import ePub from 'epubjs'
import OpenCC from 'opencc-js'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { useReaderStore } from '@/stores/reader'
import { removeBookmark as apiRemoveBookmark, removeNote as apiRemoveNote, updateReaderSettings } from '@/api'
import { saveLocalPosition, getLocalPosition, beaconSaveProgress } from '@/utils/readingPosition'
import { useDevice } from '@/composables/useDevice'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

const router = useRouter()
const route = useRoute()
const { isMobile } = useDevice()
const store = useReaderStore()

const rootRef = ref(null)
const bookRef = ref(null)
const readerAreaRef = ref(null)
const pdfCanvas = ref(null)
const pdfCanvasRight = ref(null)
const pdfContainerRef = ref(null)
const txtScrollRef = ref(null)

const loading = ref(false)
const loadingMsg = ref('加载中...')
const errorMsg = ref('')
const activePanel = ref('settings')
const panelVisible = ref(false)
const currentChapterIndex = ref(-1)
const format = ref('epub')
const fileUrl = ref('')
const converting = ref(false)

const txtContent = ref('')

let pdfDoc = null
const pdfPageNum = ref(1)
const pdfTotal = ref(0)
const pdfZoom = ref(1.2)
const pdfJumpInput = ref(1)
let pdfRendering = false
let pdfPendingPage = null

const comicPageIdx = ref(0)
const comicTotal = ref(0)
const comicLoading = ref(false)

const readerTheme = ref('paper')
const activeFont = ref('思源宋体')
const fontSize = ref(18)
// 字体大小实时更新
watch(fontSize, () => {
  if (rendition) injectIframeStyle()
})
const lineHeight = ref(2.0)
const paragraphSpacing = ref(1.0)
const pageMarginH = ref(20)
const pageMarginV = ref(15)
const pageMode = ref('翻页')
const doublePage = ref(true)
const fontWeight = ref(400)

const ttsPlaying = ref(false)
const readerProgress = ref(0)
const catalogSearch = ref('')

const aiMessages = ref([{ role: 'assistant', content: '你好！你可以就当前章节的内容向我提问。' }])
const aiInput = ref('')
const aiLoading = ref(false)

const selectionMenu = ref({ visible: false, x: 0, y: 0, text: '', range: null, below: false })
const noteModal = ref({ visible: false, selectedText: '', noteText: '', color: 'y', cfiRange: '' })
const toastMsg = ref('')
let toastTimer = null

// 翻页动画
const pageAnimating = ref(false)

// 进度条拖拽
const progressBarRef = ref(null)
const progressDragging = ref(false)

// 阅读时长
const readingStartTime = ref(null)
const readingDuration = ref(0)
let readingTimer = null

// 夜间模式定时
const nightAuto = ref('off')
let nightCheckTimer = null

const highlightColors = [
  { id: 'y', label: '黄色', color: '#FFEB3B' },
  { id: 'g', label: '绿色', color: '#66BB6A' },
  { id: 'b', label: '蓝色', color: '#42A5F5' },
  { id: 'r', label: '红色', color: '#EF5350' },
  { id: 'o', label: '橙色', color: '#FFA726' },
  { id: 'p', label: '紫色', color: '#AB47BC' }
]

const settingsCollapsed = ref({})
// 折叠状态变化时自动持久化
watch(settingsCollapsed, () => { persistSettings() }, { deep: true })

const editingNote = ref(null)
const notesGroupBy = ref('time')
const groupedNotes = computed(() => {
  if (notesGroupBy.value === 'chapter') {
    const groups = {}
    store.notes.forEach(n => {
      const ch = n.chapter || '未分类'
      if (!groups[ch]) groups[ch] = []
      groups[ch].push(n)
    })
    return groups
  }
  return null
})

let bookInstance = null
let rendition = null
let locationsGenerated = false

const defaultFonts = ['思源宋体', '思源黑体', '霞鹜文楷', 'Noto Sans SC', 'Noto Serif SC']
const savedCustomFonts = JSON.parse(localStorage.getItem('librate_custom_fonts') || '[]')
const fontList = ref([...defaultFonts, ...savedCustomFonts])

const themes = [
  { id: 'light', label: '白色', bgClass: 'bg-[#FAFAFA]' },
  { id: 'paper', label: '羊皮纸', bgClass: 'bg-[#F5F0E6]' },
  { id: 'cream', label: '奶油', bgClass: 'bg-[#FDF6E3]' },
  { id: 'warm', label: '暖白', bgClass: 'bg-[#FFF8F0]' },
  { id: 'green', label: '护眼', bgClass: 'bg-[#E8F0E3]' },
  { id: 'sepia', label: '复古', bgClass: 'bg-[#F4ECD8]' },
  { id: 'dark', label: '夜间', bgClass: 'bg-[#1a1a1a]' },
  { id: 'midnight', label: '深夜', bgClass: 'bg-[#0d0d0d]' }
]

const panelTabs = [
  { id: 'settings', label: '设置' },
  { id: 'catalog', label: '目录' },
  { id: 'search', label: '搜索' },
  { id: 'notes', label: '笔记' },
  { id: 'ai', label: 'AI 问书' },
  { id: 'bookmarks', label: '书签' }
]

// ==================== Computed ====================
const fmtIsEpubLike = computed(() => ['epub', 'mobi', 'azw3'].includes(format.value))
const fmtIsText = computed(() => ['epub', 'mobi', 'azw3', 'txt'].includes(format.value))
const fmtIsPdf = computed(() => format.value === 'pdf')
const fmtIsComic = computed(() => ['cbz', 'cbr'].includes(format.value))
const readerProgressDisplay = computed(() => Math.round(readerProgress.value * 10) / 10)

const readerTextStyle = computed(() => ({
  fontSize: fontSize.value + 'px',
  lineHeight: String(lineHeight.value),
  fontWeight: String(fontWeight.value),
  fontFamily: fontFamilyCss(activeFont.value),
  color: themeColor.value,
  marginBottom: paragraphSpacing.value + 'em'
}))

const themeColor = computed(() => {
  const map = { light: '#1a1a1a', paper: '#2c2c2c', cream: '#2c2c2c', warm: '#2c2c2c', green: '#2c2c2c', sepia: '#2c2c2c', dark: '#d4d4d4', midnight: '#b0b0b0' }
  return map[readerTheme.value] || '#2c2c2c'
})

const filteredChapters = computed(() => {
  const toc = store.toc
  if (!catalogSearch.value.trim()) return toc
  const q = catalogSearch.value.toLowerCase()
  return toc.filter(ch => (ch.label || ch.title || '').toLowerCase().includes(q))
})

const pageInfoText = computed(() => {
  if (fmtIsPdf.value) return `${pdfPageNum.value} / ${pdfTotal.value}`
  if (fmtIsComic.value) return `${comicPageIdx.value + 1} / ${comicTotal.value}`
  return `${readerProgressDisplay.value}%`
})

const txtRenderHtml = computed(() => {
  if (!txtContent.value) return ''
  return escapeHtml(txtContent.value).replace(/\n/g, '<br>')
})

const menuPositionStyle = computed(() => {
  if (!selectionMenu.value.visible) return { display: 'none' }
  const { x, y, below } = selectionMenu.value
  return {
    left: x + 'px',
    top: y + 'px',
    transform: below ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
    zIndex: 90
  }
})

function getComicImageUrl(idx) {
  const id = route.params.id
  if (!id) return ''
  return `/api/reader/${id}/comic-image?page=${idx}`
}
function comicImageLoaded() {
  if (comicLoading.value) { comicLoading.value = false }
}

function escapeHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function fontFamilyCss(name) {
  const map = {
    '思源宋体': '"Noto Serif SC", "Songti SC", serif',
    '思源黑体': '"Noto Sans SC", sans-serif',
    '霞鹜文楷': '"LXGW WenKai", serif',
    'Noto Sans SC': '"Noto Sans SC", sans-serif',
    'Noto Serif SC': '"Noto Serif SC", serif'
  }
  return map[name] || `"${name}", "Noto Serif SC", serif`
}

// ==================== Helpers ====================
function showToast(msg) { toastMsg.value = msg; if (toastTimer) clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastMsg.value = '' }, 2000) }
function goBack() { cleanup(); store.cleanup(); router.push('/') }

// 翻页动画触发
function triggerPageAnim() { pageAnimating.value = false; void document.body.offsetHeight; pageAnimating.value = true; setTimeout(() => { pageAnimating.value = false }, 250) }

// 进度条拖拽
function startProgressDrag(e) {
  progressDragging.value = true
  doProgressDrag(e.clientX)
  document.addEventListener('mousemove', onProgressDrag)
  document.addEventListener('mouseup', stopProgressDrag)
}
function onProgressDrag(e) { if (progressDragging.value) doProgressDrag(e.clientX) }
function stopProgressDrag() { progressDragging.value = false; document.removeEventListener('mousemove', onProgressDrag); document.removeEventListener('mouseup', stopProgressDrag) }
function doProgressDrag(clientX) {
  if (!progressBarRef.value) return
  const rect = progressBarRef.value.getBoundingClientRect()
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
  if (bookInstance) {
    if (locationsGenerated) { bookInstance.locations.gotoFraction(ratio) }
    else {
      const si = bookInstance.spine?.items
      if (si?.length) { rendition?.display(si[Math.min(Math.floor(ratio * si.length), si.length - 1)].href) }
    }
  } else if (fmtIsPdf.value && pdfTotal.value) {
    pdfGotoPage(Math.round(ratio * pdfTotal.value))
  } else if (fmtIsComic.value) {
    const targetIdx = Math.round(ratio * comicTotal.value) - 1
    if (targetIdx >= 0 && targetIdx < comicTotal.value) { comicPageIdx.value = targetIdx; readerProgress.value = comicTotal.value ? Math.round(((targetIdx + 1) / comicTotal.value) * 1000) / 10 : 0 }
  }
}

// 选中菜单边界检测
function positionSelectionMenu(x, y) {
  const menuW = 320, menuH = 80
  let below = false
  if (y - menuH < 10) { y = y + 40; below = true }
  if (x + menuW / 2 > window.innerWidth) x = window.innerWidth - menuW / 2 - 10
  if (x - menuW / 2 < 10) x = menuW / 2 + 10
  return { x, y, below }
}

// 阅读时长格式化
function formatDuration(s) { const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); return h > 0 ? `${h}h${m}m` : `${m}m` }

// 夜间模式定时
function setNightAuto(v) { nightAuto.value = v; persistSettings(); checkNightMode() }
function checkNightMode() {
  if (nightAuto.value === 'off') return
  const h = new Date().getHours()
  if (h >= parseInt(nightAuto.value)) { if (readerTheme.value !== 'dark') setTheme('dark') }
  else { if (readerTheme.value === 'dark') setTheme('paper') }
}

function buildFileUrl(book) {
  if (book.file_url) return book.file_url
  const filePath = book.file_path || ''
  if (!filePath) return ''
  const rel = filePath.replace(/\\/g, '/').split('/books/')[1] || ''
  if (!rel) return ''
  return '/book-serve/' + rel.split('/').map(s => encodeURIComponent(s)).join('/')
}

function detectFormat(filePath) {
  const ext = (filePath || '').split('.').pop().toLowerCase()
  return ['epub', 'txt', 'pdf', 'cbz', 'cbr', 'mobi', 'azw3'].includes(ext) ? ext : 'unknown'
}

// ==================== Theme & Settings ====================

// 直接向 epub iframe 注入 CSS（绕过 epub.js themes 的限制）
function buildCustomCss(t, fontCss) {
  return `
      html, body {
        background: ${t.bg} !important;
        color: ${t.color} !important;
        font-family: ${fontCss} !important;
        font-size: ${fontSize.value}px !important;
        line-height: ${lineHeight.value} !important;
        font-weight: ${fontWeight.value} !important;
        -webkit-touch-callout: none !important;
        margin: 0 !important;
        padding-left: 0 !important;
        padding-right: 0 !important;
        padding-top: 48px !important;
        padding-bottom: 104px !important;
      }
      p, div, section, article {
        font-family: ${fontCss} !important;
        font-size: ${fontSize.value}px !important;
        line-height: ${lineHeight.value} !important;
        color: ${t.color} !important;
      }
      p {
        margin-bottom: ${paragraphSpacing.value}em !important;
      }
      a {
        color: ${t.color} !important;
      }
      svg {
        preserveAspectRatio: xMidYMid meet !important;
        max-width: 100% !important;
        max-height: calc(100vh - 160px) !important;
        width: auto !important;
        height: auto !important;
        display: block !important;
        margin: 0 auto !important;
      }
      svg image, svg img {
        preserveAspectRatio: xMidYMid meet !important;
        max-width: 100% !important;
        max-height: 100% !important;
      }
      img {
        max-width: 100% !important;
        max-height: calc(100vh - 160px) !important;
        width: auto !important;
        height: auto !important;
        display: block !important;
        margin: 0.6em auto !important;
        object-fit: contain !important;
      }
      a img {
        border: none !important;
      }
      .epub-container img {
        max-width: 100% !important;
        max-height: calc(100vh - 160px) !important;
        height: auto !important;
        display: block !important;
        margin: 0.6em auto !important;
      }
      /* ===== 兼容性修复：处理无 CSS 的 EPUB（如三国前夜等） ===== */
      /* 空 div 不占空间，避免大量空白页 */
      div:empty, div.part:empty, div.header0:empty, div.header1:empty, div.header2:empty {
        display: none !important;
        height: 0 !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      /* 空 div 收缩（含空白字符的也算空） */
      div.part, div.header0, div.header1, div.header2 {
        margin: 0 !important;
        padding: 0 !important;
      }
      /* 章节标题不独占整页 */
      .header0 h1, .header1 h1, .header2 h1,
      .header0 h2, .header1 h2, .header2 h2 {
        margin: 0.5em 0 !important;
        page-break-before: auto !important;
        break-before: auto !important;
      }
      /* 禁止页面级强制分页 */
      * {
        page-break-before: auto !important;
        page-break-after: auto !important;
        break-before: auto !important;
        break-after: auto !important;
      }
      /* 图片不超过半页，避免大图撑满导致翻不动 */
      img {
        max-height: 50vh !important;
      }
      /* ===== 脚注/注释引用样式（必须放在通用 img 规则之后以覆盖） ===== */
      /* 链接内的注释图片：行内上标 */
      a[href^="#"] > img,
      a[href*="#"] > img,
      a > img.epub-footnote,
      a > img.epub-footnote1,
      a > img.duokan-footnote,
      a > img.duokan-footnote1,
      a > img.zhangyue-footnote,
      a > img[class*="footnote"],
      a > img[class*="annot"],
      a > img[zy-footnote],
      a > svg[class*="footnote"],
      a > svg[class*="note"] {
        display: inline-block !important;
        width: 0.85em !important;
        height: 0.85em !important;
        max-width: 0.85em !important;
        max-height: 0.85em !important;
        margin: 0 0.05em !important;
        vertical-align: super !important;
        object-fit: contain !important;
      }
      /* JS 替换后的数字上标 */
      sup.footnote-ref-num {
        font-size: 0.7em !important;
        line-height: 1 !important;
        vertical-align: super !important;
        color: #5b8def !important;
        font-weight: 700 !important;
        margin-left: 0.05em !important;
        padding: 0 0.15em !important;
        border-radius: 3px !important;
        background: rgba(91, 141, 239, 0.12) !important;
        cursor: pointer !important;
        pointer-events: auto !important;
      }
      /* 含 footnote/annot class 的独立图片也缩小为行内 */
      img.epub-footnote, img.epub-footnote1,
      img.duokan-footnote, img.duokan-footnote1,
      img.zhangyue-footnote,
      img[class*="footnote"], img[class*="annot"],
      img[zy-footnote] {
        max-height: 1.2em !important;
        max-width: 1.2em !important;
        width: 1.2em !important;
        height: 1.2em !important;
        display: inline-block !important;
        vertical-align: super !important;
        margin: 0 0.05em !important;
      }
      /* 兜底：所有疑似注释的小图片（包括放大镜图标等）强制行内 */
      img.footnote-ref-done,
      img[alt*="注释"], img[alt*="note"], img[alt*="搜索"],
      img[src*="note"], img[src*="annot"], img[src*="footnote"] {
        max-height: 1.2em !important;
        max-width: 1.2em !important;
        width: auto !important;
        height: 1.2em !important;
        display: inline-block !important;
        vertical-align: super !important;
        margin: 0 0.1em !important;
        object-fit: contain !important;
      }
      /* 文字型注释引用（sup > a, a > sup）美化 */
      sup > a[href^="#"], sup > a[href*="#"],
      a[href^="#"] > sup, a[href*="#"] > sup,
      a.duokan-footnote {
        text-decoration: none !important;
        font-size: 0.75em !important;
        vertical-align: super !important;
        color: #5b8def !important;
        opacity: 0.85 !important;
        font-weight: 700 !important;
        padding: 0 0.1em !important;
      }
      /* 隐藏注释目标容器 */
      aside[epub\\:type="footnote"],
      aside[epub\\:type="rearnote"],
      aside[epub\\:type="endnote"],
      [epub\\:type="footnote"],
      [epub\\:type="rearnote"],
      ol.duokan-footnote-content,
      .duokan-footnote-content,
      p.P_Footnote {
        display: none !important;
      }
      a[href^="#"], a[href*="#"] {
        text-decoration: none !important;
      }
      /* 封面页（一个图片占满整页）：完全居中 + 缩放到 85% 可视区 */
      body > img:only-child, body > svg:only-child,
      body > div:only-child > img:only-child,
      body > div:only-child > svg:only-child {
        max-height: 85vh !important;
        max-width: 85vw !important;
        width: auto !important;
        height: auto !important;
        margin: auto !important;
        display: block !important;
        position: absolute !important;
        top: 50% !important;
        left: 50% !important;
        transform: translate(-50%, -50%) !important;
      }
      body:has(> img:only-child), body:has(> svg:only-child),
      body:has(> div:only-child > img:only-child) {
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        min-height: 100% !important;
      }
      /* 图片包裹层居中（很多 EPUB 把图片放在 <p>/<div> 里） */
      p:has(> img:only-child), p:has(> svg:only-child),
      div:has(> img:only-child), div:has(> svg:only-child),
      figure {
        text-align: center !important;
        margin-left: auto !important;
        margin-right: auto !important;
      }
      figure img, figure svg {
        margin: 0 auto !important;
      }
      figcaption {
        text-align: center !important;
        font-size: 0.85em !important;
        opacity: 0.7 !important;
        margin-top: 0.4em !important;
      }
    `
}

function injectIframeStyle() {
  if (!rendition) return
  try {
    const iframe = document.querySelector('.epub-container iframe')
    if (!iframe?.contentDocument) return
    const doc = iframe.contentDocument

    const themeMap = { light: { bg: '#FAFAFA', color: '#1a1a1a' }, paper: { bg: '#F5F0E6', color: '#2c2c2c' }, cream: { bg: '#FDF6E3', color: '#2c2c2c' }, warm: { bg: '#FFF8F0', color: '#2c2c2c' }, green: { bg: '#E8F0E3', color: '#2c2c2c' }, sepia: { bg: '#F4ECD8', color: '#2c2c2c' }, dark: { bg: '#1a1a1a', color: '#d4d4d4' }, midnight: { bg: '#0d0d0d', color: '#b0b0b0' } }
    const t = themeMap[readerTheme.value] || themeMap.paper
    const fontCss = fontFamilyCss(activeFont.value)
    const css = buildCustomCss(t, fontCss)

    const old = doc.getElementById('reader-custom-style')
    if (old) {
      // 已有 style 标签，直接更新内容避免重绘闪烁
      old.textContent = css
    } else {
      const style = doc.createElement('style')
      style.id = 'reader-custom-style'
      style.textContent = css
      doc.head.appendChild(style)
    }

    // 同时也用 epub.js themes.override 作为补充
    rendition.themes.override('color', t.color)
    rendition.themes.override('background', t.bg)
    rendition.themes.override('font-family', fontCss)
    rendition.themes.override('font-size', fontSize.value + 'px')
    rendition.themes.override('line-height', String(lineHeight.value))
  } catch (e) {
    console.warn('[Reader] injectIframeStyle error:', e)
  }
}

function applyPageMargins() {
  if (!rendition) return
  try {
    const h = pageMarginH?.value ?? 20
    const v = pageMarginV?.value ?? 15
    rendition.themes.override('padding-left', h + 'px')
    rendition.themes.override('padding-right', h + 'px')
    rendition.themes.override('padding-top', (v + 33) + 'px')
    rendition.themes.override('padding-bottom', (v + 89) + 'px')
    rendition.themes.override('margin-left', '0')
    rendition.themes.override('margin-right', '0')
    rendition.themes.override('margin-top', '0')
    rendition.themes.override('margin-bottom', '0')
  } catch (e) { console.warn('[Reader] applyPageMargins error:', e) }
}

function setTheme(id) { readerTheme.value = id; injectIframeStyle(); persistSettings() }
function setFont(f) { activeFont.value = f; injectIframeStyle(); persistSettings() }

function uploadFont(e) {
  const f = e.target.files[0]
  if (!f) return
  if (!f.name.match(/\.(ttf|otf|woff|woff2)$/i)) { showToast('请上传 ttf/otf/woff 格式字体'); return }
  const name = f.name.replace(/\.\w+$/, '')
  const fontUrl = URL.createObjectURL(f)
  // 注册 @font-face 到主文档
  const style = document.createElement('style')
  style.textContent = `@font-face { font-family: "${name}"; src: url("${fontUrl}"); }`
  document.head.appendChild(style)
  // 注册到 epub iframe
  try {
    const iframe = document.querySelector('.epub-container iframe')
    if (iframe?.contentDocument) {
      const fStyle = iframe.contentDocument.createElement('style')
      fStyle.textContent = `@font-face { font-family: "${name}"; src: url("${fontUrl}"); }`
      iframe.contentDocument.head.appendChild(fStyle)
    }
  } catch {}
  if (!fontList.value.includes(name)) {
    fontList.value.push(name)
    // 持久化自定义字体名称列表（不含默认字体）
    const customs = fontList.value.filter(f => !defaultFonts.includes(f))
    localStorage.setItem('librate_custom_fonts', JSON.stringify(customs))
  }
  activeFont.value = name
  injectIframeStyle()
  persistSettings()
  showToast('字体上传成功: ' + name)
  e.target.value = ''
}

function changeFontSize(d) { fontSize.value = Math.max(12, Math.min(30, fontSize.value + d)); injectIframeStyle(); persistSettings() }
function setLineHeight(lh) { lineHeight.value = lh; injectIframeStyle(); persistSettings() }
function onFontSizeInput() { if (rendition) injectIframeStyle() }
function setParagraphSpacing(ps) { paragraphSpacing.value = ps; injectIframeStyle(); persistSettings() }
function setPageMarginH(m) { pageMarginH.value = m; applyPageMargins(); persistSettings() }
function setPageMarginV(m) { pageMarginV.value = m; applyPageMargins(); persistSettings() }
function setPageMode(m) {
  if (format.value === 'txt') { m = '滚动'; showToast('TXT 仅支持滚动模式') }
  pageMode.value = m; if (rendition) rendition.flow(m === '滚动' ? 'scrolled-doc' : 'paginated'); persistSettings()
}
function setDisplayMode(isDouble) {
  doublePage.value = isDouble
  if (rendition) { rendition.spread(isDouble ? 'auto' : 'none') }
  if (fmtIsPdf.value) { renderPdfPage(pdfPageNum.value) }
  persistSettings()
}
function resetSettings() { fontSize.value = 18; lineHeight.value = 2.0; paragraphSpacing.value = 1.0; readerTheme.value = 'paper'; activeFont.value = '思源宋体'; fontWeight.value = 400; pageMode.value = '翻页'; doublePage.value = false; injectIframeStyle(); persistSettings(); showToast('已恢复默认') }
function applyAllSettingsToRendition() { injectIframeStyle(); applyPageMargins(); if (traditionalMode.value) applyTraditionalMode() }
function persistSettings() { const bookId = route.params.id; if (!bookId) return; updateReaderSettings(bookId, { fontSize: fontSize.value, lineHeight: lineHeight.value, paragraphSpacing: paragraphSpacing.value, theme: readerTheme.value, fontFamily: activeFont.value, fontWeight: fontWeight.value, pageMode: pageMode.value, doublePage: doublePage.value, nightAuto: nightAuto.value, pageMarginH: pageMarginH.value, pageMarginV: pageMarginV.value, traditionalMode: traditionalMode.value, pdfZoom: pdfZoom.value, notesGroupBy: notesGroupBy.value, settingsCollapsed: settingsCollapsed.value }).catch(() => {}) }

// ==================== Pagination ====================
function nextPage() {
  if (fmtIsPdf.value) { const step = doublePage.value ? 2 : 1; if (pdfPageNum.value <= pdfTotal.value - step) renderPdfPage(pdfPageNum.value + step) }
  else if (fmtIsComic.value) { const step = doublePage.value ? 2 : 1; const n = comicPageIdx.value + step; if (n < comicTotal.value) { comicPageIdx.value = n; readerProgress.value = comicTotal.value ? Math.round(((n + 1) / comicTotal.value) * 1000) / 10 : 0; debounceSaveProgress({ start: { cfi: `comic://${n}` } }) } }
  else if (format.value === 'txt') { const el = txtScrollRef.value; if (el) el.scrollBy({ top: el.clientHeight * 0.9, behavior: 'smooth' }) }
  else if (rendition) { rendition.next() }
}

function prevPage() {
  if (fmtIsPdf.value) { const step = doublePage.value ? 2 : 1; if (pdfPageNum.value > step) renderPdfPage(pdfPageNum.value - step); else if (pdfPageNum.value > 1) renderPdfPage(1) }
  else if (fmtIsComic.value) { const step = doublePage.value ? 2 : 1; const p = comicPageIdx.value - step; if (p >= 0) { comicPageIdx.value = p; readerProgress.value = comicTotal.value ? Math.round(((p + 1) / comicTotal.value) * 1000) / 10 : 0; debounceSaveProgress({ start: { cfi: `comic://${p}` } }) } }
  else if (format.value === 'txt') { const el = txtScrollRef.value; if (el) el.scrollBy({ top: -el.clientHeight * 0.9, behavior: 'smooth' }) }
  else if (rendition) { rendition.prev() }
}

// ==================== 移动端手势翻页 ====================
let touchStartX = 0, touchStartY = 0, touchStartT = 0
function onReaderTouchStart(e) {
  if (pageMode.value === '滚动') return
  const t = e.changedTouches?.[0]; if (!t) return
  touchStartX = t.clientX; touchStartY = t.clientY; touchStartT = Date.now()
}
function onReaderTouchEnd(e) {
  if (pageMode.value === '滚动') return
  const t = e.changedTouches?.[0]; if (!t) return
  const dx = t.clientX - touchStartX
  const dy = t.clientY - touchStartY
  const dt = Date.now() - touchStartT
  // 水平位移 >50px 且以横向为主、时长合理时，视为翻页手势
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && dt < 800) {
    if (dx < 0) nextPage(); else prevPage()
    return
  }
  // 轻点翻页：位移小、时间短，视为"点击"（仅移动端）
  if (isMobile.value && Math.abs(dx) < 10 && Math.abs(dy) < 10 && dt < 300) {
    // 排除：正在选中文本（外部）
    const sel = window.getSelection()
    if (sel && sel.toString().trim()) return
    // 排除：iframe 内有选中文本
    try {
      const iframe = document.querySelector('.epub-container iframe')
      if (iframe?.contentWindow) {
        const isel = iframe.contentWindow.getSelection()
        if (isel && isel.toString().trim()) return
      }
    } catch {}
    // 排除：点击了交互元素（按钮、链接等）
    const target = e.target
    if (target && target.closest && target.closest('button, a, input, [role="button"]')) return
    // 排除：点击顶部栏区域或底部进度条区域
    const vh = window.innerHeight
    if (t.clientY < 60 || t.clientY > vh - 40) return
    // 根据屏幕左右半区翻页
    const vw = window.innerWidth
    if (t.clientX < vw / 2) prevPage()
    else nextPage()
  }
}

// ==================== Selection ====================

// 获取 iframe 内的 Selection（epub.js 内容在 iframe 中，window.getSelection 无法获取）
function getIframeSelection() {
  try {
    const iframe = document.querySelector('.epub-container iframe')
    if (iframe?.contentWindow) {
      const sel = iframe.contentWindow.getSelection()
      if (sel && !sel.isCollapsed && sel.toString().trim()) return { sel, win: iframe.contentWindow }
    }
  } catch {}
  return null
}

// 绑定 iframe 内的 mouseup 事件（每次 started / relocated 后需要重新绑定）
function bindIframeEvents() {
  try {
    const iframe = document.querySelector('.epub-container iframe')
    if (!iframe?.contentDocument) return
    // mouseup: 捕获文字选中
    iframe.contentDocument.removeEventListener('mouseup', handleRenditionMouseup)
    iframe.contentDocument.addEventListener('mouseup', handleRenditionMouseup)
    // wheel: 滚轮翻页（passive: false 才能 preventDefault）
    iframe.contentDocument.removeEventListener('wheel', handleWheel)
    iframe.contentDocument.addEventListener('wheel', handleWheel, { passive: false })
    // keydown: iframe 获得焦点时也能响应快捷键
    iframe.contentDocument.removeEventListener('keydown', handleKeydown)
    iframe.contentDocument.addEventListener('keydown', handleKeydown)
    // click: 拦截 EPUB 内部锚点链接（注释/脚注）
    iframe.contentDocument.removeEventListener('click', handleIframeClick)
    iframe.contentDocument.addEventListener('click', handleIframeClick)
    // mousedown: 点击 iframe 内部时关闭注释弹窗
    iframe.contentDocument.removeEventListener('mousedown', handleIframeMousedown)
    iframe.contentDocument.addEventListener('mousedown', handleIframeMousedown)
    // contextmenu: 屏蔽浏览器原生右键/长按菜单，只保留应用自带 selectionMenu
    iframe.contentDocument.removeEventListener('contextmenu', handleIframeContextmenu)
    iframe.contentDocument.addEventListener('contextmenu', handleIframeContextmenu)
    // touchstart/touchend: 移动端左右滑动翻页（epub 内容在 iframe 中）
    iframe.contentDocument.removeEventListener('touchstart', onReaderTouchStart)
    iframe.contentDocument.addEventListener('touchstart', onReaderTouchStart, { passive: true })
    iframe.contentDocument.removeEventListener('touchend', onReaderTouchEnd)
    iframe.contentDocument.addEventListener('touchend', onReaderTouchEnd, { passive: true })
    // 将图片型脚注引用转换为数字上标
    styleFootnoteRefs()
  } catch {}
}

// iframe 内点击时关闭注释弹窗
function handleIframeMousedown() {
  if (footnotePopup.value.visible) {
    footnotePopup.value.visible = false
  }
}

// 清理伪空 div（只含空白/换行字符的 div），避免大量空白页
function cleanupEmptyDivs(doc) {
  try {
    if (!doc) return
    doc.querySelectorAll('div').forEach(div => {
      // 跳过有子元素（非文本节点）的 div
      const hasElementChild = Array.from(div.children).length > 0
      if (hasElementChild) return
      // 检查文本内容是否只有空白
      const text = div.textContent?.trim() || ''
      if (!text) {
        div.style.cssText = 'display:none!important;height:0!important;margin:0!important;padding:0!important;'
      }
    })
  } catch (e) { /* 静默失败 */ }
}

// 将图片型脚注引用替换为上标数字，避免图片独占一行
// 参数 doc 由 content hook 传入；无参数时从当前 iframe 获取
function styleFootnoteRefs(doc) {
  try {
    if (!doc) {
      const iframe = document.querySelector('.epub-container iframe')
      if (!iframe?.contentDocument) return
      doc = iframe.contentDocument
    }
    let counter = 1

    // ====== 1. 处理 <a> 内的注释图片（多看/掌阅/通用图片型） ======
    doc.querySelectorAll('a').forEach(a => {
      if (a.querySelector('.footnote-ref-num')) return
      const img = a.querySelector(':scope > img, :scope > svg image, :scope > svg')
      if (!img) return
      // 排除有文本内容的链接
      const hasText = Array.from(a.childNodes).some(n => n.nodeType === 3 && n.textContent.trim())
      if (hasText) return

      // 隐藏原图/原 SVG
      img.style.cssText = 'display:none!important;visibility:hidden!important;width:0!important;height:0!important;position:absolute!important;max-width:0!important;max-height:0!important;'

      // 提取注释内容（优先 zy-footnote，次选 alt，再次选 title）
      const noteText = img.getAttribute('zy-footnote') || img.getAttribute('alt') || img.getAttribute('title') || ''
      if (noteText) a.setAttribute('data-footnote-text', noteText.replace(/\u200B/g, '').trim())

      // 插入上标数字
      const sup = doc.createElement('sup')
      sup.className = 'footnote-ref-num'
      sup.textContent = String(counter++)
      a.appendChild(sup)
    })

    // ====== 2. 处理不在 <a> 内的独立注释图片 ======
    doc.querySelectorAll('img').forEach(img => {
      if (img.closest('a')) return
      if (img.classList.contains('footnote-ref-done')) return

      const className = img.className || ''
      const alt = img.getAttribute('alt') || ''
      const src = img.getAttribute('src') || ''
      // 匹配 class：epub-footnote, duokan-footnote, zhangyue-footnote, annot 等
      const isNoteImg = /footnote|annot|duokan.*note|zhangyue.*note|note|zhushi|search|zoom/i.test(className)
      // 或小尺寸图（<= 50px）
      const w = parseInt(img.getAttribute('width')) || img.naturalWidth || 0
      const h = parseInt(img.getAttribute('height')) || img.naturalHeight || 0
      const isSmall = w > 0 && w <= 50 && h > 0 && h <= 50
      // 或 alt/src 包含注释关键词
      const isNoteByAttr = /footnote|annot|note|zhushi|搜索|注释/i.test(alt + src)
      // 或 CSS 计算宽高很小（兜底：naturalWidth 为 0 但实际渲染很小的情况）
      let isSmallComputed = false
      try {
        const rect = img.getBoundingClientRect()
        if (rect.width > 0 && rect.width <= 50 && rect.height > 0 && rect.height <= 50) {
          isSmallComputed = true
        }
      } catch(e) {}
      if (!isNoteImg && !isSmall && !isNoteByAttr && !isSmallComputed) return

      img.classList.add('footnote-ref-done')
      const noteText = (img.getAttribute('zy-footnote') || img.getAttribute('alt') || '').replace(/\u200B/g, '').trim()

      const sup = doc.createElement('sup')
      sup.className = 'footnote-ref-num'
      sup.style.cssText = 'cursor:pointer;'
      sup.textContent = String(counter++)
      sup.title = noteText || '注释'

      if (noteText) {
        sup.addEventListener('click', (e) => {
          e.preventDefault(); e.stopPropagation()
          showFootnotePopup(noteText, sup.getBoundingClientRect())
        })
      }
      img.replaceWith(sup)
    })

    // ====== 3. 处理 SVG 型注释标记 ======
    doc.querySelectorAll('svg').forEach(svg => {
      if (svg.closest('a')) return
      if (svg.classList.contains('footnote-ref-done')) return
      const className = svg.className?.baseVal || svg.getAttribute('class') || ''
      if (!/footnote|annot|note/i.test(className)) return
      const w = parseInt(svg.getAttribute('width')) || 0
      const h = parseInt(svg.getAttribute('height')) || 0
      if (w > 50 || h > 50) return

      svg.classList.add('footnote-ref-done')
      const sup = doc.createElement('sup')
      sup.className = 'footnote-ref-num'
      sup.style.cssText = 'cursor:pointer;'
      sup.textContent = String(counter++)
      svg.replaceWith(sup)
    })

    // ====== 4. 隐藏注释目标容器（aside footnote 等），避免占位 ======
    // 注释内容通过弹窗显示，不需要在正文中占位
    doc.querySelectorAll('aside, [epub\\:type="footnote"], [epub\\:type="rearnote"], [epub\\:type="endnote"], [epub\\:type="annotation"]').forEach(el => {
      const epubType = el.getAttribute('epub:type') || ''
      const isFootnote = /footnote|rearnote|endnote|annotation/i.test(epubType) ||
                         /footnote|rearnote|endnote|annotation/i.test(el.className || '') ||
                         el.tagName.toLowerCase() === 'aside'
      if (isFootnote && el.id) {
        el.style.cssText = 'display:none!important;'
      }
    })
    // 多看注释容器
    doc.querySelectorAll('ol.duokan-footnote-content, .duokan-footnote-content, .footnote, .endnote, .note, p.P_Footnote').forEach(el => {
      if (el.id || el.querySelector('[id]')) {
        el.style.cssText = 'display:none!important;'
      }
    })

    // ====== 5. 美化文字型注释引用（sup > a, a > sup） ======
    // 给所有指向注释的锚点链接添加上标样式
    doc.querySelectorAll('a[href^="#"], a[href*="#"]').forEach(a => {
      const href = a.getAttribute('href') || ''
      if (!href.includes('#')) return
      const targetId = href.slice(href.indexOf('#') + 1)
      if (!targetId) return
      // 如果链接内容是纯数字或符号（① ② 等），添加上标样式
      const text = a.textContent.trim()
      if (/^[\d①②③④⑤⑥⑦⑧⑨⑩\[\]().\-*]+$/.test(text) && text.length <= 5) {
        a.style.cssText = 'font-size:0.75em!important;vertical-align:super!important;text-decoration:none!important;color:#5b8def!important;opacity:0.85!important;font-weight:700!important;padding:0 0.1em!important;cursor:pointer!important;'
      }
    })

    // ====== 6. 处理内联注释 span（zhushi 等） ======
    doc.querySelectorAll('span.zhushi, span[class*="zhushi"], span.annotation, span[class*="annotation"]').forEach(span => {
      const text = span.textContent.trim()
      if (text && text.length < 200) {
        span.style.cssText = 'font-size:0.7em!important;vertical-align:super!important;color:#999!important;cursor:pointer!important;'
        span.setAttribute('data-footnote-text', text)
        span.addEventListener('click', (e) => {
          e.preventDefault(); e.stopPropagation()
          showFootnotePopup(text, span.getBoundingClientRect())
        })
      }
    })

  } catch (e) { console.warn('[Reader] styleFootnoteRefs error:', e) }
}

// 屏蔽 iframe 内浏览器原生右键/长按菜单
function handleIframeContextmenu(e) {
  e.preventDefault()
}

// 拦截 EPUB 内部链接（注释/脚注），改为弹出显示
function handleIframeClick(e) {
  const link = e.target.closest('a[href]')
  if (!link) return
  const href = link.getAttribute('href') || ''
  // 拦截所有内部链接：纯锚点(#xxx) 和跨文件锚点(xxx.xhtml#xxx)
  const isInternalAnchor = href.startsWith('#')
  const isCrossFileAnchor = !href.startsWith('http') && !href.startsWith('//') && href.includes('#')
  if (!isInternalAnchor && !isCrossFileAnchor) return

  e.preventDefault()
  e.stopPropagation()
  try {
    const iframe = document.querySelector('.epub-container iframe')
    if (!iframe?.contentDocument) return

    // 提取注释文本的通用函数
    function extractNoteText(target, doc) {
      if (!target) return ''
      // 优先从语义化容器提取
      const container = target.closest(
        'aside, [epub\\:type="footnote"], [epub\\:type="rearnote"], [epub\\:type="endnote"], [epub\\:type="annotation"], ' +
        'ol.duokan-footnote-content, .duokan-footnote-content, .footnote, .endnote, .note, p.P_Footnote, li.duokan-footnote-item, li'
      )
      const source = container || target
      const clone = source.cloneNode(true)
      // 移除所有返回链接（backlink、href="#"、epub:type="backlink"）
      clone.querySelectorAll('a[href^="#"], a[epub\\:type="backlink"], a[href*="#"], a.backlink').forEach(a => a.remove())
      // 清理零宽空格和多余空白
      return (clone.textContent || '').replace(/\u200B/g, '').replace(/\n\s*\n+/g, '\n\n').replace(/[ \t]+/g, ' ').trim()
    }

    // 1. 优先从 data-footnote-text 属性获取（由 styleFootnoteRefs 预存）
    const dataText = link.getAttribute('data-footnote-text')
    if (dataText) {
      showFootnotePopup(dataText, link.getBoundingClientRect())
      return
    }

    // 2. 从被点击链接内的 img 的 zy-footnote/alt 属性获取（最可靠的兜底）
    const imgInLink = link.querySelector('img')
    if (imgInLink) {
      const noteText = (imgInLink.getAttribute('zy-footnote') || imgInLink.getAttribute('alt') || '').replace(/\u200B/g, '').trim()
      if (noteText) {
        showFootnotePopup(noteText, link.getBoundingClientRect())
        return
      }
    }

    // 解析目标 ID
    const hashIdx = href.indexOf('#')
    const targetId = href.slice(hashIdx + 1)
    if (!targetId) return

    // 3. 跨文件锚点：需要加载对应章节后查找
    if (isCrossFileAnchor && bookInstance) {
      const targetPath = decodeURIComponent(href.slice(0, hashIdx))
      let spineItem = bookInstance.spine?.items?.find(
        item => item.href === targetPath || item.href.endsWith('/' + targetPath) || targetPath.endsWith(item.href)
      )
      if (!spineItem) {
        const manifestItem = bookInstance.manifest?.items?.find(
          item => item.href === targetPath || item.href.endsWith('/' + targetPath) || targetPath.endsWith(item.href)
        )
        if (manifestItem) {
          try { spineItem = bookInstance.spine?.get?.(manifestItem) } catch {}
        }
      }

      if (spineItem) {
        spineItem.load(bookInstance.loadXml).then(loadedDoc => {
          const target = loadedDoc.getElementById(targetId) ||
                         loadedDoc.querySelector(`[id="${targetId}"], a[name="${targetId}"]`)
          let text = extractNoteText(target, loadedDoc)
          // 兜底：从目标元素自身及子元素查找 img 的 zy-footnote/alt
          if (!text && target) {
            const img = target.querySelector('img') || (target.tagName === 'IMG' ? target : null)
            if (img) text = (img.getAttribute('zy-footnote') || img.getAttribute('alt') || '').replace(/\u200B/g, '').trim()
          }
          if (text) showFootnotePopup(text, link.getBoundingClientRect())
        }).catch(() => {})
        return
      }
    }

    // 4. 同文件锚点
    const target = iframe.contentDocument.getElementById(targetId) ||
                   iframe.contentDocument.querySelector(`[id="${targetId}"], a[name="${targetId}"]`)
    let text = extractNoteText(target, iframe.contentDocument)
    // 兜底：从目标元素查找 img 的属性
    if (!text && target) {
      const img = target.querySelector('img') || (target.tagName === 'IMG' ? target : null)
      if (img) text = (img.getAttribute('zy-footnote') || img.getAttribute('alt') || '').replace(/\u200B/g, '').trim()
    }
    if (text) {
      showFootnotePopup(text, link.getBoundingClientRect())
    }
  } catch (err) {
    console.warn('[Reader] handleIframeClick error:', err)
  }
}

function handleRenditionMouseup() {
  requestAnimationFrame(() => {
    const result = getIframeSelection()
    if (!result) return
    const { sel } = result
    const range = sel.getRangeAt(0)
    const rect = range.getBoundingClientRect()
    if (!rect || rect.width === 0) return
    // 直接使用视窗坐标，getBoundingClientRect 已经是相对于视窗的
    const pos = positionSelectionMenu(rect.left + rect.width / 2, rect.top)
    selectionMenu.value = { visible: true, x: pos.x, y: pos.y, text: sel.toString().trim(), range, below: pos.below }
  })
}

function handleTxtMouseup() {
  requestAnimationFrame(() => {
    const sel = window.getSelection()
    if (!sel || sel.isCollapsed || !sel.toString().trim()) return
    const range = sel.getRangeAt(0)
    const rect = range.getBoundingClientRect()
    if (!rect || rect.width === 0) return
    const pos = positionSelectionMenu(rect.left + rect.width / 2, rect.top - 8)
    selectionMenu.value = { visible: true, x: pos.x, y: pos.y, text: sel.toString().trim(), range, below: pos.below }
  })
}

function closeSelectionMenu() { selectionMenu.value = { visible: false, x: 0, y: 0, text: '', range: null, below: false } }

// 清除 iframe 或主文档中的选区
function clearAllSelections() {
  try {
    window.getSelection()?.removeAllRanges()
  } catch {}
  try {
    const iframe = document.querySelector('.epub-container iframe')
    iframe?.contentWindow?.getSelection()?.removeAllRanges()
  } catch {}
}

function applyHighlight(color) {
  const text = selectionMenu.value.text
  if (!text) return
  const colorMap = { y: 'rgba(255,235,59,0.4)', g: 'rgba(102,187,106,0.35)', b: 'rgba(66,165,245,0.35)', r: 'rgba(239,83,80,0.35)', o: 'rgba(255,167,38,0.35)', p: 'rgba(171,71,188,0.35)' }
  const colorSolid = { y: '#FFEB3B', g: '#66BB6A', b: '#42A5F5', r: '#EF5350', o: '#FFA726', p: '#AB47BC' }
  let cfiRange = ''

  if (fmtIsEpubLike.value && rendition) {
    try {
      // 通过 rendition 的 selections API 获取 CFI range
      const result = getIframeSelection()
      if (result && result.sel && result.sel.rangeCount > 0) {
        const range = result.sel.getRangeAt(0)
        // epub.js 0.3 的正确方式：用 book 的 section 生成 CFI
        try {
          // 方法1: rendition.currentLocation().start.cfi 获取当前 section
          const currentLoc = rendition.currentLocation()
          const sectionHref = currentLoc?.start?.href
          if (sectionHref && bookInstance.spine) {
            const section = bookInstance.spine.get(sectionHref)
            if (section) {
              cfiRange = section.cfiFromRange(range)
            }
          }
        } catch (e) { console.warn('cfiFromRange error:', e) }

        if (cfiRange) {
          rendition.annotations.highlight(cfiRange, {}, () => {}, undefined, {
            fill: colorMap[color] || colorMap.y,
            'fill-opacity': '0.4',
            'mix-blend-mode': 'multiply'
          })
        }
      }
    } catch (e) { console.warn('highlight error:', e) }
  }
  saveHighlightToBackend(text, '', color, cfiRange)
  closeSelectionMenu()
  clearAllSelections()
  showToast('已添加高亮')
}

function applyUnderline() {
  const text = selectionMenu.value.text
  if (!text) return
  saveHighlightToBackend(text, '', 'underline', '')
  closeSelectionMenu()
  clearAllSelections()
  showToast('已添加下划线')
}

function applyStrikethrough() {
  const text = selectionMenu.value.text
  if (!text) return
  saveHighlightToBackend(text, '', 'strikethrough', '')
  closeSelectionMenu()
  clearAllSelections()
  showToast('已添加删除线标记')
}

async function saveHighlightToBackend(text, noteText, color, cfiRange) {
  try {
    const res = await fetch(`/api/reader/${route.params.id}/note`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chapter_title: store.chapterTitle || '', text, note_text: noteText || '', color, cfi_range: cfiRange || '' }) })
    const json = await res.json()
    if (json.code === 0) {
      store.notes.unshift({ id: json.data.id, text, note: noteText || '', color, chapter: store.chapterTitle || '', time: new Date().toLocaleString(), cfi: cfiRange || '' })
      renderHighlightsFromNotes()
    }
  } catch (e) { console.error('保存笔记失败:', e) }
}

function openNoteModalWithColor(color) {
  let cfiRange = ''
  try {
    const loc = rendition?.currentLocation?.()
    if (loc?.start?.cfi) cfiRange = loc.start.cfi
  } catch (e) {}
  noteModal.value = { visible: true, selectedText: selectionMenu.value.text, noteText: '', color: color || 'y', cfiRange }
  closeSelectionMenu()
}
function closeNoteModal() { noteModal.value.visible = false }
async function saveNote() { await saveHighlightToBackend(noteModal.value.selectedText, noteModal.value.noteText, noteModal.value.color, noteModal.value.cfiRange); closeNoteModal(); showToast('笔记已保存') }
async function lookupWord() {
  const t = selectionMenu.value.text.trim()
  closeSelectionMenu()
  clearAllSelections()
  if (!t) return
  const word = t.split(/\s+/)[0].replace(/[^a-zA-Z]/g, '').toLowerCase()
  if (!word || word.length < 2) {
    activePanel.value = 'ai'
    aiInput.value = `请解释: ${t}`
    return
  }
  showToast('正在查词...')
  try {
    const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`)
    if (res.ok) {
      const data = await res.json()
      const entry = data[0]
      let result = `**${entry.word}**`
      if (entry.phonetic) result += `  /${entry.phonetic}/`
      result += '\n\n'
      for (const meaning of entry.meanings.slice(0, 2)) {
        result += `*${meaning.partOfSpeech}*\n`
        for (const def of meaning.definitions.slice(0, 3)) {
          result += `- ${def.definition}\n`
          if (def.example) result += `  _例: ${def.example}_\n`
        }
        result += '\n'
      }
      activePanel.value = 'ai'
      aiMessages.value.push({ role: 'user', content: `查字典: ${word}` })
      aiMessages.value.push({ role: 'assistant', content: result })
    } else {
      throw new Error('not found')
    }
  } catch {
    activePanel.value = 'ai'
    aiInput.value = `请解释词语: ${t}`
  }
}

async function translateSelection() {
  const t = selectionMenu.value.text
  closeSelectionMenu()
  clearAllSelections()
  if (!t) return
  showToast('正在翻译...')
  try {
    const res = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: t, from: 'auto', to: 'zh' })
    })
    const json = await res.json()
    if (json.code === 0 && json.data) {
      activePanel.value = 'ai'
      aiMessages.value.push({ role: 'user', content: `翻译: ${t}` })
      aiMessages.value.push({ role: 'assistant', content: json.data })
    } else {
      activePanel.value = 'ai'
      aiInput.value = `请翻译为中文: ${t}`
    }
  } catch {
    activePanel.value = 'ai'
    aiInput.value = `请翻译为中文: ${t}`
  }
}
function searchSelection() { const t = selectionMenu.value.text; closeSelectionMenu(); clearAllSelections(); window.open(`https://www.baidu.com/s?wd=${encodeURIComponent(t)}`, '_blank') }
function copySelectedText() { navigator.clipboard.writeText(selectionMenu.value.text).then(() => showToast('已复制')).catch(() => showToast('复制失败')); closeSelectionMenu(); clearAllSelections() }

// ==================== Notes & Bookmarks ====================
function noteColorClass(c) { return { y: 'nc-y', g: 'nc-g', b: 'nc-b', r: 'nc-r', o: 'nc-o', p: 'nc-p' }[c] || 'nc-y' }

function exportNotes() {
  if (!store.notes.length) { showToast('暂无笔记可导出'); return }
  const bookTitle = store.currentBook?.title || '未知书籍'
  const colorLabels = { y: '黄色', g: '绿色', b: '蓝色', r: '红色', o: '橙色', p: '紫色', underline: '下划线', strikethrough: '删除线' }
  let md = `# 《${bookTitle}》笔记\n\n`
  md += `> 导出时间: ${new Date().toLocaleString()}\n`
  md += `> 笔记数量: ${store.notes.length}\n\n---\n\n`
  store.notes.forEach((n, i) => {
    md += `## 笔记 ${i + 1}\n\n`
    md += `**标注颜色:** ${colorLabels[n.color] || n.color || '默认'}\n\n`
    md += `**原文:**\n\n> ${n.text}\n\n`
    if (n.note) md += `**批注:**\n\n${n.note}\n\n`
    if (n.chapter) md += `**章节:** ${n.chapter}\n\n`
    if (n.time) md += `**时间:** ${n.time}\n\n`
    md += `---\n\n`
  })
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${bookTitle}_笔记.md`
  a.click()
  URL.revokeObjectURL(url)
  showToast('已导出 Markdown 文件')
}
function startEditNote(n) { editingNote.value = { ...n } }
function saveEditNote() {
  if (!editingNote.value) return
  fetch(`/api/reader/${route.params.id}/note`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: editingNote.value.id, note_text: editingNote.value.note, color: editingNote.value.color })
  }).then(() => {
    const idx = store.notes.findIndex(n => n.id === editingNote.value.id)
    if (idx !== -1) { store.notes[idx].note = editingNote.value.note; store.notes[idx].color = editingNote.value.color }
    editingNote.value = null
    showToast('笔记已更新')
  }).catch(() => showToast('更新失败'))
}
async function removeNote(id) { try { await apiRemoveNote(route.params.id, id); await store.removeNote(route.params.id, id); showToast('已删除') } catch { showToast('删除失败') } }
async function removeBookmark(id) { try { await apiRemoveBookmark(route.params.id, id); await store.removeBookmark(route.params.id, id); showToast('已删除') } catch { showToast('删除失败') } }

const notePopup = ref({ visible: false, x: 0, y: 0, note: null })
const footnotePopup = ref({ visible: false, text: '', x: 0, y: 0 })
const traditionalMode = ref(false)
// 缓存双向转换器：S2T 简→繁，T2S 繁→简
let converterS2T = null
let converterT2S = null

// 书内搜索
const searchQuery = ref('')
const searchResults = ref([])
let searchIndex = -1

async function doSearch() {
  if (!bookInstance || !searchQuery.value.trim()) { searchResults.value = []; return }
  showToast('搜索中...')
  try {
    const q = searchQuery.value.trim().toLowerCase()
    const results = []
    const spine = bookInstance.spine
    if (!spine?.items) { showToast('搜索失败'); return }
    
    for (const item of spine.items) {
      try {
        const doc = await item.load(bookInstance.loadXml)
        const text = doc.textContent || ''
        let idx = text.toLowerCase().indexOf(q)
        let count = 0
        while (idx !== -1 && count < 3) {
          results.push({
            cfi: item.href,
            excerpt: text.substring(Math.max(0, idx - 15), idx + q.length + 15),
            spineHref: item.href
          })
          count++
          idx = text.toLowerCase().indexOf(q, idx + 1)
        }
      } catch (e) { continue }
    }
    searchResults.value = results
    searchIndex = -1
    if (results.length > 0) {
      showToast(`找到 ${results.length} 个结果`)
    } else {
      showToast('未找到匹配')
    }
  } catch (e) { showToast('搜索出错: ' + e.message) }
}

function jumpToSearchResult(idx) {
  if (!searchResults.value[idx]) return
  searchIndex = idx
  const result = searchResults.value[idx]
  rendition.display(result.cfi)
  panelVisible.value = false
}
// 对 root 下所有文本节点就地应用转换器
function convertTextNodes(root, conv) {
  const walker = document.createTreeWalker(root, 4 /* Text */, null, false)
  let node
  while (node = walker.nextNode()) {
    const t = node.textContent
    if (t && t.trim()) node.textContent = conv(t)
  }
}
function applyTraditionalMode() {
  if (!rendition) return
  const iframe = document.querySelector('.epub-container iframe')
  if (!iframe?.contentDocument?.body) return
  if (traditionalMode.value) {
    // 简 → 繁：就地转换文本节点
    if (!converterS2T) converterS2T = OpenCC.Converter({ from: 'cn', to: 'tw' })
    convertTextNodes(iframe.contentDocument.body, converterS2T)
  } else {
    // 繁 → 简：同样就地转换，立即生效，无需翻页
    if (!converterT2S) converterT2S = OpenCC.Converter({ from: 'tw', to: 'cn' })
    convertTextNodes(iframe.contentDocument.body, converterT2S)
  }
}

function showNotePopup(note) {
  notePopup.value = { visible: true, x: 0, y: 0, note }
  setTimeout(() => { if (notePopup.value.note?.id === note.id) notePopup.value.visible = false }, 4000)
}
function closeNotePopup() { notePopup.value.visible = false }

function showFootnotePopup(text, rect) {
  // 空文本防护
  if (!text || typeof text !== 'string') return
  // 清理文本：压缩多余空白，保持段落感
  const cleanText = text.replace(/\n\s*\n+/g, '\n\n').replace(/[ \t]+/g, ' ').trim()
  if (!cleanText) return
  // 智能定位：优先在点击位置下方显示，空间不足时显示在上方
  const popupW = 320
  const popupH = 200
  const margin = 8
  let x = rect.left
  let y = rect.bottom + margin
  // 右边界
  if (x + popupW > window.innerWidth - margin) {
    x = Math.max(margin, window.innerWidth - popupW - margin)
  }
  // 左边界
  if (x < margin) x = margin
  // 下方空间不足时，显示在上方
  if (y + popupH > window.innerHeight - margin && rect.top > popupH + margin) {
    y = rect.top - popupH - margin
  }
  // 下边界
  if (y + popupH > window.innerHeight - margin) {
    y = Math.max(margin, window.innerHeight - popupH - margin)
  }
  footnotePopup.value = { visible: true, text: cleanText, x, y }
}

async function deleteNote(id) {
  const bookId = route.params.id
  if (!bookId || !id) return
  try {
    await fetch(`/api/reader/${bookId}/note/${id}`, { method: 'DELETE' })
    store.notes = store.notes.filter(n => n.id !== id)
    closeNotePopup()
    showToast('已删除')
    // 重新渲染所有高亮（移除已删除的）
    renderHighlightsFromNotes()
  } catch (e) { showToast('删除失败') }
}

function renderHighlightsFromNotes() {
  if (!rendition) return
  // 先清除所有已有高亮
  const ann = rendition.annotations
  if (ann._annotations) {
    for (const hash of Object.keys(ann._annotations)) {
      const annotation = ann._annotations[hash]
      try {
        // remove(cfiRange, type) 内部会 encodeURI(cfiRange + type) 生成 hash
        ann.remove(annotation.cfiRange, annotation.type)
      } catch {}
    }
  }
  if (!store.notes.length) return
  for (const note of store.notes) {
    try {
      const colorMap = { y: 'rgba(255,235,59,0.35)', g: 'rgba(102,187,106,0.3)', b: 'rgba(66,165,245,0.3)', r: 'rgba(239,83,80,0.3)', o: 'rgba(255,167,38,0.3)', p: 'rgba(171,71,188,0.3)' }
      const fill = colorMap[note.color] || colorMap.y
      if (note.cfi) {
        rendition.annotations.highlight(note.cfi, {},
          (e) => { e.preventDefault(); e.stopPropagation(); showNotePopup(note) },
          undefined,
          { fill, 'fill-opacity': '0.35', 'mix-blend-mode': 'multiply' }
        )
      }
    } catch (e) { console.warn('render highlight failed:', e) }
  }
}

function jumpToBookmark(bm) {
  if (!rendition) return
  try {
    if (bm.cfi) {
      rendition.display(bm.cfi)
      showToast('已跳转到书签')
      panelVisible.value = false
    } else if (bm.href) {
      rendition.display(bm.href)
      showToast('已跳转到书签')
      panelVisible.value = false
    } else {
      showToast('书签位置信息缺失')
    }
  } catch (e) {
    console.warn('跳转书签失败:', e)
    showToast('跳转失败')
  }
}

async function addBookmark() {
  const bookId = route.params.id
  try {
    // 获取当前 CFI（currentLocation 是方法不是属性）
    let cfi = ''
    try {
      const loc = rendition?.currentLocation?.()
      if (loc?.start?.cfi) cfi = loc.start.cfi
    } catch (e) {}
    const res = await fetch(`/api/reader/${bookId}/bookmark`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: store.chapterTitle || '书签', cfi })
    })
    const json = await res.json()
    if (json.code === 0) {
      store.bookmarks.unshift({ id: json.data.id, title: store.chapterTitle || '书签', time: new Date().toLocaleString(), cfi })
      showToast('书签已添加')
    }
  } catch { showToast('添加书签失败') }
}

// ==================== AI ====================
async function sendAI() {
  const text = aiInput.value.trim()
  if (!text || aiLoading.value) return
  aiMessages.value.push({ role: 'user', content: text }); aiInput.value = ''; aiLoading.value = true
  aiMessages.value.push({ role: 'assistant', content: '', loading: true })
  try {
    const res = await fetch('/api/ai/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bookId: route.params.id, chapter: store.chapterTitle || '', question: text }) })
    const data = await res.json()
    aiMessages.value.pop(); aiMessages.value.push({ role: 'assistant', content: data.reply || data.content || '暂无回复' })
  } catch { aiMessages.value.pop(); aiMessages.value.push({ role: 'assistant', content: 'AI 服务不可用' }) }
  finally { aiLoading.value = false }
}

// ==================== TTS ====================
function toggleTTS() { ttsPlaying.value ? stopTTS() : startTTS() }
function startTTS() {
  if (!('speechSynthesis' in window)) { showToast('浏览器不支持语音合成'); return }
  ttsPlaying.value = true; window.speechSynthesis.cancel()
  const text = format.value === 'txt' ? txtContent.value : ''
  if (!text) { ttsPlaying.value = false; showToast('暂无朗读内容'); return }
  const u = new SpeechSynthesisUtterance(text); u.lang = 'zh-CN'; u.rate = 1.0
  u.onend = () => { ttsPlaying.value = false }; u.onerror = () => { ttsPlaying.value = false }
  window.speechSynthesis.speak(u)
}
function stopTTS() { ttsPlaying.value = false; if ('speechSynthesis' in window) window.speechSynthesis.cancel() }

// ==================== Progress ====================
function handleProgressClick(e) {
  e.stopPropagation()
  const bar = e.currentTarget
  const rect = bar.getBoundingClientRect()
  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
  if (fmtIsPdf.value) { if (pdfTotal.value) pdfGotoPage(Math.round(ratio * pdfTotal.value)) }
  else if (fmtIsComic.value) {
    const targetIdx = Math.round(ratio * comicTotal.value) - 1
    if (targetIdx >= 0 && targetIdx < comicTotal.value) { comicPageIdx.value = targetIdx; readerProgress.value = comicTotal.value ? Math.round(((targetIdx + 1) / comicTotal.value) * 1000) / 10 : 0 }
  }
  else if (bookInstance) {
    if (locationsGenerated) {
      bookInstance.locations.gotoFraction(ratio)
    } else {
      // locations 尚未生成完成，用 display 按比例跳转到 spine 位置
      const spineItems = bookInstance.spine?.items
      if (spineItems && spineItems.length) {
        const idx = Math.min(Math.floor(ratio * spineItems.length), spineItems.length - 1)
        rendition?.display(spineItems[idx].href)
      }
      showToast('位置索引生成中，跳转可能不精确')
    }
  }
}

// ==================== Catalog ====================
function jumpToChapter(index) {
  const ch = store.toc[index]; if (!ch) return
  currentChapterIndex.value = index
  if (rendition && ch.href) rendition.display(ch.href)
  else if (fmtIsPdf.value && ch.href.startsWith('pdf://')) pdfGotoPage(parseInt(ch.href.slice(5), 10))
  showToast(`跳转到: ${ch.label || ch.title}`)
}

// ==================== Init ====================
function initBook() {
  const bookId = route.params.id
  if (!bookId) return
  loading.value = true; loadingMsg.value = '加载中...'; errorMsg.value = ''

  store.loadBook(bookId).then(() => {
    const s = store.settings
    if (s.fontSize) fontSize.value = s.fontSize
    if (s.lineHeight) lineHeight.value = s.lineHeight
    if (s.paragraphSpacing) paragraphSpacing.value = s.paragraphSpacing
    if (s.theme) readerTheme.value = s.theme
    if (s.fontFamily) activeFont.value = s.fontFamily
    if (s.nightAuto) nightAuto.value = s.nightAuto
    if (s.fontWeight) fontWeight.value = s.fontWeight
    if (s.pageMode) pageMode.value = s.pageMode
    if (s.doublePage !== undefined) doublePage.value = s.doublePage
    if (s.pageMarginH !== undefined) pageMarginH.value = s.pageMarginH
    if (s.pageMarginV !== undefined) pageMarginV.value = s.pageMarginV
    if (s.traditionalMode) { traditionalMode.value = true }
    if (s.pdfZoom) pdfZoom.value = s.pdfZoom
    if (s.notesGroupBy) notesGroupBy.value = s.notesGroupBy
    if (s.settingsCollapsed) settingsCollapsed.value = s.settingsCollapsed
    if (store.progress) readerProgress.value = store.progress

    const book = store.currentBook
    if (!book) { errorMsg.value = '书籍不存在'; loading.value = false; return }
    if (!book.file_path) { errorMsg.value = '文件路径缺失'; loading.value = false; return }

    format.value = detectFormat(book.file_path)
    fileUrl.value = buildFileUrl(book)
    if (!fileUrl.value) { errorMsg.value = '无法构建文件 URL'; loading.value = false; return }

    console.log('[Reader] initBook format:', format.value, 'url:', fileUrl.value)

    // 设置网页标题为书名
    document.title = book.title || 'Librate Reader'

    if (format.value === 'epub') initEpub(fileUrl.value)
    else if (format.value === 'txt') initTxt()
    else if (format.value === 'pdf') nextTick(() => initPdf(fileUrl.value))
    else if (fmtIsComic.value) initComic()
    else if (format.value === 'mobi' || format.value === 'azw3') initMobi()
    else { errorMsg.value = '不支持的格式'; loading.value = false }
  }).catch(err => { errorMsg.value = '加载失败: ' + (err.message || ''); loading.value = false })
}

function initEpub(url) {
  console.log('[Reader] initEpub url:', url)
  // Docker/NAS 环境 I/O 较慢，给 45 秒超时
  const epubTimeout = setTimeout(() => {
    if (loading.value) {
      loading.value = false
      errorMsg.value = 'EPUB 加载超时，请检查文件是否存在或稍后重试'
      console.error('[Reader] EPUB 加载超时，url:', url)
    }
  }, 45000)

  try {
    bookInstance = ePub(url)
    bookInstance.ready.then(() => {
      clearTimeout(epubTimeout)
      console.log('[Reader] epub ready OK')
      errorMsg.value = ''

      const nav = bookInstance.navigation
      if (nav?.toc) {
        store.toc = nav.toc.map(item => ({
          id: item.id || item.href, href: item.href,
          label: (item.label || item.title || '').trim(),
          title: (item.label || item.title || '').trim(),
          subitems: item.subitems || []
        }))
      }
      if (!store.toc.length && bookInstance.spine) {
        store.toc = bookInstance.spine.items.map((item, i) => ({ id: i, href: item.href, label: item.href || `章节 ${i + 1}`, title: item.href || `章节 ${i + 1}` }))
      }

      nextTick(() => {
        if (!bookRef.value) { errorMsg.value = '阅读器容器未就绪'; loading.value = false; return }
        initRendition()
      })
    }).catch(err => {
      clearTimeout(epubTimeout)
      console.error('[Reader] epub ready error:', err)
      loading.value = false; errorMsg.value = 'EPUB 加载失败: ' + (err?.message || '')
    })
  } catch (err) { clearTimeout(epubTimeout); errorMsg.value = '无法加载 EPUB: ' + (err?.message || ''); loading.value = false }
}

function initRendition() {
  try {
    const target = bookRef.value
    if (!target) { loading.value = false; return }

    // 用容器的实际像素尺寸，避免 100% 字符串导致比例失调
    const rect = target.getBoundingClientRect()
    const w = Math.floor(rect.width) || 800
    const h = Math.floor(rect.height) || 600

    rendition = bookInstance.renderTo(target, {
      width: w,
      height: h,
      spread: doublePage.value ? 'auto' : 'none',
      minSpreadWidth: 800
    })
    rendition.themes.default({ body: { 'font-family': 'serif' } })
    rendition.flow(pageMode.value === '滚动' ? 'scrolled-doc' : 'paginated')

    // locations 生成与渲染并行执行（不阻塞显示）
    bookInstance.locations.generate(1024).then(() => {
      locationsGenerated = true
    }).catch(() => { locationsGenerated = false })

    const fallback = setTimeout(() => {
      if (loading.value) { loading.value = false; console.warn('[Reader] started timeout') }
    }, 5000)

    rendition.on('started', () => {
      clearTimeout(fallback)
      loading.value = false
      console.log('[Reader] rendition started')
      applyAllSettingsToRendition()
      bindIframeEvents()
      // 恢复上次阅读位置（延迟执行，确保渲染器和 DOM 完全就绪）
      const restoreDetail = resolveRestoreDetail()
      if (restoreDetail && !restoreDetail.startsWith('pdf://') && !restoreDetail.startsWith('comic://')) {
        console.log('[Reader] restoring position:', restoreDetail)
        setTimeout(() => {
          rendition.display(restoreDetail).then(() => {
            console.log('[Reader] position restored successfully')
          }).catch(() => {
            console.warn('[Reader] CFI restore failed, trying first page')
            // 等待后重试，有时 CFI 需要加载对应章节
            setTimeout(() => {
              rendition.display(restoreDetail).catch(() => {
                rendition.display().catch(() => {})
              })
            }, 500)
          })
        }, 300)
      }
    })

    // 记录上次章节 href，避免同章节翻页时重复操作
    let lastSectionHref = ''
    
    // 使用 content hook 在内容显示前注入样式，避免抖动
    rendition.hooks.content.register((contents) => {
      try {
        const doc = contents.document
        if (!doc) return
        // 注入自定义样式（在内容显示前完成，无抖动）
        const themeMap = { light: { bg: '#FAFAFA', color: '#1a1a1a' }, paper: { bg: '#F5F0E6', color: '#2c2c2c' }, cream: { bg: '#FDF6E3', color: '#2c2c2c' }, warm: { bg: '#FFF8F0', color: '#2c2c2c' }, green: { bg: '#E8F0E3', color: '#2c2c2c' }, sepia: { bg: '#F4ECD8', color: '#2c2c2c' }, dark: { bg: '#1a1a1a', color: '#d4d4d4' }, midnight: { bg: '#0d0d0d', color: '#b0b0b0' } }
        const t = themeMap[readerTheme.value] || themeMap.paper
        const fontCss = fontFamilyCss(activeFont.value)
        const css = buildCustomCss(t, fontCss)
        const old = doc.getElementById('reader-custom-style')
        if (old) {
          old.textContent = css
        } else {
          const style = doc.createElement('style')
          style.id = 'reader-custom-style'
          style.textContent = css
          doc.head.appendChild(style)
        }
        // 在内容加载阶段就处理注释图片（最可靠时机）
        styleFootnoteRefs(doc)
        // 清理伪空 div（只含空白字符的 div），避免大量空白页
        cleanupEmptyDivs(doc)
      } catch (e) { console.warn('[Reader] content hook error:', e) }
    })
    
    rendition.on('relocated', (location) => {
      try {
        const href = location?.start?.href || ''
        // 仅在章节切换时绑定事件和高亮（不再重新注入样式，由 content hook 处理）
        if (href !== lastSectionHref) {
          lastSectionHref = href
          setTimeout(() => {
            bindIframeEvents()
            // 如果启用了繁简转换，在章节切换后重新应用
            if (traditionalMode.value) {
              setTimeout(() => applyTraditionalMode(), 100)
            }
          }, 50)
          setTimeout(() => { renderHighlightsFromNotes() }, 200)
        }
        // 每次翻页都更新进度
        if (location?.start) {
          store.chapterTitle = getCurrentChapterTitle(location.start.href)
          const idx = store.toc.findIndex(ch => ch.href === location.start.href)
          if (idx !== -1) currentChapterIndex.value = idx
          if (locationsGenerated && bookInstance.locations?.length() > 0) {
            const pct = bookInstance.locations.percentageFromCfi(location.start.cfi)
            if (pct >= 0) {
              readerProgress.value = Math.round(pct * 1000) / 10
            }
          } else {
            // locations 尚未生成完成，用 spine 位置计算临时进度
            const spineItems = bookInstance.spine?.items
            if (spineItems && spineItems.length > 0) {
              const spineIdx = spineItems.findIndex(item => item.href === location.start.href)
              if (spineIdx !== -1) {
                readerProgress.value = Math.round((spineIdx / spineItems.length) * 1000) / 10
              }
            }
          }
          // 保存进度
          debounceSaveProgress(location)
        }
      } catch (e) { console.warn('[Reader] relocated error:', e) }
    })

    rendition.display()
    console.log('[Reader] rendition.display() called, size:', w, 'x', h)
  } catch (err) {
    console.error('[Reader] initRendition error:', err)
    loading.value = false; errorMsg.value = '阅读器初始化失败: ' + (err.message || '')
  }
}

// 窗口尺寸变化时同步调整 epub.js rendition
function handleResize() {
  if (fmtIsPdf.value) {
    renderPdfPage(pdfPageNum.value)
    return
  }
  if (!rendition || !bookRef.value) return
  const rect = bookRef.value.getBoundingClientRect()
  const w = Math.floor(rect.width)
  const h = Math.floor(rect.height)
  if (w > 0 && h > 0) {
    rendition.resize(w, h)
  }
}

// 鼠标滚轮翻页（仅在翻页模式下生效）
let wheelLock = false
function handleWheel(e) {
  if (pageMode.value === '滚动') return // 滚动模式不拦截
  if (!rendition) return
  e.preventDefault()
  if (wheelLock) return
  wheelLock = true
  if (e.deltaY > 0 || e.deltaX > 0) {
    nextPage()
  } else if (e.deltaY < 0 || e.deltaX < 0) {
    prevPage()
  }
  setTimeout(() => { wheelLock = false }, 300)
}

function destroyRenditions() { if (rendition) { try { rendition.clear() } catch {} rendition = null } }
function getCurrentChapterTitle(href) { if (!href) return ''; return store.toc.find(ch => ch.href === href)?.label || '' }

let saveProgressTimer = null
function debounceSaveProgress(location) {
  const detail = location?.start?.cfi || null
  // 主存储：同步写本地，零延迟、永不丢失
  saveLocalPosition(route.params.id, detail, readerProgress.value)
  // 次存储：防抖上报服务端（跨设备同步），缩短到 1s
  if (saveProgressTimer) clearTimeout(saveProgressTimer)
  saveProgressTimer = setTimeout(() => {
    store.saveProgress(route.params.id, { progress: readerProgress.value, detail })
  }, 1000)
}

// 计算当前阅读位置的 detail（各格式统一），用于卸载/隐藏时立即持久化
function getCurrentDetail() {
  if (fmtIsPdf.value) return `pdf://${pdfPageNum.value}`
  if (fmtIsComic.value) return `comic://${comicPageIdx.value}`
  if (bookInstance && rendition?.currentLocation) {
    try { return rendition.currentLocation()?.start?.cfi || null } catch { return null }
  }
  return null
}

// 立即持久化当前位置：同步写本地 + 信标可靠上报（用于返回/切后台/关标签页，不被导航打断）
function savePositionNow() {
  const bookId = route.params.id
  if (!bookId) return
  const detail = getCurrentDetail()
  saveLocalPosition(bookId, detail, readerProgress.value)
  beaconSaveProgress(bookId, detail, readerProgress.value)
}

function handleVisibilityChange() {
  if (document.visibilityState === 'hidden') savePositionNow()
}

// 解析恢复位置：本地快照优先（通常最新），否则回退服务端
function resolveRestoreDetail() {
  const local = getLocalPosition(route.params.id)
  if (local && local.detail) return local.detail
  return store.progressDetail || null
}
function resolveRestoreProgress() {
  const local = getLocalPosition(route.params.id)
  if (local && typeof local.progress === 'number') return local.progress
  return store.progress || 0
}

// ==================== TXT ====================
async function initTxt() {
  loading.value = true; loadingMsg.value = '正在加载文本...'
  try {
    const res = await fetch(`/api/reader/${route.params.id}/content`)
    const json = await res.json()
    if (json.code !== 0) { errorMsg.value = json.message || '加载失败'; loading.value = false; return }
    txtContent.value = json.data?.content || ''
    loading.value = false
    nextTick(() => {
      const el = txtScrollRef.value
      const restoreProgress = resolveRestoreProgress()
      if (el && restoreProgress) el.scrollTop = (restoreProgress / 100) * (el.scrollHeight - el.clientHeight)
      if (el) el.onscroll = () => {
        const max = el.scrollHeight - el.clientHeight
        readerProgress.value = max > 0 ? Math.round((el.scrollTop / max) * 1000) / 10 : 0
        debounceSaveProgress(null)
      }
    })
  } catch (e) { errorMsg.value = '加载文本失败'; loading.value = false }
}

// ==================== PDF ====================
async function initPdf(url) {
  loading.value = true; loadingMsg.value = '正在加载 PDF...'
  try {
    pdfDoc = await pdfjsLib.getDocument(url).promise
    pdfTotal.value = pdfDoc.numPages
    // 恢复上次阅读页（pdf://N）
    let startPage = 1
    const restoreDetail = resolveRestoreDetail()
    if (restoreDetail && restoreDetail.startsWith('pdf://')) {
      const n = parseInt(restoreDetail.replace('pdf://', ''), 10)
      if (!isNaN(n) && n >= 1 && n <= pdfTotal.value) startPage = n
    }
    pdfPageNum.value = startPage
    loading.value = false
    await nextTick(); await renderPdfPage(startPage)
  } catch (e) { errorMsg.value = 'PDF 加载失败'; loading.value = false }
}

async function renderPdfPage(num) {
  if (!pdfDoc || !pdfCanvas.value) return
  if (pdfRendering) { pdfPendingPage = num; return }
  pdfRendering = true
  try {
    const page = await pdfDoc.getPage(num)
    const dpr = window.devicePixelRatio || 1

    // 自适应高度：根据容器高度计算合适的缩放比例
    const containerH = pdfContainerRef.value?.clientHeight || window.innerHeight - 120
    const containerW = pdfContainerRef.value?.clientWidth || window.innerWidth - 40
    const isDouble = doublePage.value && num < pdfTotal.value
    const pageCount = isDouble ? 2 : 1
    const maxW = (containerW / pageCount) - 8 // 留一点间隙
    const baseViewport = page.getViewport({ scale: 1 })
    const scaleByH = containerH / baseViewport.height
    const scaleByW = maxW / baseViewport.width
    const autoScale = Math.min(scaleByH, scaleByW, 2) * 0.95 // 留一点边距，最大2倍
    const finalScale = (pdfZoom.value === 1.2 ? autoScale : pdfZoom.value) * dpr

    const viewport = page.getViewport({ scale: finalScale })
    pdfCanvas.value.width = viewport.width; pdfCanvas.value.height = viewport.height
    pdfCanvas.value.style.width = (viewport.width / dpr) + 'px'; pdfCanvas.value.style.height = (viewport.height / dpr) + 'px'
    await page.render({ canvasContext: pdfCanvas.value.getContext('2d'), viewport }).promise

    // 双页模式：渲染右侧页面
    if (isDouble && pdfCanvasRight.value) {
      const pageRight = await pdfDoc.getPage(num + 1)
      const vpR = pageRight.getViewport({ scale: finalScale })
      pdfCanvasRight.value.width = vpR.width; pdfCanvasRight.value.height = vpR.height
      pdfCanvasRight.value.style.width = (vpR.width / dpr) + 'px'; pdfCanvasRight.value.style.height = (vpR.height / dpr) + 'px'
      await pageRight.render({ canvasContext: pdfCanvasRight.value.getContext('2d'), viewport: vpR }).promise
    }

    pdfPageNum.value = num; readerProgress.value = Math.round((num / pdfTotal.value) * 1000) / 10
    debounceSaveProgress({ start: { cfi: `pdf://${num}` } })
  } catch (e) { console.error('PDF render error:', e) }
  finally { pdfRendering = false; if (pdfPendingPage !== null) { const n = pdfPendingPage; pdfPendingPage = null; renderPdfPage(n) } }
}

function pdfGotoPage(num) { num = Math.max(1, Math.min(pdfTotal.value, parseInt(num, 10) || 1)); renderPdfPage(num) }
function pdfSetZoom(z) { pdfZoom.value = Math.max(0.5, Math.min(4, Number(z) || 1)); persistSettings(); renderPdfPage(pdfPageNum.value) }

// ==================== 漫画 ====================
async function initComic() {
  loading.value = true; loadingMsg.value = '正在加载漫画...'
  try {
    const res = await fetch(`/api/reader/${route.params.id}/comic-info`)
    const json = await res.json()
    if (json.code === 0 && json.data) {
      comicTotal.value = json.data.total || 0
    }
    comicPageIdx.value = 0
    // 恢复阅读进度
    const restoreDetail = resolveRestoreDetail()
    if (restoreDetail && restoreDetail.startsWith('comic://')) {
      const savedIdx = parseInt(restoreDetail.replace('comic://', ''), 10)
      if (!isNaN(savedIdx) && savedIdx >= 0 && savedIdx < comicTotal.value) {
        comicPageIdx.value = savedIdx
      }
    }
    readerProgress.value = comicTotal.value ? Math.round(((comicPageIdx.value + 1) / comicTotal.value) * 1000) / 10 : 0
    loading.value = false
  } catch (e) {
    console.error('漫画加载失败:', e)
    errorMsg.value = '漫画加载失败'
    loading.value = false
  }
}

async function loadComicPage(idx) {
  // 旧版兼容：不再通过 base64 加载，漫画图片直接通过 URL 引用
  if (idx < 0) return
  comicPageIdx.value = idx
  readerProgress.value = comicTotal.value ? Math.round(((idx + 1) / comicTotal.value) * 1000) / 10 : 0
}

// ==================== MOBI ====================
async function initMobi() {
  loading.value = true; converting.value = true; loadingMsg.value = '正在转换...'
  try {
    const res = await fetch(`/api/reader/${route.params.id}/content`)
    const json = await res.json(); converting.value = false
    if (json.code !== 0) { errorMsg.value = json.message || '转换失败'; loading.value = false; return }
    const epubUrl = json.data?.epub_url || json.data?.file_url || fileUrl.value
    format.value = 'epub'; initEpub(epubUrl)
  } catch (e) { converting.value = false; errorMsg.value = '转换失败'; loading.value = false }
}

// ==================== Cleanup ====================
function cleanup() {
  const bookId = route.params.id
  if (bookId) {
    const detail = getCurrentDetail()
    // 同步写本地（永不丢失）+ 信标可靠上报（不被导航打断）+ 常规请求兜底
    saveLocalPosition(bookId, detail, readerProgress.value)
    if (!beaconSaveProgress(bookId, detail, readerProgress.value)) {
      store.saveProgress(bookId, { progress: readerProgress.value, detail })
    }
  }
  stopTTS(); destroyRenditions()
  if (bookInstance) { try { bookInstance.destroy() } catch {} bookInstance = null }
  if (pdfDoc) { try { pdfDoc.destroy() } catch {} pdfDoc = null }
  locationsGenerated = false
  document.title = 'Librate Reader'
}

function handleKeydown(e) {
  const tag = (e.target?.tagName) || ''
  if (tag === 'INPUT' || tag === 'TEXTAREA') return
  if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); prevPage() }
  else if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); nextPage() }
  else if (e.code === 'Digit1' && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); prevPage() }
  else if (e.code === 'Digit3' && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); nextPage() }
  else if (e.key === 'Escape') {
    if (panelVisible.value) { panelVisible.value = false }
  }
}

function handleDocumentMousedown(e) {
  // 点击注释弹窗外部时关闭
  if (footnotePopup.value.visible) {
    if (!e.target.closest('.footnote-popup-card')) {
      footnotePopup.value.visible = false
    }
  }
  if (!selectionMenu.value.visible) return
  if (e.target.closest('.fixed.z-\\[90\\]') || e.target.closest('.fixed.z-\\[95\\]')) return
  closeSelectionMenu()
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
  window.addEventListener('resize', handleResize)
  document.addEventListener('mousedown', handleDocumentMousedown)
  window.addEventListener('pagehide', savePositionNow)
  document.addEventListener('visibilitychange', handleVisibilityChange)
  readingStartTime.value = Date.now()
  nextTick(() => { applyPageMargins() })
  readingTimer = setInterval(() => {
    if (readingStartTime.value) {
      readingDuration.value = Math.floor((Date.now() - readingStartTime.value) / 1000)
      // 每 30 秒同步到 localStorage（供书架统计使用）
      if (readingDuration.value % 30 === 0 && readingDuration.value > 0) {
        try {
          const today = new Date().toISOString().slice(0, 10)
          const stats = JSON.parse(localStorage.getItem('librate_reading_stats') || '{}')
          stats[today] = (stats[today] || 0) + 30
          localStorage.setItem('librate_reading_stats', JSON.stringify(stats))
        } catch {}
      }
    }
  }, 1000)
  nightCheckTimer = setInterval(checkNightMode, 60000)
  checkNightMode()
  initBook()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('resize', handleResize)
  document.removeEventListener('mousedown', handleDocumentMousedown)
  window.removeEventListener('pagehide', savePositionNow)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  clearInterval(readingTimer)
  clearInterval(nightCheckTimer)
  stopProgressDrag()
  cleanup()
})
</script>

<style scoped>
.reader-panel {
  box-shadow: -8px 0 32px rgba(0, 0, 0, 0.08);
  transition: transform 0.35s cubic-bezier(.25,.46,.45,.94);
}
@media (max-width: 767px) {
  .reader-panel {
    box-shadow: 0 -8px 32px rgba(0, 0, 0, 0.12);
  }
}
@keyframes pageFadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
.page-fade-in { animation: pageFadeIn 0.15s ease-out; }

/* Selection menu transitions */
.selection-menu-enter-active { transition: all 0.15s ease-out; }
.selection-menu-leave-active { transition: all 0.1s ease-in; }
.selection-menu-enter-from, .selection-menu-leave-to { opacity: 0; transform: translate(-50%, -100%) scale(0.95); }

/* Footnote popup transitions */
.footnote-enter-active { transition: all 0.22s cubic-bezier(0.34, 1.56, 0.64, 1); }
.footnote-leave-active { transition: all 0.15s ease-in; }
.footnote-enter-from, .footnote-leave-to { opacity: 0; transform: scale(0.85) translateY(-6px); }
</style>
