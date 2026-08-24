const express = require('express');
const router = express.Router();
const axios = require('axios');
const db = require('../db');

/**
 * POST /api/ai/chat - 代理到 DeepSeek API
 * 从设置中读取 api_key 和 base_url
 */
router.post('/chat', async (req, res) => {
  try {
    const { messages, model } = req.body;

    // 从设置中读取 AI 配置
    const settings = db.prepare(
      'SELECT setting_key, setting_value FROM reading_settings WHERE setting_key IN (?, ?)'
    ).all('ai_api_key', 'ai_base_url');

    const settingObj = {};
    settings.forEach(s => { settingObj[s.setting_key] = s.setting_value; });

    const apiKey = settingObj.ai_api_key;
    const baseUrl = settingObj.ai_base_url || 'https://api.deepseek.com';

    if (!apiKey) {
      return res.json({ code: -1, data: null, message: '未配置 AI API Key，请在设置中配置' });
    }

    // 调用 DeepSeek 兼容 API
    const response = await axios.post(`${baseUrl}/v1/chat/completions`, {
      model: model || 'deepseek-chat',
      messages,
      stream: false,
    }, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 60000,
    });

    const content = response.data?.choices?.[0]?.message?.content || '';
    res.json({ code: 0, data: { content }, message: 'ok' });
  } catch (err) {
    const msg = err.response?.data?.error?.message || err.message;
    res.json({ code: -1, data: null, message: msg });
  }
});

module.exports = router;
