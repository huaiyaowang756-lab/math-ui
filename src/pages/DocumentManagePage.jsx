import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import katex from 'katex';
import {
  Typography, Select, Button, Pagination, Empty, Spin, Card, Modal, Form,
  Input, Tag, message, Table, Space, Upload, Breadcrumb, List, Switch, Tooltip, Dropdown, TreeSelect, Drawer, Radio,
} from 'antd';
import {
  ReloadOutlined, UploadOutlined, DeleteOutlined, EditOutlined, FileOutlined,
  EyeOutlined, DownloadOutlined, ThunderboltOutlined, FolderOutlined, PlusOutlined, MoreOutlined, ShoppingCartOutlined,
} from '@ant-design/icons';
import {
  uploadDocument, listDocuments, getDocument, updateDocument, deleteDocument, parseDocument, createDocumentFolder,
  createPaperDocument,
  copyDocument, listUploadTasks, getUploadTask, fixFormulaLatex, saveQuestions, updateUploadTask,
  listQuestions, finalizeDocumentQuestions, updateQuestion, checkQuestionDuplicates,
} from '../api';
import QuestionFieldsForm from '../components/QuestionFieldsForm';
import QuestionCard from '../components/QuestionCard';

const { Title, Text } = Typography;

const DOC_TYPES = [
  { value: 'exam', label: '试卷' },
  { value: 'topic', label: '专题' },
  { value: 'other', label: '其他' },
];

const QUESTION_STATUS_OPTIONS = [
  { value: '', label: '全部状态' },
  { value: 'unparsed', label: '未解析' },
  { value: 'unimported', label: '题目未入库' },
  { value: 'imported', label: '题目已入库' },
];
const ROOT_FOLDER_VALUE = '__ROOT__';
const QUESTION_TYPE_LABELS = {
  single_choice: { label: '单选题', color: 'blue' },
  multiple_choice: { label: '多选题', color: 'purple' },
  fill_blank: { label: '填空题', color: 'green' },
  solution: { label: '解答题', color: 'orange' },
};

function hasLatexRenderError(content = '') {
  try {
    const html = katex.renderToString(content, {
      throwOnError: false,
      displayMode: false,
      errorColor: '#cc0000',
      strict: false,
    });
    return typeof html === 'string' && html.includes('katex-error');
  } catch {
    return true;
  }
}

function getQuestionPreviewText(question = {}) {
  const blocks = question.questionBody || [];
  const text = blocks
    .filter((b) => b?.type === 'text' && (b?.content || '').trim())
    .map((b) => b.content.trim())
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (text) return text;
  const latex = blocks
    .filter((b) => b?.type === 'latex' && (b?.content || '').trim())
    .map((b) => b.content.trim())
    .join(' ')
    .trim();
  if (latex) return latex;
  return '（无题干文本）';
}

function splitFilename(name = '') {
  const idx = name.lastIndexOf('.');
  if (idx <= 0) return { base: name || '', ext: '' };
  return {
    base: name.slice(0, idx),
    ext: name.slice(idx),
  };
}

