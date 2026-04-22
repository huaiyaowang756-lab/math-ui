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

/** 更新上传解析任务（如回写修复后的 result） */
export async function updateUploadTask(taskId, data) {
  const res = await api.put(`/upload/tasks/${taskId}/`, data);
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

/** 批量检测题目是否已在题库中 */
export async function checkQuestionDuplicates(questions = []) {
  const res = await api.post('/questions/check-duplicates/', { questions });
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
 * 调用 AI 修复 LaTeX（豆包）
 * @param {string} latex
 * @param {string} context
 * @param {string|null} llmModel
 * @returns {Promise<{ latex: string }>}
 */
export async function fixFormulaLatex(latex, context = '', llmModel = null) {
  const res = await api.post('/formula/fix-latex/', {
    latex,
    context,
    llm_model: llmModel || undefined,
  }, {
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

// ---------- 试卷/文档管理 ----------
/** 上传文档到 TOS 并创建记录（Word/PDF/PPT） */
export async function uploadDocument(file, {
  description = '', docType = 'other', tags = [], videoUrl = '', parentId = '',
} = {}) {
  const form = new FormData();
  form.append('file', file);
  form.append('description', description);
  form.append('doc_type', docType);
  form.append('tags', JSON.stringify(tags));
  form.append('video_url', videoUrl);
  form.append('parent_id', parentId || '');
  const res = await api.post('/documents/upload/', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120000,
  });
  return res.data;
}

/** 获取文档列表 */
export async function listDocuments(params = {}) {
  const res = await api.get('/documents/', { params });
  return res.data;
}

/** 创建文件夹 */
export async function createDocumentFolder(data) {
  const res = await api.post('/documents/folders/create/', data);
  return res.data;
}

/** 创建自组试卷（维护题目 ID 列表） */
export async function createPaperDocument(data) {
  const res = await api.post('/documents/papers/create/', data);
  return res.data;
}

/** 获取单个文档 */
export async function getDocument(id) {
  const res = await api.get(`/documents/${id}/`);
  return res.data;
}

/** 更新文档 */
export async function updateDocument(id, data) {
  const res = await api.put(`/documents/${id}/update/`, data);
  return res.data;
}

/** 复制文件/文件夹到目标目录 */
export async function copyDocument(id, data = {}) {
  const res = await api.post(`/documents/${id}/copy/`, data);
  return res.data;
}

/** 删除文档 */
export async function deleteDocument(id) {
  const res = await api.delete(`/documents/${id}/delete/`);
  return res.data;
}

/** 从文档创建解析任务（试卷管理中的 doc/docx 可解析为试题） */
export async function parseDocument(id, useLatex = true, presets = {}) {
  const res = await api.post(`/documents/${id}/parse/`, { use_latex: useLatex, presets });
  return res.data;
}

/** 试卷题目全部入库后，回填题目 ID 并清理解析快照 */
export async function finalizeDocumentQuestions(id, data) {
  const res = await api.post(`/documents/${id}/finalize-questions/`, data);
  return res.data;
}

// ---------- 标签管理（难度、分类、地区、场景） ----------
/** 获取标签列表 */
export async function listTags(tagType) {
  const res = await api.get('/tags/', { params: { tag_type: tagType } });
  return res.data;
}
/** 创建标签 */
export async function createTag(data) {
  const res = await api.post('/tags/create/', data);
  return res.data;
}
/** 更新标签 */
export async function updateTag(id, data) {
  const res = await api.put(`/tags/${id}/update/`, data);
  return res.data;
}
/** 删除标签 */
export async function deleteTag(id) {
  const res = await api.delete(`/tags/${id}/delete/`);
  return res.data;
}
/** 批量排序标签 */
export async function sortTags(ids) {
  const res = await api.post('/tags/sort/', { ids });
  return res.data;
}

// ---------- 知识管理（统一知识节点树） ----------
/** 获取完整知识点树 */
export async function getKnowledgeTree() {
  const res = await api.get('/knowledge/tree/');
  return res.data;
}
/** 获取指定父节点下的直接子节点 */
export async function listKnowledgeNodes(parentId = '') {
  const res = await api.get('/knowledge/nodes/', { params: { parent_id: parentId } });
  return res.data;
}
/** 搜索知识节点（模糊匹配名称） */
export async function searchKnowledgeNodes(q = '', limit = 50) {
  const res = await api.get('/knowledge/nodes/search/', { params: { q, limit } });
  return res.data;
}
/** 批量获取知识节点（按 ID 回显） */
export async function batchGetKnowledgeNodes(ids) {
  if (!ids || ids.length === 0) return { nodes: [] };
  const res = await api.get('/knowledge/nodes/batch/', { params: { ids: ids.join(',') } });
  return res.data;
}
/** 创建知识节点 */
export async function createKnowledgeNode(data) {
  const res = await api.post('/knowledge/nodes/create/', data);
  return res.data;
}
/** 更新知识节点 */
export async function updateKnowledgeNode(id, data) {
  const res = await api.put(`/knowledge/nodes/${id}/update/`, data);
  return res.data;
}
/** 删除知识节点（级联删除所有子孙） */
export async function deleteKnowledgeNode(id) {
  const res = await api.delete(`/knowledge/nodes/${id}/delete/`);
  return res.data;
}
/** 批量排序知识节点 */
export async function sortKnowledgeNodes(ids) {
  const res = await api.post('/knowledge/nodes/sort/', { ids });
  return res.data;
}

// ── 题型管理 ──
export async function getQuestionTypeTree() {
  const res = await api.get('/question-types/tree/');
  return res.data;
}
export async function listQuestionTypeNodes(parentId = '') {
  const res = await api.get('/question-types/nodes/', { params: { parent_id: parentId } });
  return res.data;
}
export async function getQuestionTypeNodesFlat() {
  const res = await api.get('/question-types/nodes/flat/');
  return res.data;
}
export async function createQuestionTypeNode(data) {
  const res = await api.post('/question-types/nodes/create/', data);
  return res.data;
}
export async function updateQuestionTypeNode(id, data) {
  const res = await api.put(`/question-types/nodes/${id}/update/`, data);
  return res.data;
}
export async function deleteQuestionTypeNode(id) {
  const res = await api.delete(`/question-types/nodes/${id}/delete/`);
  return res.data;
}
export async function sortQuestionTypeNodes(ids) {
  const res = await api.post('/question-types/nodes/sort/', { ids });
  return res.data;
}
export async function bindQuestionsToQuestionType(nodeId, questionIds) {
  const res = await api.post(`/question-types/nodes/${nodeId}/bind-questions/`, { questionIds });
  return res.data;
}
export async function getBoundQuestionIds(nodeId) {
  const res = await api.get(`/question-types/nodes/${nodeId}/bound-ids/`);
  return res.data;
}

// ── 运维 ──
/** 手动构建向量索引 */
export async function buildVectors() {
  const res = await api.post('/ops/build-vectors/', {}, { timeout: 300000 });
  return res.data;
}

// ── 大模型管理 ──
export async function listLLMModels() {
  const res = await api.get('/llm-models/');
  return res.data?.models || [];
}
export async function createLLMModel(data) {
  const res = await api.post('/llm-models/create/', data);
  return res.data;
}
export async function getLLMModel(id) {
  const res = await api.get(`/llm-models/${id}/`);
  return res.data;
}
export async function updateLLMModel(id, data) {
  const res = await api.put(`/llm-models/${id}/update/`, data);
  return res.data;
}
export async function deleteLLMModel(id) {
  const res = await api.delete(`/llm-models/${id}/delete/`);
  return res.data;
}

// ── 题目推荐 ──
/** 根据用户输入推荐题目 */
export async function recommendQuestions(query, limit = 5) {
  const res = await api.post('/questions/recommend/', { query, limit });
  return res.data;
}

export default api;
