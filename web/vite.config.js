import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src')
    }
  },
  server: {
    port: 5173,
    proxy: {
      // 开发时代理到后端服务
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true
      },
      // 书籍静态文件代理（开发时由后端 /book-serve 暴露）
      '/book-serve': {
        target: 'http://localhost:3001',
        changeOrigin: true
      },
      '/books': {
        target: 'http://localhost:3001',
        changeOrigin: true
      },
      '/uploads': {
        target: 'http://localhost:3001',
        changeOrigin: true
      }
    }
  },
  build: {
    // 构建输出到 ../server/public，Docker 只需一个服务
    outDir: resolve(__dirname, '../server/public'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          // pdfjs 单独分包（最大依赖），避免阻塞其他页面加载
          'pdf-worker': ['pdfjs-dist'],
          // epub.js 单独分包
          'epub': ['epubjs'],
        }
      }
    }
  }
})
