import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 120000, // 解析 docx 可能较慢，2 分钟超时
});

/**
 * 上传 docx 文件并解析
 * @param {File} file
 * @param {boolean} useLatex
 * @param {function} onProgress
 * @returns {Promise<{session_id, questions, asset_base_url, stats}>}
 */
export async function uploadDocx(file, useLatex = true, onProgress) {
  const form = new FormData();
  form.append('file', file);
  form.append('use_latex', useLatex ? '1' : '0');

  const res = await api.post('/upload/', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: onProgress,
  });
  return res.data;
}

/**
 * 保存确认后的题目到数据库
 * @param {{ session_id, source_filename, asset_base_url, questions }} data
 */
export async function saveQuestions(data) {
  const res = await api.post('/questions/save/', data);
  return res.data;
}

/**
 * 获取已保存的题目列表
 * @param {{ page, page_size, question_type, status }} params
 */
export async function listQuestions(params = {}) {
  const res = await api.get('/questions/', { params });
  return res.data;
}

/**
 * 获取单个题目详情
 */
export async function getQuestion(id) {
  const res = await api.get(`/questions/${id}/`);
  return res.data;
}

/**
 * 更新题目
 */
export async function updateQuestion(id, data) {
  const res = await api.put(`/questions/${id}/update/`, data);
  return res.data;
}

/**
 * 删除单个题目
 */
export async function deleteQuestion(id) {
  const res = await api.delete(`/questions/${id}/delete/`);
  return res.data;
}

/**
 * 批量删除题目
 */
export async function deleteBatch(ids) {
  const res = await api.delete('/questions/batch/', { data: { ids } });
  return res.data;
}

export default api;