function DocumentManagePage() {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [docType, setDocType] = useState('');
  const [questionStatus, setQuestionStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [previewResult, setPreviewResult] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [showAnswer, setShowAnswer] = useState(true);
  const [showAnalysis, setShowAnalysis] = useState(true);
  const [showDetailed, setShowDetailed] = useState(true);
  const [showMeta, setShowMeta] = useState(false);
  const [previewDirtyByIndex, setPreviewDirtyByIndex] = useState({});
  const [previewResultSavedByIndex, setPreviewResultSavedByIndex] = useState({});
  const [previewSavingResultIndex, setPreviewSavingResultIndex] = useState(null);
  const [previewSavedIdByIndex, setPreviewSavedIdByIndex] = useState({});
  const [previewSavingToBankIndex, setPreviewSavingToBankIndex] = useState(null);
  const [previewMetaEditingIndex, setPreviewMetaEditingIndex] = useState(null);
  const [previewMetaSaving, setPreviewMetaSaving] = useState(false);
  const [paperBasket, setPaperBasket] = useState([]); // [{id, question}]
  const [paperBasketOpen, setPaperBasketOpen] = useState(false);
  const [paperSavingOpen, setPaperSavingOpen] = useState(false);
  const [paperSaveMode, setPaperSaveMode] = useState('new'); // new | append_current
  const [paperSaving, setPaperSaving] = useState(false);
  const [batchAddingToBank, setBatchAddingToBank] = useState(false);
  const [previewTaskId, setPreviewTaskId] = useState('');
  const [parsingId, setParsingId] = useState(null);
  const [parseUseLatex, setParseUseLatex] = useState(false);
  const [parseModalOpen, setParseModalOpen] = useState(false);
  const [parseTargetDoc, setParseTargetDoc] = useState(null);
  const [parseTasks, setParseTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [importingFolders, setImportingFolders] = useState(false);
  const [importFolderTargetId, setImportFolderTargetId] = useState('');
  const [folderPath, setFolderPath] = useState([{ id: '', name: '试卷管理' }]);
  const [clipboardDoc, setClipboardDoc] = useState(null);
  const [draggingId, setDraggingId] = useState(null);
  const [dropFolderId, setDropFolderId] = useState('');
  const [editingFileExt, setEditingFileExt] = useState('');
  const [duplicateInBankByIndex, setDuplicateInBankByIndex] = useState({});
  const folderImportInputRef = useRef(null);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [batchMoveOpen, setBatchMoveOpen] = useState(false);
  const [batchMoveTargetParentId, setBatchMoveTargetParentId] = useState(undefined);
  const [batchMoving, setBatchMoving] = useState(false);
  const [folderTreeData, setFolderTreeData] = useState([]);
  const [folderTreeLoading, setFolderTreeLoading] = useState(false);
  const isPreviewFromQuestionBank = !!(previewDoc?.questionIds && previewDoc.questionIds.length > 0);
  const isCustomPaperPreview = isPreviewFromQuestionBank && !(previewDoc?.url || '').trim();
  const previewLatexErrorCount = useMemo(() => {
    const questions = previewResult?.questions || [];
    let count = 0;
    questions.forEach((q) => {
      ['questionBody', 'answer', 'analysis', 'detailedSolution'].forEach((key) => {
        (q?.[key] || []).forEach((b) => {
          if (b?.type === 'latex' && (b?.content || '').trim() && hasLatexRenderError(b.content)) {
            count += 1;
          }
        });
      });
    });
    return count;
  }, [previewResult]);

  const [uploadForm] = Form.useForm();
  const [editForm] = Form.useForm();
  const [parseForm] = Form.useForm();
  const [folderForm] = Form.useForm();
  const [previewMetaForm] = Form.useForm();
  const [paperSaveForm] = Form.useForm();
  const currentFolderId = folderPath[folderPath.length - 1]?.id || '';

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, page_size: pageSize, parent_id: currentFolderId };
      if (docType) params.doc_type = docType;
      if (questionStatus) params.question_status = questionStatus;
      const res = await listDocuments(params);
      setDocuments(res.documents || []);
      setTotal(res.total || 0);
    } catch (err) {
      message.error('加载失败');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, docType, questionStatus, currentFolderId]);

  const fetchParseTasks = useCallback(async () => {
    setTasksLoading(true);
    try {
      const res = await listUploadTasks({ limit: 50 });
      setParseTasks((res.tasks || []).filter((t) => !!t.documentId));
    } catch {
      setParseTasks([]);
    } finally {
      setTasksLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);
  useEffect(() => {
    setSelectedRowKeys([]);
  }, [currentFolderId, page, pageSize, docType, questionStatus]);

  useEffect(() => {
    fetchParseTasks();
  }, [fetchParseTasks]);

  const hasProcessingTask = parseTasks.some((t) => t.status === 'pending' || t.status === 'processing');
  useEffect(() => {
    if (!hasProcessingTask) return undefined;
    const timer = setInterval(fetchParseTasks, 3000);
    return () => clearInterval(timer);
  }, [hasProcessingTask, fetchParseTasks]);

  const handleUpload = async (values) => {
    const fileList = values.file;
    const file = fileList?.[0]?.originFileObj ?? fileList?.[0];
    if (!file) {
      message.warning('请选择文件');
      return;
    }
    const name = (file.name || '').toLowerCase();
    if (!['.doc', '.docx', '.pdf', '.ppt', '.pptx'].some((e) => name.endsWith(e))) {
      message.error('仅支持 Word、PDF、PPT 格式');
      return;
    }
    setUploading(true);
    try {
      await uploadDocument(file, {
        description: values.description || '',
        docType: values.doc_type || 'other',
        tags: values.tags ? (Array.isArray(values.tags) ? values.tags : []) : [],
        videoUrl: values.video_url || '',
        parentId: currentFolderId,
      });
      message.success('上传成功');
      setUploadModalOpen(false);
      uploadForm.resetFields();
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.error || '上传失败');
    } finally {
      setUploading(false);
    }
  };

  const handleEdit = (doc) => {
    setEditingDoc(doc);
    if (doc.isFolder) {
      editForm.setFieldsValue({ filename: doc.filename || '' });
      setEditingFileExt('');
    } else {
      const { base, ext } = splitFilename(doc.filename || '');
      editForm.setFieldsValue({
        filename: base,
        description: doc.description || '',
        docType: doc.docType || 'other',
        tags: doc.tags || [],
        videoUrl: doc.videoUrl || '',
      });
      setEditingFileExt(ext || '');
    }
    setEditModalOpen(true);
  };

  const handleEditSubmit = async (values) => {
    if (!editingDoc) return;
    try {
      if (editingDoc.isFolder) {
        await updateDocument(editingDoc.id, { filename: values.filename || '' });
      } else {
        await updateDocument(editingDoc.id, {
          filename: values.filename || '',
          description: values.description || '',
          docType: values.docType || 'other',
          tags: Array.isArray(values.tags) ? values.tags : [],
          videoUrl: values.videoUrl || '',
        });
      }
      message.success('保存成功');
      setEditModalOpen(false);
      setEditingDoc(null);
      fetchData();
    } catch (err) {
      message.error('保存失败');
    }
  };

  const handlePreview = (doc) => {
    if (doc.questionIds && doc.questionIds.length > 0) {
      setPreviewLoading(true);
      listQuestions({ ids: doc.questionIds.join(','), page_size: Math.max(100, doc.questionIds.length) })
        .then((res) => {
          const qs = res.questions || [];
          if (!qs.length) {
            message.warning('该试卷关联题目为空');
            return;
          }
          setPreviewDoc(doc);
          setPreviewTaskId('');
          setPreviewResult({
            session_id: '',
            source_filename: doc.filename || '',
            asset_base_url: '',
            questions: qs,
          });
          setPreviewDirtyByIndex({});
          setPreviewResultSavedByIndex({});
          setPreviewSavedIdByIndex({});
          setPreviewSavingResultIndex(null);
          setPreviewSavingToBankIndex(null);
          setDuplicateInBankByIndex({});
          setPreviewModalOpen(true);
        })
        .catch(() => message.error('加载题库题目失败'))
        .finally(() => setPreviewLoading(false));
      return;
    }
    const latestCompleted = parseTasks.find((t) => t.documentId === doc.id && t.status === 'completed');
    if (!latestCompleted) {
      message.warning('该试卷暂无已完成的解析任务');
      return;
    }
    setPreviewLoading(true);
    getUploadTask(latestCompleted.id)
      .then((res) => {
        const task = res.task;
        if (!task?.result) {
          message.warning('该任务暂无解析结果');
          return;
        }
        setPreviewDoc(doc);
        setPreviewTaskId(latestCompleted.id);
        setPreviewResult(task.result);
        setPreviewDirtyByIndex({});
        setPreviewResultSavedByIndex({});
        setPreviewSavedIdByIndex({});
        setPreviewSavingResultIndex(null);
        setPreviewSavingToBankIndex(null);
        const taskQuestions = task.result?.questions || [];
        if (taskQuestions.length > 0) {
          checkQuestionDuplicates(taskQuestions)
            .then((dupRes) => {
              const map = {};
              (dupRes.duplicates || []).forEach((d) => {
                map[d.input_index] = d.existing_id;
              });
              setDuplicateInBankByIndex(map);
            })
            .catch(() => setDuplicateInBankByIndex({}));
        } else {
          setDuplicateInBankByIndex({});
        }
        setPreviewModalOpen(true);
      })
      .catch(() => {
        message.error('加载解析结果失败');
      })
      .finally(() => {
        setPreviewLoading(false);
      });
  };

  const handleOpenParse = (doc) => {
    const ext = (doc.filename || '').toLowerCase();
    if (!ext.endsWith('.doc') && !ext.endsWith('.docx')) {
      message.warning('仅支持 .doc、.docx 格式的试卷解析');
      return;
    }
    setParseTargetDoc(doc);
    parseForm.resetFields();
    setParseModalOpen(true);
  };

  const handleParseSubmit = async () => {
    if (!parseTargetDoc) return;
    const values = parseForm.getFieldsValue();
    const presets = {
      difficulty: values.difficulty || '',
      categories: values.categories || [],
      regions: values.regions || [],
      scenario: values.scenario || '',
      knowledgePoints: values.knowledgePoints || [],
    };
    setParsingId(parseTargetDoc.id);
    setParseModalOpen(false);
    try {
      await parseDocument(parseTargetDoc.id, parseUseLatex, presets);
      message.success('已提交解析任务，可在页面顶部查看解析进度');
      await fetchParseTasks();
    } catch (err) {
      message.error(err.response?.data?.error || '解析任务创建失败');
    } finally {
      setParsingId(null);
      setParseTargetDoc(null);
    }
  };

  const handleSaveResult = async (index) => {
    if (!previewTaskId || !previewResult) {
      message.warning('缺少任务信息，无法保存结果');
      return;
    }
    setPreviewSavingResultIndex(index);
    try {
      await updateUploadTask(previewTaskId, { result: previewResult });
      setPreviewResultSavedByIndex((prev) => ({ ...prev, [index]: true }));
      setPreviewDirtyByIndex((prev) => ({ ...prev, [index]: false }));
      message.success('结果已保存');
    } catch (err) {
      message.error(err.response?.data?.error || '保存结果失败');
    } finally {
      setPreviewSavingResultIndex(null);
    }
  };

  const handleConfirmWriteBackToBank = async (index) => {
    const q = previewResult?.questions?.[index];
    if (!q?.id) {
      message.warning('缺少题目ID，无法写回题库');
      return;
    }
    setPreviewSavingResultIndex(index);
    try {
      await updateQuestion(q.id, {
        questionBody: q.questionBody || [],
        answer: q.answer || [],
        analysis: q.analysis || [],
        detailedSolution: q.detailedSolution || [],
      });
      setPreviewResultSavedByIndex((prev) => ({ ...prev, [index]: true }));
      setPreviewDirtyByIndex((prev) => ({ ...prev, [index]: false }));
      message.success('已写回题库');
    } catch (err) {
      message.error(err.response?.data?.error || '写回题库失败');
    } finally {
      setPreviewSavingResultIndex(null);
    }
  };

  const saveQuestionToBank = async (index) => {
    const q = previewResult?.questions?.[index];
    if (!q || !previewResult) return;
    setPreviewSavingToBankIndex(index);
    try {
      const payload = {
        session_id: previewResult.session_id,
        source_filename: previewResult.source_filename || previewDoc?.filename || '',
        asset_base_url: previewResult.asset_base_url || '',
        source_document_id: previewDoc?.id || '',
        source_document_filename: previewDoc?.filename || '',
        questions: [q],
      };
      const res = await saveQuestions(payload);
      if (res.success && res.ids && res.ids[0]) {
        setPreviewSavedIdByIndex((prev) => ({ ...prev, [index]: res.ids[0] }));
        return { handled: true, id: res.ids[0], isDuplicate: false };
      }
      const dup = (res.skipped_duplicates || [])[0];
      const existingId = dup?.existing_id || null;
      if (existingId) {
        setPreviewSavedIdByIndex((prev) => ({ ...prev, [index]: existingId }));
        return { handled: true, id: existingId, isDuplicate: true };
      }
      return { handled: false, id: null, isDuplicate: false };
    } catch (err) {
      message.error(err.response?.data?.error || '保存失败');
      return { handled: false, id: null, isDuplicate: false };
    } finally {
      setPreviewSavingToBankIndex(null);
    }
  };

  const handleAddToQuestionBank = async (index) => {
    const result = await saveQuestionToBank(index);
    if (result?.handled && result?.id) {
      message.success(result.isDuplicate ? '题目重复，已关联到已有题目' : '已添加到题库');
    }
    else message.error('添加失败');
  };

  const handleAddToPaperBasket = (q) => {
    if (!q?.id) return;
    setPaperBasket((prev) => {
      if (prev.some((x) => x.id === q.id)) return prev;
      return [...prev, { id: q.id, question: q }];
    });
  };
  const handleAddAllToPaperBasket = () => {
    const questions = previewResult?.questions || [];
    if (!questions.length) {
      message.warning('暂无可添加题目');
      return;
    }
    setPaperBasket((prev) => {
      const idSet = new Set(prev.map((x) => x.id));
      const additions = questions
        .filter((q) => q?.id)
        .filter((q) => !idSet.has(q.id))
        .map((q) => ({ id: q.id, question: q }));
      if (!additions.length) return prev;
      message.success(`已添加 ${additions.length} 道题到试题篮`);
      return [...prev, ...additions];
    });
  };
  const handleRemoveFromPaperBasket = (qid) => {
    setPaperBasket((prev) => prev.filter((x) => x.id !== qid));
  };
  const handleOpenPaperSave = () => {
    if (paperBasket.length === 0) {
      message.warning('试题篮为空，请先添加题目');
      return;
    }
    setPaperSaveMode('new');
    paperSaveForm.setFieldsValue({
      name: '',
      parentId: currentFolderId,
    });
    setFolderTreeLoading(true);
    fetchFoldersByParent('')
      .then((rootFolders) => setFolderTreeData(toLazyTreeNodes(rootFolders)))
      .catch(() => setFolderTreeData([]))
      .finally(() => setFolderTreeLoading(false));
    setPaperSavingOpen(true);
  };
  const handleSavePaper = async () => {
    const values = await paperSaveForm.validateFields();
    const basketQuestionIds = Array.from(new Set(paperBasket.map((x) => x.id)));
    if (!basketQuestionIds.length) {
      message.warning('试题篮为空');
      return;
    }
    setPaperSaving(true);
    try {
      if (paperSaveMode === 'append_current' && previewDoc?.id) {
        const merged = Array.from(new Set([...(previewDoc.questionIds || []), ...basketQuestionIds]));
        await finalizeDocumentQuestions(previewDoc.id, { questionIds: merged });
        setPreviewDoc((prev) => (prev ? { ...prev, questionIds: merged, questionStatus: 'imported' } : prev));
        message.success('已追加到当前试卷');
      } else {
        await createPaperDocument({
          name: values.name || '',
          parentId: values.parentId || '',
          questionIds: basketQuestionIds,
        });
        message.success('试卷已保存');
      }
      setPaperBasket([]);
      setPaperSavingOpen(false);
      setPaperBasketOpen(false);
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.error || '保存试卷失败');
    } finally {
      setPaperSaving(false);
    }
  };

  const handleBatchAddToQuestionBank = async (mode = 'all') => {
    const totalCount = previewResult?.questions?.length || 0;
    if (!totalCount) return;
    const repairedSet = new Set([
      ...Object.keys(previewDirtyByIndex).filter((k) => !!previewDirtyByIndex[k]).map((k) => Number(k)),
      ...Object.keys(previewResultSavedByIndex).filter((k) => !!previewResultSavedByIndex[k]).map((k) => Number(k)),
    ]);
    const candidates = Array.from({ length: totalCount }, (_, i) => i)
      .filter((i) => !previewSavedIdByIndex[i])
      .filter((i) => (mode === 'repaired' ? repairedSet.has(i) : true));
    if (!candidates.length) {
      message.warning(mode === 'repaired' ? '没有可添加的已修复题目' : '没有可添加的题目');
      return;
    }
    setBatchAddingToBank(true);
    let handledCount = 0;
    let successCount = 0;
    let duplicateCount = 0;
    const linkedIds = [];
    for (let i = 0; i < candidates.length; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const result = await saveQuestionToBank(candidates[i]);
      if (result?.handled && result?.id) {
        handledCount += 1;
        linkedIds.push(result.id);
        if (result.isDuplicate) duplicateCount += 1;
        else successCount += 1;
      }
    }
    setBatchAddingToBank(false);
    if (successCount > 0 || duplicateCount > 0) {
      const msgParts = [];
      if (successCount > 0) msgParts.push(`新增 ${successCount} 题`);
      if (duplicateCount > 0) msgParts.push(`重复关联 ${duplicateCount} 题`);
      message.success(`已处理 ${handledCount} 道题（${msgParts.join('，')}）`);
    }
    if (handledCount < candidates.length) message.warning(`有 ${candidates.length - handledCount} 道题添加失败`);

    if (mode === 'all' && handledCount === candidates.length && previewDoc?.id) {
      const mergedIds = Array.from(new Set([
        ...(previewDoc.questionIds || []),
        ...Object.values(previewSavedIdByIndex).filter(Boolean),
        ...linkedIds,
      ]));
      if (mergedIds.length) {
        try {
          await finalizeDocumentQuestions(previewDoc.id, {
            questionIds: mergedIds,
            taskId: previewTaskId || undefined,
          });
          message.success('已完成入库并清理解析快照');
          fetchData();
          fetchParseTasks();
          setPreviewDoc((prev) => (prev ? { ...prev, questionIds: mergedIds } : prev));
        } catch (err) {
          message.error(err.response?.data?.error || '回填题目列表失败');
        }
      }
    }
  };

  const handleFixLatex = async (questionIndex, sectionKey, blockIndex, latex) => {
    const src = (latex || '').trim();
    if (!src) {
      message.warning('该公式内容为空，无法修复');
      return;
    }
    try {
      const res = await fixFormulaLatex(src);
      const fixed = (res?.latex || '').trim();
      if (!fixed) {
        message.error(res?.error || 'AI 修复失败');
        return;
      }
      let updatedQuestion = null;
      setPreviewResult((prev) => {
        if (!prev?.questions?.[questionIndex]) return prev;
        const questionsNext = [...prev.questions];
        const q = { ...questionsNext[questionIndex] };
        const arr = [...(q[sectionKey] || [])];
        if (!arr[blockIndex] || arr[blockIndex].type !== 'latex') return prev;
        arr[blockIndex] = { ...arr[blockIndex], content: fixed };
        q[sectionKey] = arr;
        questionsNext[questionIndex] = q;
        updatedQuestion = q;
        return { ...prev, questions: questionsNext };
      });
      if (isPreviewFromQuestionBank && updatedQuestion?.id) {
        setPreviewDirtyByIndex((prev) => ({ ...prev, [questionIndex]: true }));
        setPreviewResultSavedByIndex((prev) => ({ ...prev, [questionIndex]: false }));
        message.success('AI 修复完成，请确认写回题库');
      } else {
        setPreviewDirtyByIndex((prev) => ({ ...prev, [questionIndex]: true }));
        setPreviewResultSavedByIndex((prev) => ({ ...prev, [questionIndex]: false }));
        message.success('AI 修复完成');
      }
    } catch (err) {
      message.error(err.response?.data?.error || 'AI 修复失败');
    }
  };

  const hasUnsavedResult = Object.values(previewDirtyByIndex).some(Boolean);
  const openPreviewMetaEditor = (index) => {
    const q = previewResult?.questions?.[index];
    if (!q?.id) {
      message.warning('该题未入库，暂不支持编辑描述和特征');
      return;
    }
    previewMetaForm.setFieldsValue({
      description: q.description || '',
      features: (q.features || []).map((f) => [f?.[0] || '', f?.[1] || '']),
    });
    setPreviewMetaEditingIndex(index);
  };
  const closePreviewMetaEditor = () => {
    setPreviewMetaEditingIndex(null);
    previewMetaForm.resetFields();
  };
  const savePreviewMetaEditor = async () => {
    if (previewMetaEditingIndex === null) return;
    const q = previewResult?.questions?.[previewMetaEditingIndex];
    if (!q?.id) return;
    const values = await previewMetaForm.validateFields();
    const features = (values.features || [])
      .map((f) => [String(f?.[0] || '').trim(), String(f?.[1] || '').trim()])
      .filter((f) => f[0] || f[1]);
    setPreviewMetaSaving(true);
    try {
      await updateQuestion(q.id, {
        description: values.description || '',
        features,
      });
      setPreviewResult((prev) => {
        if (!prev?.questions?.[previewMetaEditingIndex]) return prev;
        const next = [...prev.questions];
        next[previewMetaEditingIndex] = {
          ...next[previewMetaEditingIndex],
          description: values.description || '',
          features,
        };
        return { ...prev, questions: next };
      });
      message.success('题目描述与特征已保存');
      closePreviewMetaEditor();
    } catch (err) {
      message.error(err.response?.data?.error || '保存失败');
    } finally {
      setPreviewMetaSaving(false);
    }
  };
  const handleClosePreview = () => {
    const close = () => {
      setPreviewModalOpen(false);
      setPreviewDoc(null);
      setPreviewTaskId('');
      setPreviewResult(null);
      setPreviewDirtyByIndex({});
      setPreviewResultSavedByIndex({});
      setPreviewSavedIdByIndex({});
      setPreviewSavingResultIndex(null);
      setPreviewSavingToBankIndex(null);
      setDuplicateInBankByIndex({});
      closePreviewMetaEditor();
    };
    if (!hasUnsavedResult) {
      close();
      return;
    }
    Modal.confirm({
      title: '存在未保存结果',
      content: '当前有 AI 修复结果尚未保存，确认直接关闭吗？',
      okText: '直接关闭',
      cancelText: '继续编辑',
      onOk: close,
    });
  };

  const handleDelete = async (id) => {
    try {
      await deleteDocument(id);
      message.success('删除成功');
      fetchData();
    } catch {
      message.error('删除失败');
    }
  };

  const handleDeleteConfirm = (row) => {
    Modal.confirm({
      title: '确定删除？',
      content: row.isFolder ? '将删除该文件夹及其全部内容，是否继续？' : '确定删除该文件吗？',
      okText: '删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: () => handleDelete(row.id),
    });
  };

  const handleCreateFolder = async (values) => {
    try {
      await createDocumentFolder({
        name: values.name,
        parentId: currentFolderId,
      });
      message.success('文件夹已创建');
      setCreateFolderOpen(false);
      folderForm.resetFields();
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.error || '创建文件夹失败');
    }
  };

  const handleMoveToFolder = async (docId, targetFolderId) => {
    if (!docId) return;
    try {
      await updateDocument(docId, { parentId: targetFolderId || '' });
      message.success('移动成功');
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.error || '移动失败');
    }
  };

  const handleCopy = (doc) => {
    setClipboardDoc({ id: doc.id, name: doc.filename || '未命名', isFolder: !!doc.isFolder });
    message.success(`已复制：${doc.filename || '未命名'}`);
  };

  const handlePaste = async () => {
    if (!clipboardDoc?.id) {
      message.warning('请先复制文件或文件夹');
      return;
    }
    try {
      await copyDocument(clipboardDoc.id, { targetParentId: currentFolderId });
      message.success('已粘贴');
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.error || '粘贴失败');
    }
  };
  const fetchFoldersByParent = useCallback(async (parentId = '') => {
    const res = await listDocuments({ page: 1, page_size: 1000, parent_id: parentId });
    return (res.documents || []).filter((d) => d.isFolder);
  }, []);
  const toLazyTreeNodes = (folders = []) => folders.map((folder) => ({
    title: folder.filename || '未命名文件夹',
    value: folder.id,
    key: folder.id,
    isLeaf: false,
    children: undefined,
  }));
  const replaceTreeNodeChildren = (nodes, targetKey, children) => nodes.map((node) => {
    if (node.key === targetKey) {
      return {
        ...node,
        children,
        isLeaf: children.length === 0,
      };
    }
    if (Array.isArray(node.children) && node.children.length > 0) {
      return {
        ...node,
        children: replaceTreeNodeChildren(node.children, targetKey, children),
      };
    }
    return node;
  });
  const openBatchMoveModal = async () => {
    if (!selectedRowKeys.length) {
      message.warning('请先选择要移动的文件或文件夹');
      return;
    }
    setBatchMoveOpen(true);
    setBatchMoveTargetParentId(undefined);
    setFolderTreeLoading(true);
    try {
      const rootFolders = await fetchFoldersByParent('');
      setFolderTreeData(toLazyTreeNodes(rootFolders));
    } catch {
      setFolderTreeData([]);
      message.error('加载目录树失败');
    } finally {
      setFolderTreeLoading(false);
    }
  };
  const handleLoadFolderTreeData = async (treeNode) => {
    if (Array.isArray(treeNode.children)) return;
    const parentId = treeNode.value || '';
    const childFolders = await fetchFoldersByParent(parentId);
    const children = toLazyTreeNodes(childFolders);
    setFolderTreeData((prev) => replaceTreeNodeChildren(prev, treeNode.key, children));
  };
  const handleBatchMove = async () => {
    if (batchMoveTargetParentId === undefined) {
      message.warning('请选择目标目录');
      return;
    }
    const rows = documents.filter((d) => selectedRowKeys.includes(d.id));
    if (!rows.length) {
      message.warning('未找到可移动对象，请重新选择');
      return;
    }
    const targetParentId = batchMoveTargetParentId === ROOT_FOLDER_VALUE ? '' : (batchMoveTargetParentId || '');
    const candidates = rows.filter((r) => (r.parentId || '') !== targetParentId);
    if (!candidates.length) {
      message.warning('所选对象已在目标目录中');
      return;
    }
    setBatchMoving(true);
    const movedIds = [];
    const failedItems = [];
    for (let i = 0; i < candidates.length; i += 1) {
      try {
        // eslint-disable-next-line no-await-in-loop
        const res = await updateDocument(candidates[i].id, { parentId: targetParentId });
        const actualParentId = res?.document?.parentId || '';
        if (actualParentId === targetParentId) movedIds.push(candidates[i].id);
        else failedItems.push({ id: candidates[i].id, name: candidates[i].filename || '未命名', reason: '目标目录校验失败' });
      } catch (err) {
        failedItems.push({
          id: candidates[i].id,
          name: candidates[i].filename || '未命名',
          reason: err?.response?.data?.error || '移动失败',
        });
      }
    }
    // 二次核验：避免“看起来移动了，实际 parentId 不一致”
    const verifiedMovedIds = [];
    for (let i = 0; i < movedIds.length; i += 1) {
      try {
        // eslint-disable-next-line no-await-in-loop
        const detail = await getDocument(movedIds[i]);
        if ((detail?.document?.parentId || '') === targetParentId) verifiedMovedIds.push(movedIds[i]);
        else {
          failedItems.push({
            id: movedIds[i],
            name: detail?.document?.filename || '未命名',
            reason: '移动后父目录不一致',
          });
        }
      } catch {
        failedItems.push({
          id: movedIds[i],
          name: '未命名',
          reason: '移动后校验失败',
        });
      }
    }
    setBatchMoving(false);
    if (verifiedMovedIds.length > 0) message.success(`已移动 ${verifiedMovedIds.length} 项`);
    if (failedItems.length > 0) {
      const preview = failedItems.slice(0, 3).map((x) => `${x.name}：${x.reason}`).join('；');
      message.warning(`${failedItems.length} 项移动失败${preview ? `（${preview}${failedItems.length > 3 ? '…' : ''}）` : ''}`);
    }
    setBatchMoveOpen(false);
    setSelectedRowKeys([]);
    const resolveFolderPath = async (folderId) => {
      const chain = [];
      let currentId = folderId || '';
      while (currentId) {
        // eslint-disable-next-line no-await-in-loop
        const res = await getDocument(currentId);
        const doc = res?.document;
        if (!doc || !doc.isFolder) break;
        chain.push({ id: doc.id, name: doc.filename || '未命名文件夹' });
        currentId = doc.parentId || '';
      }
      return [{ id: '', name: '试卷管理' }, ...chain.reverse()];
    };
    // 仅在存在成功移动项时跳转到目标目录
    try {
      if (verifiedMovedIds.length > 0) {
        const nextPath = await resolveFolderPath(targetParentId);
        setFolderPath(nextPath);
        setPage(1);
        setDocType('');
        setQuestionStatus('');
        // 直接按目标目录拉取，避免 fetchData 闭包仍使用旧 currentFolderId
        const listRes = await listDocuments({
          page: 1,
          page_size: pageSize,
          parent_id: targetParentId,
        });
        setDocuments(listRes.documents || []);
        setTotal(listRes.total || 0);
      }
    } catch {
      // ignore path resolve failure
    }
    if (verifiedMovedIds.length === 0) {
      fetchData();
    }
  };

  const normalizeFolderTreeRoots = (raw) => {
    if (Array.isArray(raw)) return raw;
    if (raw && typeof raw === 'object') {
      if (Array.isArray(raw.children)) return [raw];
      if (Array.isArray(raw.nodes)) return raw.nodes;
      if (Array.isArray(raw.data)) return raw.data;
    }
    return [];
  };

  const buildFolderNode = (node) => {
    if (!node || typeof node !== 'object') return null;
    const name = String(node.title || node.name || '').trim();
    if (!name) return null;
    const childrenRaw = Array.isArray(node.children) ? node.children : [];
    const children = childrenRaw.map(buildFolderNode).filter(Boolean);
    return { name, children };
  };

  const countFolderNodes = (nodes = []) => nodes.reduce(
    (sum, n) => sum + 1 + countFolderNodes(n.children || []),
    0
  );

  const createFolderTree = async (nodes, parentId = '') => {
    let createdCount = 0;
    for (let i = 0; i < nodes.length; i += 1) {
      const current = nodes[i];
      // eslint-disable-next-line no-await-in-loop
      const res = await createDocumentFolder({
        name: current.name,
        parentId: parentId || '',
        order: i,
      });
      createdCount += 1;
      const newParentId = res?.folder?.id || '';
      if ((current.children || []).length > 0 && newParentId) {
        // eslint-disable-next-line no-await-in-loop
        const childCount = await createFolderTree(current.children, newParentId);
        createdCount += childCount;
      }
    }
    return createdCount;
  };

  const handleImportFolderJson = async (file, targetParentId = currentFolderId) => {
    if (!file) return false;
    setImportingFolders(true);
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const roots = normalizeFolderTreeRoots(data).map(buildFolderNode).filter(Boolean);
      if (roots.length === 0) {
        message.error('未识别到可导入的文件夹节点（需要 title/name 与 children）');
        return false;
      }
      const totalNodes = countFolderNodes(roots);
      await createFolderTree(roots, targetParentId || '');
      message.success(`导入成功，已创建 ${totalNodes} 个文件夹`);
      fetchData();
      return false;
    } catch (err) {
      message.error(err?.message || '导入失败，请检查 JSON 格式');
      return false;
    } finally {
      setImportingFolders(false);
    }
  };

  const triggerImportFolderTo = (folderId = '') => {
    if (importingFolders) return;
    setImportFolderTargetId(folderId || '');
    if (folderImportInputRef.current) {
      folderImportInputRef.current.value = '';
      folderImportInputRef.current.click();
    }
  };

  const handleFolderMenuImportChange = async (e) => {
    const file = e?.target?.files?.[0];
    if (!file) return;
    await handleImportFolderJson(file, importFolderTargetId || '');
    if (folderImportInputRef.current) folderImportInputRef.current.value = '';
  };

  const openFolder = (row) => {
    if (!row.isFolder) return;
    setFolderPath((prev) => [...prev, { id: row.id, name: row.filename || '未命名文件夹' }]);
    setPage(1);
  };

  const breadcrumbItems = useMemo(() => folderPath.map((it, idx) => ({
    title: idx === folderPath.length - 1 ? it.name : (
      <Button
        type="link"
        size="small"
        style={{ paddingInline: 0 }}
        onClick={() => {
          setFolderPath(folderPath.slice(0, idx + 1));
          setPage(1);
        }}
      >
        {it.name}
      </Button>
    ),
  })), [folderPath]);

  const columns = [
    {
      title: '文件名',
      dataIndex: 'filename',
      key: 'filename',
      render: (name, row) => (
        <Space size={6}>
          {row.isFolder ? <FolderOutlined style={{ color: '#2563eb' }} /> : <FileOutlined />}
          {row.isFolder ? (
            <Button type="link" size="small" style={{ paddingInline: 0 }} onClick={() => openFolder(row)}>
              {name || '(未命名文件夹)'}
            </Button>
          ) : (
            <span>{name || '(未命名)'}</span>
          )}
        </Space>
      ),
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      width: 360,
      ellipsis: { showTitle: false },
      render: (text) => {
        const value = text || '-';
        const maxChars = 10;
        const shortText = value.length > maxChars ? `${value.slice(0, maxChars)}...` : value;
        return (
          <Tooltip title={value} placement="topLeft">
            <div style={{ whiteSpace: 'nowrap' }}>
              {shortText}
            </div>
          </Tooltip>
        );
      },
    },
    {
      title: '类型',
      dataIndex: 'docType',
      key: 'docType',
      width: 80,
      render: (v, row) => (row.isFolder ? '文件夹' : (DOC_TYPES.find((t) => t.value === v)?.label || v)),
    },
    {
      title: '状态',
      dataIndex: 'questionStatus',
      key: 'questionStatus',
      width: 120,
      render: (v, row) => {
        if (row.isFolder) return '-';
        const map = {
          unparsed: { color: 'default', text: '未解析' },
          unimported: { color: 'processing', text: '题目未入库' },
          imported: { color: 'success', text: '题目已入库' },
        };
        const st = map[v] || map.unparsed;
        return <Tag color={st.color}>{st.text}</Tag>;
      },
    },
    {
      title: '标签',
      dataIndex: 'tags',
      key: 'tags',
      render: (tags) => (tags || []).map((t) => <Tag key={t}>{t}</Tag>),
    },
    {
      title: '讲解视频',
      dataIndex: 'videoUrl',
      key: 'videoUrl',
      ellipsis: true,
      render: (v) => (v ? <a href={v} target="_blank" rel="noopener noreferrer">链接</a> : '-'),
    },
    {
      title: '操作',
      key: 'action',
      width: 280,
      render: (_, row) => {
        const name = (row.filename || row.url || '').toLowerCase();
        const isDoc = name.endsWith('.doc') || name.endsWith('.docx');
        const latestTask = parseTasks.find((t) => t.documentId === row.id);
        const latestCompletedTask = parseTasks.find((t) => t.documentId === row.id && t.status === 'completed');
        const canViewQuestions = (row.questionIds && row.questionIds.length > 0) || !!latestCompletedTask;
        const parsing = latestTask?.status === 'pending' || latestTask?.status === 'processing';
        if (row.isFolder) {
          const folderMenuItems = [
            { key: 'importFolderJson', label: '导入文件夹结构', icon: <UploadOutlined />, onClick: () => triggerImportFolderTo(row.id) },
            { key: 'copy', label: '复制', onClick: () => handleCopy(row) },
            { type: 'divider' },
            { key: 'delete', label: '删除', danger: true, onClick: () => handleDeleteConfirm(row) },
          ];
          return (
            <Space size="small" wrap={false}>
              <Button type="link" size="small" icon={<FolderOutlined />} onClick={() => openFolder(row)}>打开</Button>
              <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(row)}>重命名</Button>
              <Dropdown menu={{ items: folderMenuItems }} trigger={['click']}>
                <Button type="link" size="small" icon={<MoreOutlined />} />
              </Dropdown>
            </Space>
          );
        }
        const fileMenuItems = [
          { key: 'download', label: '下载', icon: <DownloadOutlined />, onClick: () => window.open(`/api/documents/${row.id}/download/`, '_blank') },
          { key: 'edit', label: '重命名/编辑', icon: <EditOutlined />, onClick: () => handleEdit(row) },
          { key: 'copy', label: '复制', onClick: () => handleCopy(row) },
          { type: 'divider' },
          { key: 'delete', label: '删除', icon: <DeleteOutlined />, danger: true, onClick: () => handleDeleteConfirm(row) },
        ];
        return (
        <Space size="small" wrap={false} style={{ whiteSpace: 'nowrap' }}>
          {isDoc && row.questionStatus !== 'imported' && (
            <Button
              type="link"
              size="small"
              icon={<ThunderboltOutlined />}
              loading={parsingId === row.id || parsing}
              onClick={() => handleOpenParse(row)}
            >
              {parsing ? '解析中' : '解析题目'}
            </Button>
          )}
          <Button
            type="link"
            size="small"
            icon={<EyeOutlined />}
            disabled={!canViewQuestions}
            onClick={() => handlePreview(row)}
          >
            查看题目
          </Button>
          <Dropdown menu={{ items: fileMenuItems }} trigger={['click']}>
            <Button type="link" size="small" icon={<MoreOutlined />} />
          </Dropdown>
        </Space>
        );
      },
    },
  ];

  return (
    <div>
      <input
        ref={folderImportInputRef}
        type="file"
        accept=".json,application/json"
        style={{ display: 'none' }}
        onChange={handleFolderMenuImportChange}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0 }}>试卷管理</Title>
        <Space>
          <Select
            value={docType}
            onChange={(v) => { setDocType(v); setPage(1); }}
            options={[{ value: '', label: '全部类型' }, ...DOC_TYPES]}
            style={{ width: 120 }}
          />
          <Select
            value={questionStatus}
            onChange={(v) => { setQuestionStatus(v); setPage(1); }}
            options={QUESTION_STATUS_OPTIONS}
            style={{ width: 140 }}
          />
          <Button icon={<ReloadOutlined />} onClick={fetchData}>刷新</Button>
          <Button icon={<PlusOutlined />} onClick={() => setCreateFolderOpen(true)}>
            新建文件夹
          </Button>
          <Upload
            beforeUpload={(file) => handleImportFolderJson(file, currentFolderId)}
            showUploadList={false}
            accept=".json,application/json"
            maxCount={1}
            disabled={importingFolders}
          >
            <Button icon={<UploadOutlined />} loading={importingFolders}>
              导入文件夹结构
            </Button>
          </Upload>
          <Button onClick={handlePaste} disabled={!clipboardDoc}>
            粘贴
          </Button>
          <Button onClick={openBatchMoveModal} disabled={selectedRowKeys.length === 0}>
            批量移动
          </Button>
          <Button type="primary" icon={<UploadOutlined />} onClick={() => setUploadModalOpen(true)}>
            上传文档
          </Button>
        </Space>
      </div>
      <Card size="small" style={{ marginBottom: 12 }}>
        <Space size={12}>
          <Text type="secondary">当前位置</Text>
          <Breadcrumb items={breadcrumbItems} />
          {clipboardDoc && <Text type="secondary">{`剪贴板：${clipboardDoc.name}`}</Text>}
        </Space>
      </Card>

      <Card
        size="small"
        style={{ marginBottom: 12 }}
        title="解析中试卷"
        extra={<Button type="link" size="small" onClick={fetchParseTasks} loading={tasksLoading}>刷新任务</Button>}
      >
        {(parseTasks.filter((t) => t.status === 'pending' || t.status === 'processing').length === 0) ? (
          <Text type="secondary">当前无解析中的试卷</Text>
        ) : (
          <List
            size="small"
            dataSource={parseTasks.filter((t) => t.status === 'pending' || t.status === 'processing')}
            renderItem={(task) => (
              <List.Item>
                <Space>
                  <Tag color={task.status === 'processing' ? 'processing' : 'default'}>
                    {task.status === 'processing' ? `解析中 ${task.progress || 0}%` : '排队中'}
                  </Tag>
                  <span>{task.sourceFilename}</span>
                </Space>
              </List.Item>
            )}
          />
        )}
      </Card>

      <Card size="small">
        <Spin spinning={loading}>
          {documents.length === 0 && !loading ? (
            <Empty description="当前目录为空，可创建文件夹或上传文档" />
          ) : (
            <Table
              dataSource={documents}
              columns={columns}
              rowSelection={{
                selectedRowKeys,
                onChange: (keys) => setSelectedRowKeys(keys),
                preserveSelectedRowKeys: false,
              }}
              rowKey="id"
              pagination={false}
              scroll={{ x: 'max-content' }}
              rowClassName={(record) => (record.isFolder && dropFolderId === record.id ? 'doc-drop-target' : '')}
              onRow={(record) => ({
                draggable: true,
                onDragStart: (e) => {
                  e.dataTransfer.effectAllowed = 'move';
                  setDraggingId(record.id);
                },
                onDragEnd: () => {
                  setDraggingId(null);
                  setDropFolderId('');
                },
                onDragOver: (e) => {
                  if (!draggingId || draggingId === record.id || !record.isFolder) return;
                  e.preventDefault();
                  e.stopPropagation();
                  setDropFolderId(record.id);
                },
                onDrop: (e) => {
                  if (!record.isFolder) return;
                  e.preventDefault();
                  e.stopPropagation();
                  const sourceId = draggingId;
                  setDraggingId(null);
                  setDropFolderId('');
                  if (sourceId && sourceId !== record.id) {
                    handleMoveToFolder(sourceId, record.id);
                  }
                },
              })}
            />
          )}
        </Spin>
        {total > pageSize && (
          <div style={{ textAlign: 'right', marginTop: 16 }}>
            <Pagination
              current={page}
              pageSize={pageSize}
              total={total}
              onChange={(p, ps) => { setPage(p); setPageSize(ps); }}
              showSizeChanger
              showTotal={(t) => `共 ${t} 条`}
            />
          </div>
        )}
      </Card>

      {/* 上传弹窗 */}
      <Modal
        title={`批量移动（已选 ${selectedRowKeys.length} 项）`}
        open={batchMoveOpen}
        onCancel={() => setBatchMoveOpen(false)}
        onOk={handleBatchMove}
        okText="移动"
        cancelText="取消"
        okButtonProps={{ loading: batchMoving }}
      >
        <Spin spinning={folderTreeLoading}>
          <Space direction="vertical" style={{ width: '100%' }}>
            <Text type="secondary">选择目标目录（可选择根目录）</Text>
            <TreeSelect
              style={{ width: '100%' }}
              value={batchMoveTargetParentId}
              onChange={setBatchMoveTargetParentId}
              loadData={handleLoadFolderTreeData}
              treeData={[
                { title: '试卷管理（根目录）', value: ROOT_FOLDER_VALUE, key: '__root__', children: folderTreeData },
              ]}
              treeDefaultExpandAll={false}
              placeholder="请选择目标目录"
              allowClear={false}
            />
          </Space>
        </Spin>
      </Modal>

      <Modal
        title="上传文档"
        open={uploadModalOpen}
        onCancel={() => { setUploadModalOpen(false); uploadForm.resetFields(); }}
        footer={null}
        width={480}
      >
        <Form form={uploadForm} layout="vertical" onFinish={handleUpload}>
          <Form.Item name="file" label="文件" rules={[{ required: true, message: '请选择文件' }]} valuePropName="fileList" getValueFromEvent={(e) => (e?.fileList ? [e.fileList[e.fileList.length - 1]] : [])}>
            <Upload beforeUpload={() => false} maxCount={1} accept=".doc,.docx,.pdf,.ppt,.pptx">
              <Button icon={<UploadOutlined />}>选择 Word / PDF / PPT 文件</Button>
            </Upload>
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={2} placeholder="文档描述" />
          </Form.Item>
          <Form.Item name="doc_type" label="类型" initialValue="other">
            <Select options={DOC_TYPES} />
          </Form.Item>
          <Form.Item name="tags" label="标签">
            <Select mode="tags" placeholder="输入后回车添加" tokenSeparators={[',']} />
          </Form.Item>
          <Form.Item name="video_url" label="讲解视频地址">
            <Input placeholder="https://..." />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button onClick={() => setUploadModalOpen(false)}>取消</Button>
              <Button type="primary" htmlType="submit" loading={uploading} icon={<UploadOutlined />}>
                上传
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="新建文件夹"
        open={createFolderOpen}
        onCancel={() => { setCreateFolderOpen(false); folderForm.resetFields(); }}
        footer={null}
        width={420}
      >
        <Form form={folderForm} layout="vertical" onFinish={handleCreateFolder}>
          <Form.Item name="name" label="文件夹名称" rules={[{ required: true, message: '请输入文件夹名称' }]}>
            <Input placeholder="例如：高一上学期期中卷" />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button onClick={() => setCreateFolderOpen(false)}>取消</Button>
              <Button type="primary" htmlType="submit">创建</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* 预览弹窗 */}
      <Modal
        title={previewDoc ? `解析结果预览：${previewDoc.filename || '(未命名)'}` : '解析结果预览'}
        open={previewModalOpen}
        onCancel={handleClosePreview}
        footer={null}
        width="92%"
        style={{ top: 24 }}
        styles={{ body: { maxHeight: 'calc(100vh - 140px)', overflow: 'auto' } }}
      >
        <Spin spinning={previewLoading}>
          {!previewResult?.questions?.length ? (
            <Empty description="暂无解析题目" />
          ) : (
            <Space direction="vertical" style={{ width: '100%' }} size={12}>
              <Space size="large">
                <Switch checked={showAnswer} onChange={setShowAnswer} checkedChildren="答案" unCheckedChildren="答案" />
                <Switch checked={showAnalysis} onChange={setShowAnalysis} checkedChildren="分析" unCheckedChildren="分析" />
                <Switch checked={showDetailed} onChange={setShowDetailed} checkedChildren="详解" unCheckedChildren="详解" />
                <Switch checked={showMeta} onChange={setShowMeta} checkedChildren="描述/特征" unCheckedChildren="描述/特征" />
                <Tag color="blue">{`共 ${previewResult.questions.length} 题`}</Tag>
                <Tag color="purple">{`试题篮 ${paperBasket.length}`}</Tag>
                <Tag color={previewLatexErrorCount > 0 ? 'error' : 'success'}>
                  {`解析错误 ${previewLatexErrorCount}`}
                </Tag>
                <Button onClick={handleAddAllToPaperBasket}>添加全部到试题篮</Button>
                {isPreviewFromQuestionBank && previewDoc?.id && (
                  <Button icon={<DownloadOutlined />} onClick={() => window.open(`/api/documents/${previewDoc.id}/download/`, '_blank')}>
                    下载试卷
                  </Button>
                )}
                {!isPreviewFromQuestionBank && (
                  <>
                    <Button loading={batchAddingToBank} onClick={() => handleBatchAddToQuestionBank('repaired')}>
                      批量添加已修复
                    </Button>
                    <Button type="primary" loading={batchAddingToBank} onClick={() => handleBatchAddToQuestionBank('all')}>
                      批量添加全部
                    </Button>
                  </>
                )}
              </Space>
              {previewResult.questions.map((q, i) => (
                <QuestionCard
                  key={`${q.index || i}-${i}`}
                  question={q}
                  assetBaseUrl={previewResult.asset_base_url || ''}
                  showAnswer={showAnswer}
                  showAnalysis={showAnalysis}
                  showDetailed={showDetailed}
                  showMeta={showMeta}
                  onFixLatex={(sectionKey, blockIndex, latex) => handleFixLatex(i, sectionKey, blockIndex, latex)}
                  previewSave={!!previewDirtyByIndex[i]}
                  previewSaveText={isPreviewFromQuestionBank ? '确认写回题库' : '保存结果'}
                  onSave={() => (isPreviewFromQuestionBank ? handleConfirmWriteBackToBank(i) : handleSaveResult(i))}
                  saving={previewSavingResultIndex === i}
                  saved={!!previewResultSavedByIndex[i]}
                  onAddToQuestionBank={isPreviewFromQuestionBank ? null : () => handleAddToQuestionBank(i)}
                  addingToQuestionBank={isPreviewFromQuestionBank ? false : previewSavingToBankIndex === i}
                  addedToQuestionBank={isPreviewFromQuestionBank ? true : !!previewSavedIdByIndex[i]}
                  duplicateInBankId={duplicateInBankByIndex[i] || ''}
                  editable={isPreviewFromQuestionBank}
                  onEdit={isPreviewFromQuestionBank ? () => openPreviewMetaEditor(i) : null}
                  onAddToBasket={() => handleAddToPaperBasket(q)}
                  inBasket={paperBasket.some((x) => x.id === q.id)}
                  showSourceDocActions={!isCustomPaperPreview}
                />
              ))}
            </Space>
          )}
        </Spin>
      </Modal>

      <div
        style={{
          position: 'fixed',
          right: 24,
          bottom: 24,
          zIndex: 1000,
        }}
      >
        <Button
          type="primary"
          size="large"
          icon={<ShoppingCartOutlined />}
          onClick={() => setPaperBasketOpen(true)}
          style={{
            height: 56,
            paddingLeft: 20,
            paddingRight: 20,
            boxShadow: '0 2px 12px rgba(0,0,0,0.15)',
          }}
        >
          试题篮
          {paperBasket.length > 0 && (
            <span
              style={{
                marginLeft: 8,
                background: '#ff4d4f',
                color: '#fff',
                borderRadius: 10,
                padding: '0 6px',
                fontSize: 12,
              }}
            >
              {paperBasket.length}
            </span>
          )}
        </Button>
      </div>

      <Drawer
        title={`试题篮（${paperBasket.length}）`}
        placement="right"
        width={460}
        open={paperBasketOpen}
        onClose={() => setPaperBasketOpen(false)}
        extra={(
          <Space>
            <Button onClick={() => setPaperBasket([])} disabled={paperBasket.length === 0}>清空</Button>
            <Button type="primary" onClick={handleOpenPaperSave} disabled={paperBasket.length === 0}>
              保存到试卷
            </Button>
          </Space>
        )}
      >
        {paperBasket.length === 0 ? (
          <Empty description="暂无题目，请在卡片上点击加入试题篮" />
        ) : (
          <div>
            {paperBasket.map((item, idx) => {
              const q = item.question || {};
              const typeInfo = QUESTION_TYPE_LABELS[q.questionType] || { label: q.questionType || '未知题型', color: 'default' };
              const preview = getQuestionPreviewText(q);
              const short = preview.length > 120 ? `${preview.slice(0, 120)}...` : preview;
              return (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    gap: 8,
                    alignItems: 'flex-start',
                    padding: '10px 0',
                    borderBottom: '1px solid #f0f0f0',
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Space size={6} style={{ marginBottom: 4 }}>
                      <Tag color={typeInfo.color}>{typeInfo.label}</Tag>
                      <Text type="secondary">{`第 ${idx + 1} 题`}</Text>
                    </Space>
                    <div style={{ fontSize: 13, color: '#333', lineHeight: 1.6 }}>
                      {short}
                    </div>
                  </div>
                  <Button type="text" danger size="small" onClick={() => handleRemoveFromPaperBasket(item.id)}>
                    移除
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </Drawer>

      <Modal
        title="保存到试卷"
        open={paperSavingOpen}
        onCancel={() => setPaperSavingOpen(false)}
        onOk={handleSavePaper}
        okText="保存"
        cancelText="取消"
        okButtonProps={{ loading: paperSaving }}
      >
        <Form form={paperSaveForm} layout="vertical">
          {isPreviewFromQuestionBank && previewDoc?.id && (
            <Form.Item label="保存方式">
              <Radio.Group value={paperSaveMode} onChange={(e) => setPaperSaveMode(e.target.value)}>
                <Radio value="new">新建试卷</Radio>
                <Radio value="append_current">追加到当前试卷</Radio>
              </Radio.Group>
            </Form.Item>
          )}
          {paperSaveMode === 'new' && (
            <>
              <Form.Item name="name" label="试卷名称" rules={[{ required: true, message: '请输入试卷名称' }]}>
                <Input placeholder="例如：高一函数专题卷" />
              </Form.Item>
              <Form.Item name="parentId" label="保存位置">
                <TreeSelect
                  style={{ width: '100%' }}
                  treeData={[
                    { title: '试卷管理（根目录）', value: '', key: '__root_save__', children: folderTreeData },
                  ]}
                  loadData={handleLoadFolderTreeData}
                  placeholder="选择保存目录（默认当前目录）"
                  allowClear
                />
              </Form.Item>
            </>
          )}
          <Text type="secondary">{`将保存 ${paperBasket.length} 道题`}</Text>
        </Form>
      </Modal>

      <Modal
        title="编辑题目描述与特征"
        open={previewMetaEditingIndex !== null}
        onCancel={closePreviewMetaEditor}
        onOk={savePreviewMetaEditor}
        okText="保存"
        cancelText="取消"
        okButtonProps={{ loading: previewMetaSaving }}
        width={680}
      >
        <Form form={previewMetaForm} layout="vertical">
          <Form.Item name="description" label="题目描述">
            <Input.TextArea rows={3} placeholder="请输入题目描述" />
          </Form.Item>
          <Form.List name="features">
            {(fields, { add, remove }) => (
              <div>
                <div style={{ marginBottom: 8, color: '#666' }}>特征</div>
                {fields.map((field) => (
                  <Space key={field.key} style={{ display: 'flex', marginBottom: 8 }} align="start">
                    <Form.Item name={[field.name, 0]} style={{ marginBottom: 0 }}>
                      <Input placeholder="特征标题" style={{ width: 180 }} />
                    </Form.Item>
                    <Form.Item name={[field.name, 1]} style={{ marginBottom: 0 }}>
                      <Input.TextArea placeholder="特征描述" autoSize={{ minRows: 1, maxRows: 4 }} style={{ width: 360 }} />
                    </Form.Item>
                    <Button danger type="text" onClick={() => remove(field.name)}>删除</Button>
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add(['', ''])}>添加特征</Button>
              </div>
            )}
          </Form.List>
        </Form>
      </Modal>

      {/* 编辑弹窗 */}
      <Modal
        title={editingDoc?.isFolder ? '重命名文件夹' : '重命名/编辑试卷'}
        open={editModalOpen}
        onCancel={() => { setEditModalOpen(false); setEditingDoc(null); }}
        footer={null}
        width={480}
      >
        <Form form={editForm} layout="vertical" onFinish={handleEditSubmit}>
          {editingDoc?.isFolder ? (
            <Form.Item name="filename" label="文件夹名称" rules={[{ required: true, message: '请输入文件夹名称' }]}>
              <Input />
            </Form.Item>
          ) : (
            <>
              <Form.Item name="filename" label="试卷名称" rules={[{ required: true, message: '请输入试卷名称' }]}>
                <Input />
              </Form.Item>
              <Form.Item label="文件后缀">
                <Input value={editingFileExt || '(无后缀)'} disabled />
              </Form.Item>
              <Form.Item name="description" label="描述">
                <Input.TextArea rows={2} placeholder="文档描述" />
              </Form.Item>
              <Form.Item name="docType" label="类型">
                <Select options={DOC_TYPES} />
              </Form.Item>
              <Form.Item name="tags" label="标签">
                <Select mode="tags" placeholder="输入后回车添加" tokenSeparators={[',']} />
              </Form.Item>
              <Form.Item name="videoUrl" label="讲解视频地址">
                <Input placeholder="https://..." />
              </Form.Item>
            </>
          )}
          <Form.Item>
            <Space>
              <Button onClick={() => setEditModalOpen(false)}>取消</Button>
              <Button type="primary" htmlType="submit">保存</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* 解析预设弹窗 */}
      <Modal
        title={`导入试卷：${parseTargetDoc?.filename || ''}`}
        open={parseModalOpen}
        onCancel={() => { setParseModalOpen(false); setParseTargetDoc(null); }}
        footer={null}
        width={520}
      >
        <div style={{ marginBottom: 16, color: '#666' }}>
          可对解析出的题目预设属性值，不设置则默认为空。导入后可在解析任务详情中对各题进行二次修正。
        </div>
        <div style={{ marginBottom: 12 }}>
          <Space>
            <Text type="secondary">公式处理</Text>
            <Switch
              checked={parseUseLatex}
              onChange={setParseUseLatex}
              checkedChildren="转 LaTeX"
              unCheckedChildren="保留图片"
            />
          </Space>
        </div>
        <Form form={parseForm} layout="vertical" onFinish={handleParseSubmit}>
          <QuestionFieldsForm showDescription={false} showKnowledgePoints={true} />
          <Form.Item style={{ marginTop: 16 }}>
            <Space>
              <Button onClick={() => setParseModalOpen(false)}>取消</Button>
              <Button
                type="primary"
                htmlType="submit"
                icon={<ThunderboltOutlined />}
                loading={parsingId === parseTargetDoc?.id}
              >
                开始解析
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
      <style>{`
        .doc-drop-target td {
          background: #eef2ff !important;
        }
      `}</style>
    </div>
  );
}

export default DocumentManagePage;
