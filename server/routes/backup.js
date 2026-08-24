const express = require('express');
const router = express.Router();
const backup = require('../services/backup');

/** GET /api/backups - 备份列表 */
router.get('/', (req, res) => {
  res.json({ code: 0, data: backup.listBackups(), message: 'ok' });
});

/** POST /api/backups - 手动备份 */
router.post('/', async (req, res) => {
  const result = await backup.createBackup();
  if (result.success) {
    res.json({ code: 0, data: { name: result.file, size: result.size }, message: '备份成功' });
  } else {
    res.json({ code: -1, data: null, message: result.error });
  }
});

/** POST /api/backups/:name/restore - 恢复备份 */
router.post('/:name/restore', async (req, res) => {
  const result = await backup.restoreBackup(req.params.name);
  if (result.success) {
    res.json({ code: 0, data: null, message: '恢复成功，请重启容器后生效' });
  } else {
    res.json({ code: -1, data: null, message: result.error });
  }
});

/** DELETE /api/backups/:name - 删除备份 */
router.delete('/:name', (req, res) => {
  const result = backup.deleteBackup(req.params.name);
  if (result.success) {
    res.json({ code: 0, data: null, message: '删除成功' });
  } else {
    res.json({ code: -1, data: null, message: result.error });
  }
});

module.exports = router;
