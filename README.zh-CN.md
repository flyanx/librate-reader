<div align="center">

<img src="docs/logo.svg" width="120" height="120" alt="Librate Reader 图标">

<h1>Librate Reader</h1>
<p>自托管电子书图书馆与网页阅读器 —— 支持 EPUB / PDF / TXT / MOBI / CBZ，集成豆瓣元数据刮削、笔记标注与阅读统计。</p>

<img src="docs/librate-cover.svg" width="860" alt="Librate Reader 预览 — 自托管电子书图书馆与阅读器，支持 EPUB PDF TXT MOBI CBZ，豆瓣刮削，Docker/NAS 部署">
<p>
  <img src="https://img.shields.io/badge/version-1.0.0-blue?style=flat-square" alt="version">
  <img src="https://img.shields.io/badge/platform-NAS%20%2F%20Docker-2496ED?style=flat-square&logo=docker" alt="platform">
  <img src="https://img.shields.io/badge/license-MIT-green?style=flat-square" alt="license">
  <img src="https://img.shields.io/badge/Vue-3.0-4FC08D?style=flat-square&logo=vue.js" alt="vue">
  <img src="https://img.shields.io/badge/Node-Express-000000?style=flat-square&logo=nodedotjs" alt="node">
  <img src="https://img.shields.io/badge/SQLite-003B57?style=flat-square&logo=sqlite" alt="sqlite">
</p>
<p><a href="README.md">English</a> · <a href="README.zh-CN.md">简体中文</a></p>
<p>
  <a href="#功能特性"><b>功能特性</b></a> ·
  <a href="#安装部署"><b>安装部署</b></a> ·
  <a href=" #技术架构"><b>技术架构</b></a> ·
  <a href="#api-概览"><b>API</b></a>
</p>

</div>
---

## 简介

**Librate Reader** 是一个自托管的私人电子书图书馆，内置网页阅读器。它统一管理你的个人藏书，自动从**豆瓣**刮削丰富的图书元数据，并在浏览器中直接渲染 **EPUB、PDF、TXT、MOBI/AZW3 和 CBZ/CBR 漫画**——同时提供笔记标注、阅读统计、全文检索和完整的移动端适配体验。

前端基于 **Vue 3 + Vite + Tailwind CSS**，后端基于 **Node.js + Express + SQLite**，以单个 Docker 镜像交付（并提供免构建的 NAS 部署方案），可在任何家庭服务器、NAS 或 VPS 上流畅运行。

---

## 功能特性

### 书架管理
| 特性 | 说明 |
|---|---|
| 多格式支持 | EPUB、PDF、TXT、MOBI/AZW3（经 Calibre 自动转换）、CBZ/CBR 漫画 |
| 豆瓣刮削 | 自动匹配豆瓣图书信息（书名、作者、封面、评分、简介）；封面经后端代理绕过防盗链 |
| 文件夹导入 | 按 NAS 目录结构批量导入，自动根据文件夹名创建分类 |
| 虚拟滚动 | 基于 `vue-virtual-scroller`，数千本书流畅渲染 |
| 分类与排序 | 自定义分类；按书名/作者/评分/进度/最近阅读排序 |
| 批量管理 | 批量选择、移动分类、删除、自动刮削 |

### 阅读器
| 特性 | 说明 |
|---|---|
| EPUB 阅读 | 基于 epub.js；翻页/滚动/双页三种模式，CFI 段落级定位 |
| PDF 阅读 | 基于 pdf.js，支持页码跳转 |
| TXT 阅读 | 自动章节检测，自动识别编码（UTF-8/GBK/Big5） |
| 漫画阅读 | CBZ/CBR 解包渲染；水平/垂直翻页 |
| 阅读设置 | 字号、行距、段距、主题、字体、页边距、夜间模式、自动夜间、繁简转换 |
| 笔记与标注 | 选中文字即可添加笔记/高亮，支持批注编辑和导出 |
| AI 助手 | 基于 DeepSeek 的书籍摘要与智能问答 |
| 阅读进度 | CFI 段落级保存与恢复 |

