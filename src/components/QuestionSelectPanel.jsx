import { useState, useEffect, useCallback } from 'react';
import {
  Modal, Select, Space, Typography, Spin, Empty, Checkbox, Button, message,
} from 'antd';
import { listQuestions, bindQuestionsToQuestionType, getBoundQuestionIds } from '../api';
import { useAllTagOptions } from '../hooks/useTags';
import { getQuestionTypeNodesFlat } from '../api';
import QuestionCard from './QuestionCard';

const { Text } = Typography;

const QUESTION_TYPES = [
  { value: '', label: '全部题型' },
  { value: 'single_choice', label: '单选题' },
  { value: 'multiple_choice', label: '多选题' },
  { value: 'fill_blank', label: '填空题' },
  { value: 'solution', label: '解答题' },
];

const STATUS_OPTIONS = [
  { value: '', label: '全部状态' },
  { value: 'pending_verification', label: '待校验' },
  { value: 'online', label: '已上线' },
];

/**
 * 题目选择面板：用于题型节点绑定题目。
 * 支持搜索、筛选，勾选题目后确定绑定。
 */
export default function QuestionSelectPanel({ open, onClose, nodeId, nodeName, onBound }) {
  const [questions, setQuestions] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [loading, setLoading] = useState(false);
  const [binding, setBinding] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [questionType, setQuestionType] = useState('');
  const [status, setStatus] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [category, setCategory] = useState('');
  const [region, setRegion] = useState('');
  const [scenario, setScenario] = useState('');
  const [questionTypeTag, setQuestionTypeTag] = useState('');
  const [questionTypeNodes, setQuestionTypeNodes] = useState([]);

  const tagOptions = useAllTagOptions();

  const fetchQuestions = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    try {
      const params = { page, page_size: pageSize };
      if (questionType) params.question_type = questionType;
      if (status) params.status = status;
      if (difficulty) params.difficulty = difficulty;
      if (category) params.category = category;
      if (region) params.region = region;
      if (scenario) params.scenario = scenario;
      if (questionTypeTag) params.question_type_tag = questionTypeTag;
      const res = await listQuestions(params);
      setQuestions(res.questions || []);
      setTotal(res.total || 0);
    } catch {
      message.error('加载题目失败');
    } finally {
      setLoading(false);
    }
  }, [open, page, pageSize, questionType, status, difficulty, category, region, scenario, questionTypeTag]);

  useEffect(() => {
    fetchQuestions();
  }, [fetchQuestions]);

  useEffect(() => {
    if (open) {
      getQuestionTypeNodesFlat().then((r) => setQuestionTypeNodes(r.nodes || []));
      setPage(1);
      if (nodeId) {
        getBoundQuestionIds(nodeId)
          .then((r) => setSelectedIds(new Set(r.questionIds || [])))
          .catch(() => setSelectedIds(new Set()));
      } else {
        setSelectedIds(new Set());
      }
    }
  }, [open, nodeId]);

  const handleToggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = () => {
    setSelectedIds(new Set(questions.map((q) => q.id)));
  };

  const handleDeselectAll = () => {
    setSelectedIds(new Set());
  };

  const handleConfirm = async () => {
    const ids = [...selectedIds];
    if (ids.length === 0) {
      message.warning('请先选择要绑定的题目');
      return;
    }
    setBinding(true);
    try {
      await bindQuestionsToQuestionType(nodeId, ids);
      message.success(`已绑定 ${ids.length} 道题目`);
      onBound?.();
      onClose?.();
    } catch (err) {
      message.error(err.response?.data?.error || '绑定失败');
    } finally {
      setBinding(false);
    }
  };

  const handleClose = () => {
    setSelectedIds(new Set());
    onClose?.();
  };

  const qtOptions = [
    { value: '', label: '全部题型节点' },
    ...questionTypeNodes.map((n) => ({ value: n.id, label: n.path || n.name })),
  ];

  return (
    <Modal
      title={`绑定题目 - ${nodeName || '题型节点'}`}
      open={open}
      onCancel={handleClose}
      footer={[
        <Button key="cancel" onClick={handleClose}>取消</Button>,
        <Button key="confirm" type="primary" loading={binding} onClick={handleConfirm}>
          确定绑定（已选 {selectedIds.size} 道）
        </Button>,
      ]}
      width="90%"
      destroyOnClose
    >
      <div style={{ marginBottom: 16 }}>
        <Space wrap size="small">
          <Text>题型：</Text>
          <Select value={questionType} onChange={(v) => { setQuestionType(v); setPage(1); }} options={QUESTION_TYPES} style={{ width: 110 }} />
          <Text>状态：</Text>
          <Select value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={STATUS_OPTIONS} style={{ width: 110 }} />
          <Text>题型节点：</Text>
          <Select value={questionTypeTag} onChange={(v) => { setQuestionTypeTag(v); setPage(1); }} options={qtOptions} style={{ width: 160 }} />
          <Text>难度：</Text>
          <Select value={difficulty} onChange={(v) => { setDifficulty(v); setPage(1); }} options={tagOptions.difficulty.options} loading={tagOptions.difficulty.loading} style={{ width: 100 }} />
          <Text>分类：</Text>
          <Select value={category} onChange={(v) => { setCategory(v); setPage(1); }} options={tagOptions.category.options} loading={tagOptions.category.loading} style={{ width: 100 }} />
          <Text>地区：</Text>
          <Select value={region} onChange={(v) => { setRegion(v); setPage(1); }} options={tagOptions.region.options} loading={tagOptions.region.loading} style={{ width: 100 }} />
          <Text>场景：</Text>
          <Select value={scenario} onChange={(v) => { setScenario(v); setPage(1); }} options={tagOptions.scenario.options} loading={tagOptions.scenario.loading} style={{ width: 100 }} />
        </Space>
      </div>
      <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space>
          <Button size="small" onClick={handleSelectAll}>本页全选</Button>
          <Button size="small" onClick={handleDeselectAll}>取消选择</Button>
        </Space>
        <Text type="secondary">共 {total} 道题目</Text>
      </div>
      <div style={{ maxHeight: 480, overflowY: 'auto', border: '1px solid #f0f0f0', borderRadius: 8, padding: 12 }}>
        <Spin spinning={loading}>
          {questions.length === 0 && !loading ? (
            <Empty description="暂无题目" />
          ) : (
            <Space direction="vertical" style={{ width: '100%' }} size={12}>
              {questions.map((q) => (
                <div key={q.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                  <Checkbox
                    checked={selectedIds.has(q.id)}
                    onChange={() => handleToggleSelect(q.id)}
                    style={{ marginTop: 8 }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <QuestionCard question={q} status={q.status} showAnswer={false} showAnalysis={false} showDetailed={false} />
                  </div>
                </div>
              ))}
            </Space>
          )}
        </Spin>
      </div>
      {total > pageSize && (
        <div style={{ marginTop: 12, textAlign: 'center' }}>
          <Button size="small" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>上一页</Button>
          <Text style={{ margin: '0 12px' }}>第 {page} / {Math.ceil(total / pageSize)} 页</Text>
          <Button size="small" disabled={page >= Math.ceil(total / pageSize)} onClick={() => setPage((p) => p + 1)}>下一页</Button>
        </div>
      )}
    </Modal>
  );
}
