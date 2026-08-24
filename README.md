<div align="center">

<img src="docs/logo.svg" width="120" height="120" alt="Librate Reader Logo">

<h1>Librate Reader</h1>
<p>Self-hosted ebook library &amp; reader — EPUB, PDF, TXT, MOBI &amp; CBZ. Douban metadata scraping, built-in reading, notes &amp; stats.</p>

<img src="docs/librate-cover.svg" width="860" alt="Librate Reader preview — self-hosted ebook library and reader, EPUB PDF TXT MOBI CBZ, Douban scraping, Docker deploy">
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
  <a href="#features"><b>Features</b></a> ·
  <a href="#installation"><b>Install</b></a> ·
  <a href="#deployment"><b>Deploy</b></a> ·
  <a href="#api"><b>API</b></a> ·
  <a href="#screenshots"><b>Screenshots</b></a>
</p>

</div>
---

## Introduction

**Librate Reader** is a self-hosted private ebook library with a built-in web reader. It manages your personal collection, scrapes rich metadata from **Douban**, and renders **EPUB, PDF, TXT, MOBI/AZW3 and CBZ/CBR comics** directly in the browser — with annotations, reading statistics, full-text search and a fully responsive mobile experience.

Built with **Vue 3 + Vite + Tailwind CSS** on the frontend and **Node.js + Express + SQLite** on the backend, it ships as a single Docker image (with a NAS-ready, no-build compose file) and runs beautifully on any home server, NAS or VPS.

---

## Features

### Library Management
| Feature | Description |
|---|---|
| Multi-Format | EPUB, PDF, TXT, MOBI/AZW3 (auto-converted via Calibre), CBZ/CBR comics |
| Douban Scraping | Auto-match Douban metadata (title, author, cover, rating, summary); covers served via backend proxy to bypass hotlink protection |
| Folder Import | Bulk-import by NAS directory structure; categories auto-created from folder names |
| Virtual Scrolling | `vue-virtual-scroller` renders thousands of books smoothly |
| Categories & Sorting | Custom categories; sort by title / author / rating / progress / recently read |
| Batch Management | Batch select, move to category, delete, auto-scrape |

### Reader
| Feature | Description |
|---|---|
| EPUB Reader | Built on epub.js; paginated / scrolled / double-page modes with CFI paragraph-level positioning |
| PDF Reader | Based on pdf.js with page jumping |
| TXT Reader | Auto chapter detection, auto encoding detection (UTF-8/GBK/Big5) |
| Comic Reader | CBZ/CBR unpack & render; horizontal / vertical flip |
| Reading Settings | Font size, line height, paragraph spacing, theme, font, margin, night mode, auto-night, traditional-CN toggle |
| Notes & Highlights | Select text to add notes/highlights; edit annotations & export |
| AI Assistant | DeepSeek-powered book summary & smart Q&A |
| Reading Progress | CFI paragraph-level save & restore |

### Mobile
| Feature | Description |
|---|---|
| Responsive Layout | 768px breakpoint; desktop ↔ mobile layouts |
| Touch Gestures | Tap left/right half to turn pages, long-press a cover to open menu, pull-to-refresh |
| Mobile UI | Hamburger menu, bottom drawer settings, horizontal scrolling tag bar |
| Safe Area | Supports notch / edge-to-edge displays |

