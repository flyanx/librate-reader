// 阅读位置持久化工具（本地优先 + 信标兜底）
//
// 设计目标：无论用户是快速返回、切后台还是直接关标签页，都能可靠保存位置。
// - saveLocalPosition：同步写 localStorage，零延迟、永不丢失，作为主存储。
// - beaconSaveProgress：用 navigator.sendBeacon 在页面卸载/隐藏时可靠上报服务端（不会被导航打断）。
// - getLocalPosition：读取本地快照，用于恢复时优先采用（通常比服务端更新）。
//
// detail 形态：EPUB=CFI 字符串；PDF=`pdf://N`；漫画=`comic://N`；txt 只用 progress 百分比。

const PREFIX = 'librate_pos_'

export function saveLocalPosition(bookId, detail, progress) {
  if (!bookId) return
  try {
    localStorage.setItem(PREFIX + bookId, JSON.stringify({
      detail: detail ?? null,
      progress: typeof progress === 'number' ? progress : null,
      ts: Date.now()
    }))
  } catch {}
}

export function getLocalPosition(bookId) {
  if (!bookId) return null
  try {
    const raw = localStorage.getItem(PREFIX + bookId)
    if (!raw) return null
    const obj = JSON.parse(raw)
    return obj && typeof obj === 'object' ? obj : null
  } catch {
    return null
  }
}

// 页面卸载/隐藏时用信标可靠上报服务端。sendBeacon 专为 unload 场景设计，
// 不会像 fetch/axios 那样被导航中断。失败时返回 false，由调用方决定是否降级。
export function beaconSaveProgress(bookId, detail, progress) {
  if (!bookId) return false
  try {
    const body = JSON.stringify({
      progress: typeof progress === 'number' ? progress : 0,
      detail: detail ?? null
    })
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: 'application/json' })
      return navigator.sendBeacon(`/api/books/${bookId}/progress`, blob)
    }
  } catch {}
  return false
}
