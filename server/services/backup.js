const fs = require('fs');
const path = require('path');
const config = require('../config');
const db = require('../db');

const BACKUP_DIR = path.join(path.dirname(config.DB_PATH), 'backups');
if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

/** 安全化文件名，防止路径穿越 */
function safeName(fileName) {
  const base = path.basename(fileName);
  if (!base || base.includes('..') || base.includes('/') || base.includes('\\')) {
    throw new Error('非法文件名');
  }
  return base;
}

/** 生成备份文件名 */
function backupFileName() {
  const now = new Date();
  const ts = now.toISOString().replace(/[:.]/g, '-').slice(0, 19);
  return `bookshop-${ts}.db`;
}

/** 执行备份（better-sqlite3 的 backup 是异步的，需 await） */
async function createBackup() {
  const fileName = backupFileName();
  const dest = path.join(BACKUP_DIR, fileName);
  try {
    await db.backup(dest);
    cleanOldBackups();
    return { success: true, file: fileName, path: dest, size: fs.statSync(dest).size };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/** 清理超过7天的备份 */
function cleanOldBackups() {
  try {
    const files = fs.readdirSync(BACKUP_DIR)
      .filter(f => f.endsWith('.db') && !f.startsWith('pre-restore'))
      .map(f => ({ name: f, path: path.join(BACKUP_DIR, f), mtime: fs.statSync(path.join(BACKUP_DIR, f)).mtime }))
      .sort((a, b) => b.mtime - a.mtime);

    const keep = 7;
    for (let i = keep; i < files.length; i++) {
      try { fs.unlinkSync(files[i].path); } catch (e) {}
    }
  } catch (e) {}
}

/** 获取备份列表 */
function listBackups() {
  if (!fs.existsSync(BACKUP_DIR)) return [];
  return fs.readdirSync(BACKUP_DIR)
    .filter(f => f.endsWith('.db'))
    .map(f => {
      const p = path.join(BACKUP_DIR, f);
      const stat = fs.statSync(p);
      return {
        name: f,
        size: stat.size,
        createdAt: stat.mtime.toISOString(),
      };
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

/** 恢复备份（先安全备份当前库，再覆盖） */
async function restoreBackup(fileName) {
  const safe = safeName(fileName);
  const src = path.join(BACKUP_DIR, safe);
  if (!fs.existsSync(src)) return { success: false, error: '备份文件不存在' };
  try {
    // 先备份当前数据库（防止恢复失败丢失数据）
    const safeBackupName = `pre-restore-${Date.now()}.db`;
    const safeBackup = path.join(BACKUP_DIR, safeBackupName);
    await db.backup(safeBackup);
    // 关闭当前连接的 WAL，确保数据落盘
    db.pragma('wal_checkpoint(TRUNCATE)');
    // 复制备份文件到数据库路径
    fs.copyFileSync(src, config.DB_PATH);
    // 删除可能的 WAL/SHM 文件，避免冲突
    const walPath = config.DB_PATH + '-wal';
    const shmPath = config.DB_PATH + '-shm';
    try { if (fs.existsSync(walPath)) fs.unlinkSync(walPath); } catch (e) {}
    try { if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath); } catch (e) {}
    return { success: true, needRestart: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/** 删除备份 */
function deleteBackup(fileName) {
  const safe = safeName(fileName);
  const p = path.join(BACKUP_DIR, safe);
  if (!fs.existsSync(p)) return { success: false, error: '文件不存在' };
  try {
    fs.unlinkSync(p);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/** 启动自动备份（每天一次） */
function startAutoBackup() {
  let lastDate = new Date().toDateString();
  setInterval(async () => {
    const now = new Date();
    if (now.toDateString() !== lastDate) {
      lastDate = now.toDateString();
      const result = await createBackup();
      console.log('[Backup]', result.success ? '自动备份成功' : '自动备份失败', result.file || result.error);
    }
  }, 60 * 1000); // 每分钟检查一次日期变化
}

module.exports = {
  createBackup,
  listBackups,
  restoreBackup,
  deleteBackup,
  startAutoBackup,
  BACKUP_DIR,
};