### More
| Feature | Description |
|---|---|
| Bilingual UI | Full English / Chinese i18n |
| Dark Mode | Global dark theme toggle |
| Reading Stats | Heatmap, monthly trends, category distribution |
| Data Backup | Daily auto-backup, keeps 7 days, manual backup & restore |
| Service Worker | Three-tier caching; offline capable |
| Full-Text Search | SQLite FTS5 full-text search over book content |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | [Vue 3](https://vuejs.org/) (Composition API), [Vite 6](https://vite.dev/), [Tailwind CSS](https://tailwindcss.com/), [Pinia](https://pinia.vuejs.org/), Vue Router |
| Reading Engines | [epub.js](https://github.com/futurepress/epub.js/), [pdf.js](https://mozilla.github.io/pdf.js/), OpenCC (traditional-CN) |
| Backend | [Node.js](https://nodejs.org/), [Express](https://expressjs.com/), SQLite ([better-sqlite3](https://github.com/WiseLibs/better-sqlite3)) |
| Metadata | [douban-api-rs](https://github.com/cxfksword/douban-api-rs) — Douban book API |
| AI | DeepSeek API |
| Deployment | Docker, Docker Compose, Service Worker |

---

## Installation

### Option 1: Docker Compose (Recommended)

```bash
# 1. Clone the repo
git clone https://github.com/flyanx/librate-reader.git
cd librate-reader

# 2. Start the stack (app + Douban API)
docker compose up -d

# 3. Open your browser
open http://localhost:8088
```

> The stack boots its own Douban API container (port 80, internal network only) so metadata scraping works out of the box.

### Option 2: NAS Deployment (Source Mount, No Build)

Optimized for UGREEN & other NAS devices — no local image build required:

1. Upload the `server/` folder to your NAS deploy directory
2. After any frontend change, run `npm run build` locally and upload `server/public/` together
3. Deploy with `docker-compose.nas.yml`
4. First boot takes ~1–2 min (installs dependencies); restarts take ~5 s

### Option 3: Local Development

```bash
# Backend
cd server
npm install
npm run dev          # http://localhost:3001

# Frontend (new terminal)
cd web
npm install
npm run dev          # http://localhost:5173 (proxies API to 3001)
```

---

## Configuration

### Environment Variables

| Variable | Default | Description |
|---|---|---|
| `BOOKS_DIR` | `/data/books` | Root directory of book files |
| `BOOKSHOP_DB_PATH` | `/data/db/bookshop.db` | SQLite database path |
| `UPLOAD_DIR` | `/data/uploads` | Upload directory |
| `CACHE_DIR` | `/data/cache` | Cache directory (covers, converted files) |
| `DOUBAN_API_URL` | `http://douban-api:80` | Douban API address |
| `BOOKSHOP_PORT` | `3001` | Backend service port |
| `DOCKER_ENV` | — | Set to `1` to mark Docker environment |
| `DEEPSEEK_API_KEY` | — | DeepSeek API key (AI features) |
| `BAIDU_APPID` | — | Baidu Translate AppID |
| `BAIDU_KEY` | — | Baidu Translate key |

### Book Directory Layout

```
/data/books/
├── novels/
│   ├── The Three-Body Problem.epub
│   └── One Hundred Years of Solitude.pdf
├── tech/
│   └── JavaScript-High-Performance.pdf
└── philosophy/
    └── Sophie's World.epub
```

Folder names become categories automatically. WebDAV / NFS / SMB mount points are supported.

---

## Supported Formats

| Format | Extension | Notes |
|---|---|---|
| EPUB | `.epub` | Native support, full reading experience |
| PDF | `.pdf` | Rendered via pdf.js |
| TXT | `.txt` | Auto chapter detection, auto encoding |
| MOBI | `.mobi` | Auto-converted to EPUB |
| AZW3 | `.azw3` | Auto-converted to EPUB |
| CBZ | `.cbz` | Comic, image-sequence rendering |
| CBR | `.cbr` | Comic, requires unrar |

---

## API Overview

| Path | Method | Description |
|---|---|---|
| `/api/books` | GET | List books |
| `/api/books/:id` | GET | Book detail |
| `/api/books/:id/cover` | GET | Book cover |
| `/api/books/:id/settings` | GET/POST/PUT | Read / save reading settings |
| `/api/books/scan` | POST | Scan book directory |
| `/api/books/import-folder` | POST | Import folder |
| `/api/categories` | GET/POST | Category management |
| `/api/douban/search` | GET | Search Douban books |
| `/api/reader/:id/content` | GET | Book content |
| `/api/ai/chat` | POST | AI chat |
| `/api/backup` | GET/POST | Backup / restore |

---

## Project Structure

```
bookshop/
├── web/                        # Frontend source (Vue 3)
│   ├── src/
│   │   ├── views/              # Pages (BookShelf, Reader, Settings...)
│   │   ├── components/         # Shared components (NotesPopup, StatsPopup...)
│   │   ├── composables/        # useDevice, useLocale, useTheme...
│   │   ├── stores/             # Pinia stores
│   │   ├── i18n/               # en / zh translations
│   │   ├── api/                # API client
│   │   └── utils/              # Utilities
│   └── vite.config.js          # Builds into ../server/public
├── server/                     # Backend source (Node.js + Express)
│   ├── routes/                 # books, categories, douban, ai...
│   ├── services/               # cover cache, file scan, format parsing...
│   ├── config.js               # Configuration
│   ├── db.js                   # SQLite initialization
│   └── index.js                # Express entry
├── data/                       # Runtime data (git-ignored)
│   ├── books/                  # Book files
│   ├── db/                     # SQLite database
│   ├── cache/                  # Cover cache
│   └── uploads/                # Uploaded files
├── Dockerfile                  # Multi-stage build (frontend compile + backend runtime)
├── docker-compose.yml          # Standard deployment
└── docker-compose.nas.yml      # NAS deployment (source mount, no build)
```

---

## Development

```bash
# Build frontend (output goes to ../server/public/)
cd web && npm run build

# Run backend in dev mode
cd server && npm run dev
```

### Caching Strategy
- **Static assets**: cache-first, hash-based
- **Cover images**: cache-first, 7-day TTL
- **API responses**: stale-while-revalidate

---

## Screenshots

_Real app UI screenshots coming soon._

---

## Dependencies

- **[douban-api-rs](https://github.com/cxfksword/douban-api-rs)** — Douban book API service for metadata scraping
- **Calibre** (installed in Docker) — MOBI/AZW3 → EPUB conversion
- **unrar** (installed in Docker) — CBR comic unpacking

---

## License

[MIT License](LICENSE)

---

## Acknowledgements

- [Vue.js](https://vuejs.org/) — The Progressive JavaScript Framework
- [Vite](https://vite.dev/) — Next-generation frontend build tool
- [Tailwind CSS](https://tailwindcss.com/) — A utility-first CSS framework
- [epub.js](https://github.com/futurepress/epub.js/) — Enhanced ePub reader
- [pdf.js](https://mozilla.github.io/pdf.js/) — PDF rendering in HTML5
- [Express](https://expressjs.com/) — Fast, unopinionated Node.js web framework