### 移动端
| 特性 | 说明 |
|---|---|
| 响应式布局 | 768px 断点，桌面/移动端布局自动切换 |
| 触摸交互 | 点击左右半屏翻页、长按书封面弹出菜单、下拉刷新书架 |
| 移动端 UI | 汉堡菜单、底部抽屉设置面板、横向滚动标签栏 |
| 安全区域 | 支持刘海屏/全面屏 safe-area inset |

### 其他
| 特性 | 说明 |
|---|---|
| 中英双语 | 完整的中/英 i18n |
| 深色模式 | 全站深色主题切换 |
| 阅读统计 | 阅读热力图、月度趋势、分类分布 |
| 数据备份 | 每日自动备份，保留 7 天，支持手动备份/恢复 |
| Service Worker | 三级缓存策略，离线可用 |
| 全文搜索 | 基于 SQLite FTS5 的书籍内容全文检索 |

---

## 技术架构

| 层级 | 技术 |
|---|---|
| 前端 | [Vue 3](https://vuejs.org/)（Composition API）、[Vite 6](https://vite.dev/)、[Tailwind CSS](https://tailwindcss.com/)、[Pinia](https://pinia.vuejs.org/)、Vue Router |
| 阅读引擎 | [epub.js](https://github.com/futurepress/epub.js/)、[pdf.js](https://mozilla.github.io/pdf.js/)、OpenCC（繁简转换） |
| 后端 | [Node.js](https://nodejs.org/)、[Express](https://expressjs.com/)、SQLite（[better-sqlite3](https://github.com/WiseLibs/better-sqlite3)） |
| 元数据 | [douban-api-rs](https://github.com/cxfksword/douban-api-rs) —— 豆瓣图书 API |
| AI | DeepSeek API |
| 部署 | Docker、Docker Compose、Service Worker |

---

## 安装部署

### 方式一：Docker Compose（推荐）

```bash
# 1. 克隆仓库
git clone https://github.com/flyanx/librate-reader.git
cd librate-reader

# 2. 启动整套服务（应用 + 豆瓣 API）
docker compose up -d

# 3. 浏览器访问
open http://localhost:8088
```

> 整套服务自带豆瓣 API 容器（仅内部网络，端口 80），开箱即可刮削元数据。

### 方式二：NAS 部署（源码挂载，免构建）

针对绿联等 NAS 设备优化，无需本地构建镜像：

1. 将 `server/` 文件夹上传到 NAS 部署目录
2. 前端有改动时，本地执行 `npm run build`，将 `server/public/` 一并上传
3. 使用 `docker-compose.nas.yml` 部署
4. 首次启动约 1–2 分钟（安装依赖），后续重启约 5 秒

### 方式三：本地开发

```bash
# 后端
cd server
npm install
npm run dev          # http://localhost:3001

# 前端（另开终端）
cd web
npm install
npm run dev          # http://localhost:5173（自动代理 API 到 3001）
```

---

## 配置说明

### 环境变量

| 变量 | 默认值 | 说明 |
|---|---|---|
| `BOOKS_DIR` | `/data/books` | 书籍文件根目录 |
| `BOOKSHOP_DB_PATH` | `/data/db/bookshop.db` | SQLite 数据库路径 |
| `UPLOAD_DIR` | `/data/uploads` | 上传文件目录 |
| `CACHE_DIR` | `/data/cache` | 缓存目录（封面、转换文件） |
| `DOUBAN_API_URL` | `http://douban-api:80` | 豆瓣 API 地址 |
| `BOOKSHOP_PORT` | `3001` | 后端服务端口 |
| `DOCKER_ENV` | — | 设为 `1` 标识 Docker 环境 |
| `DEEPSEEK_API_KEY` | — | DeepSeek API Key（AI 功能） |
| `BAIDU_APPID` | — | 百度翻译 AppID |
| `BAIDU_KEY` | — | 百度翻译密钥 |

### 书籍目录结构

```
/data/books/
├── 小说/
│   ├── 三体.epub
│   └── 百年孤独.pdf
├── 技术/
│   └── JavaScript高级程序设计.pdf
└── 哲学/
    └── 苏菲的世界.epub
```

文件夹名自动成为分类名。支持 WebDAV / NFS / SMB 挂载目录。

---

## 支持的文件格式

| 格式 | 扩展名 | 说明 |
|---|---|---|
| EPUB | `.epub` | 原生支持，完整阅读体验 |
| PDF | `.pdf` | 基于 pdf.js 渲染 |
| TXT | `.txt` | 自动章节检测，自动识别编码 |
| MOBI | `.mobi` | 自动转换为 EPUB |
| AZW3 | `.azw3` | 自动转换为 EPUB |
| CBZ | `.cbz` | 漫画格式，图片序列渲染 |
| CBR | `.cbr` | 漫画格式，需 unrar 解包 |

---

## API 概览

| 路径 | 方法 | 说明 |
|---|---|---|
| `/api/books` | GET | 获取书籍列表 |
| `/api/books/:id` | GET | 获取书籍详情 |
| `/api/books/:id/cover` | GET | 获取书籍封面 |
| `/api/books/:id/settings` | GET/POST/PUT | 读取/保存阅读设置 |
| `/api/books/scan` | POST | 扫描书籍目录 |
| `/api/books/import-folder` | POST | 导入文件夹 |
| `/api/categories` | GET/POST | 分类管理 |
| `/api/douban/search` | GET | 搜索豆瓣图书 |
| `/api/reader/:id/content` | GET | 获取书籍内容 |
| `/api/ai/chat` | POST | AI 对话 |
| `/api/backup` | GET/POST | 备份/恢复 |

---

## 项目结构

```
bookshop/
├── web/                        # 前端源码（Vue 3）
│   ├── src/
│   │   ├── views/              # 页面（BookShelf, Reader, Settings 等）
│   │   ├── components/         # 通用组件（NotesPopup, StatsPopup 等）
│   │   ├── composables/        # useDevice, useLocale, useTheme 等
│   │   ├── stores/             # Pinia 状态管理
│   │   ├── i18n/               # 中/英翻译
│   │   ├── api/                # API 请求封装
│   │   └── utils/              # 工具函数
│   └── vite.config.js          # 构建输出到 ../server/public
├── server/                     # 后端源码（Node.js + Express）
│   ├── routes/                 # books, categories, douban, ai 等
│   ├── services/               # 封面缓存、文件扫描、格式解析等
│   ├── config.js               # 配置
│   ├── db.js                   # SQLite 数据库初始化
│   └── index.js                # Express 入口
├── data/                       # 运行时数据（不入库）
│   ├── books/                  # 书籍文件
│   ├── db/                     # SQLite 数据库
│   ├── cache/                  # 封面缓存
│   └── uploads/                # 上传文件
├── Dockerfile                  # 多阶段构建（前端编译 + 后端运行）
├── docker-compose.yml          # 标准部署
└── docker-compose.nas.yml      # NAS 部署（源码挂载，免构建）
```

---

## 开发指南

```bash
# 构建前端（产物输出到 ../server/public/）
cd web && npm run build

# 运行后端开发模式
cd server && npm run dev
```

### 缓存策略
- **静态资源**：cache-first，基于文件 hash
- **封面图片**：cache-first，7 天有效期
- **API 响应**：stale-while-revalidate

---

## 依赖服务

- **[douban-api-rs](https://github.com/cxfksword/douban-api-rs)** —— 豆瓣图书 API 服务，用于元数据刮削
- **Calibre**（Docker 内自动安装）—— MOBI/AZW3 转 EPUB
- **unrar**（Docker 内自动安装）—— CBR 漫画解包

---

## License

[MIT License](LICENSE)

---

## 致谢

- [Vue.js](https://vuejs.org/) —— 渐进式 JavaScript 框架
- [Vite](https://vite.dev/) —— 新一代前端构建工具
- [Tailwind CSS](https://tailwindcss.com/) —— 实用优先的 CSS 框架
- [epub.js](https://github.com/futurepress/epub.js/) —— 增强的 EPUB 阅读器
- [pdf.js](https://mozilla.github.io/pdf.js/) —— HTML5 PDF 渲染
- [Express](https://expressjs.com/) —— 快速、无主见的 Node.js Web 框架