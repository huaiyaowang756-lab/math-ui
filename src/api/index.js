import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 120000, // 解析 docx 可能较慢，2 分钟超时
});

/**
 * 上传 docx 文件，创建异步解析任务（立即返回 task_id）
 * @param {File} file
 * @param {boolean} useLatex
 * @param {function} onProgress
 * @returns {Promise<{task_id, status, source_filename}>}
 */
export async function uploadDocx(file, useLatex = true, onProgress) {
  const form = new FormData();
  form.append('file', file);
  form.append('use_latex', useLatex ? '1' : '0');

  const res = await api.post('/upload/', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120000,
    onUploadProgress: onProgress,
  });
  return res.data;
}

/**
 * 获取上传解析任务列表
 * @param {{ limit }} params
 */
export async function listUploadTasks(params = {}) {
  const res = await api.get('/upload/tasks/', { params });
  return res.data;
}

/**
 * 获取单个任务详情（含解析结果）
 * @param {string} taskId
 */
export async function getUploadTask(taskId) {
  const res = await api.get(`/upload/tasks/${taskId}/`);
  return res.data;
}

/**
 * 删除解析任务（进行中或已完成均可删除）
 * @param {string} taskId
 */
export async function deleteUploadTask(taskId) {
  const res = await api.delete(`/upload/tasks/${taskId}/`);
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

/**
 * 上传公式截图，识别为 LaTeX
 * @param {File} file - 图片文件 (png/jpg/jpeg)
 * @returns {Promise<{ latex: string }>}
 */
export async function recognizeFormulaImage(file) {
  const form = new FormData();
  form.append('file', file);
  const res = await api.post('/formula/recognize/', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000, // 公式识别可能较慢
  });
  return res.data;
}

/**
 * 通过图片 URL 识别公式为 LaTeX（用于将图片块转换为公式）
 * @param {string} imageUrl - 图片的完整 URL
 * @returns {Promise<{ latex: string }>}
 */
export async function recognizeFormulaUrl(imageUrl) {
  const res = await api.post('/formula/recognize-url/', { url: imageUrl }, {
    timeout: 60000,
  });
  return res.data;
}

/**
 * 导出选中题目为 Word 文档
 * @param {string[]} ids - 题目 ID 列表
 * @param {'teacher'|'student'|'normal'} mode - 导出模式
 * @returns {Promise<Blob>} docx 文件 Blob
 */
export async function exportQuestions(ids, mode = 'teacher') {
  const res = await api.post('/questions/export/', { ids, mode }, {
    responseType: 'blob',
    timeout: 120000,
  });
  return res.data;
}

// ---------- 知识管理 ----------
/** 获取知识树（分类+节点） */
export async function getKnowledgeTree() {
  const res = await api.get('/knowledge/tree/');
  return res.data;
}

/** 分类 */
export async function listKnowledgeCategories() {
  const res = await api.get('/knowledge/categories/');
  return res.data;
}
export async function createKnowledgeCategory(data) {
  const res = await api.post('/knowledge/categories/create/', data);
  return res.data;
}
export async function updateKnowledgeCategory(id, data) {
  const res = await api.put(`/knowledge/categories/${id}/update/`, data);
  return res.data;
}
export async function deleteKnowledgeCategory(id) {
  const res = await api.delete(`/knowledge/categories/${id}/delete/`);
  return res.data;
}

/** 节点 */
export async function listKnowledgeNodes(params) {
  const res = await api.get('/knowledge/nodes/', { params });
  return res.data;
}
export async function createKnowledgeNode(data) {
  const res = await api.post('/knowledge/nodes/create/', data);
  return res.data;
}
export async function updateKnowledgeNode(id, data) {
  const res = await api.put(`/knowledge/nodes/${id}/update/`, data);
  return res.data;
}
export async function deleteKnowledgeNode(id) {
  const res = await api.delete(`/knowledge/nodes/${id}/delete/`);
  return res.data;
}

export default api;
