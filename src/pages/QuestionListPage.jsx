import { useState, useEffect, useCallback } from 'react';
import {
  Typography, Select, Space, Button, Pagination, Empty, Spin, Switch,
  message, Card, Modal, Tag, Radio, Drawer, Checkbox,
} from 'antd';
import {
  DeleteOutlined, ReloadOutlined, CheckCircleOutlined,
  DownloadOutlined, ShoppingCartOutlined, HolderOutlined,
} from '@ant-design/icons';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import QuestionCard from '../components/QuestionCard';
import { QuestionCardEdit } from '../components/QuestionEditDrawer';
import { listQuestions, deleteQuestion, updateQuestion, exportQuestions, getQuestionTypeNodesFlat } from '../api';
import { useAllTagOptions } from '../hooks/useTags';

const { Title, Text } = Typography;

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

const EXPORT_MODES = [
  { value: 'teacher', label: '教师模式', desc: '每道题后附答案、分析、详解' },
  { value: 'student', label: '学生模式', desc: '仅包含题干，不含答案' },
  { value: 'normal', label: '普通模式', desc: '所有题目在前，参考答案统一附在最后' },
];

const QUESTION_TYPE_MAP = {
  single_choice: { label: '单选题', color: 'blue' },
  multiple_choice: { label: '多选题', color: 'purple' },
  fill_blank: { label: '填空题', color: 'green' },
  solution: { label: '解答题', color: 'orange' },
};

function SortableBasketItem({ item, index, isSelected, onToggleSelect, onRemove }) {
  const q = item.question;
  const typeInfo = QUESTION_TYPE_MAP[q.questionType] || { label: q.questionType, color: 'default' };
  const preview = (q.questionBody || [])
    .filter((b) => b.type === 'text')
    .map((b) => b.content)
    .join('')
    .slice(0, 60);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={{
        ...style,
        display: 'flex',
        alignItems: 'flex-start',
        gap: 8,
        padding: '12px 0',
        borderBottom: '1px solid #f0f0f0',
      }}
    >
      <span
        {...attributes}
        {...listeners}
        style={{ cursor: 'grab', padding: '4px 4px 0 0', color: '#999' }}
        title="拖拽排序"
      >
        <HolderOutlined />
      </span>
      <Checkbox
        checked={isSelected}
        onChange={() => onToggleSelect(item.id)}
        style={{ marginTop: 4 }}
      />
      <div style={{ flex: 1, minWidth: 0 }}>
        <Space size={4} style={{ marginBottom: 4 }}>
          <Tag color={typeInfo.color}>{typeInfo.label}</Tag>
          <Text type="secondary">第 {index + 1} 题</Text>
        </Space>
        <div style={{ fontSize: 13, color: '#333' }}>
          {preview}{preview.length >= 60 ? '…' : ''}
        </div>
      </div>
      <Button
        type="text"
        size="small"
        danger
        icon={<DeleteOutlined />}
        onClick={() => onRemove(item.id)}
      />
    </div>
  );
}

function QuestionListPage() {
  const [questions, setQuestions] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [questionType, setQuestionType] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [difficulty, setDifficulty] = useState('');
  const [category, setCategory] = useState('');
  const [region, setRegion] = useState('');
  const [scenario, setScenario] = useState('');
  const [questionTypeTag, setQuestionTypeTag] = useState('');
  const [questionTypeNodes, setQuestionTypeNodes] = useState([]);
  const tagOptions = useAllTagOptions();

  useEffect(() => {
    getQuestionTypeNodesFlat().then((r) => setQuestionTypeNodes(r.nodes || []));
  }, []);
  const [showAnswer, setShowAnswer] = useState(true);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [showDetailed, setShowDetailed] = useState(false);
  const [showMeta, setShowMeta] = useState(false);
  const [editQuestionId, setEditQuestionId] = useState(null);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState(new Set());

  // ── 试题篮 ──
  const [basket, setBasket] = useState([]); // [{id, question}, ...]
  const [basketDrawerOpen, setBasketDrawerOpen] = useState(false);
  const [basketSelectedIds, setBasketSelectedIds] = useState(new Set());
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportMode, setExportMode] = useState('teacher');
  const [exporting, setExporting] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, page_size: pageSize, question_type: questionType };
      if (status) params.status = status;
      if (difficulty) params.difficulty = difficulty;
      if (category) params.category = category;
      if (region) params.region = region;
      if (scenario) params.scenario = scenario;
      if (questionTypeTag) params.question_type_tag = questionTypeTag;
      const res = await listQuestions(params);
      setQuestions(res.questions || []);
      setTotal(res.total || 0);
    } catch (err) {
      message.error('加载题目失败');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, questionType, status, difficulty, category, region, scenario, questionTypeTag]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDelete = async (id) => {
    try {
      await deleteQuestion(id);
      message.success('删除成功');
      setBasket((prev) => prev.filter((x) => x.id !== id));
      fetchData();
    } catch {
      message.error('删除失败');
    }
  };

  const handleSetOnline = async (q) => {
    try {
      await updateQuestion(q.id, { status: 'online' });
      message.success('已改为上线状态');
      fetchData();
    } catch {
      message.error('操作失败');
    }
  };

  const handleEditSaved = (q) => { setEditQuestionId(q.id); };
  const handleEditClose = () => { setEditQuestionId(null); };
  const handleEditSave = async (q, payload) => {
    await updateQuestion(q.id, payload);
    message.success('保存成功');
    setEditQuestionId(null);
    fetchData();
  };

  // ── 试题篮 ──
  const handleAddToBasket = (q) => {
    setBasket((prev) => {
      if (prev.some((x) => x.id === q.id)) {
        return prev.filter((x) => x.id !== q.id);
      }
      return [...prev, { id: q.id, question: q }];
    });
  };

  const basketIds = new Set(basket.map((x) => x.id));

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = basket.findIndex((x) => x.id === active.id);
    const newIndex = basket.findIndex((x) => x.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    setBasket(arrayMove(basket, oldIndex, newIndex));
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const removeFromBasket = (id) => {
    setBasket((prev) => prev.filter((x) => x.id !== id));
  };

  const toggleBasketSelect = (id) => {
    setBasketSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const basketSelectAll = () => {
    setBasketSelectedIds(new Set(basket.map((x) => x.id)));
  };

  const basketDeselectAll = () => {
    setBasketSelectedIds(new Set());
  };

  const doExportFromModal = async () => {
    const ids =
      basketSelectedIds.size > 0
        ? basket.filter((x) => basketSelectedIds.has(x.id)).map((x) => x.id)
        : basket.map((x) => x.id);
    if (ids.length === 0) {
      message.warning('试题篮为空');
      return;
    }
    setExporting(true);
    try {
      const blob = await exportQuestions(ids, exportMode);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const modeLabels = { teacher: '教师版', student: '学生版', normal: '普通版' };
      a.href = url;
      a.download = `试卷_${modeLabels[exportMode] || exportMode}.docx`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 100);
      message.success('下载成功');
      setExportModalOpen(false);
    } catch (err) {
      message.error('导出失败，请重试');
    } finally {
      setExporting(false);
    }
  };

  const toggleQuestionSelect = (id) => {
    setSelectedQuestionIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllCurrentPage = () => {
    setSelectedQuestionIds(new Set(questions.map((q) => q.id)));
  };

  const clearQuestionSelection = () => {
    setSelectedQuestionIds(new Set());
  };

  const handleBatchSetOnline = async () => {
    const targets = questions.filter((q) => selectedQuestionIds.has(q.id) && q.status === 'pending_verification');
    if (targets.length === 0) {
      message.warning('请选择待校验题目');
      return;
    }
    let success = 0;
    for (let i = 0; i < targets.length; i += 1) {
      try {
        // eslint-disable-next-line no-await-in-loop
        await updateQuestion(targets[i].id, { status: 'online' });
        success += 1;
      } catch {
        // ignore single failure and continue
      }
    }
    if (success > 0) message.success(`批量上线成功 ${success} 道题`);
    if (success < targets.length) message.warning(`有 ${targets.length - success} 道题上线失败`);
    clearQuestionSelection();
    fetchData();
  };

  return (
    <div>
      {/* 顶部栏 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0 }}>题目管理</Title>
        <Space>
          <Tag color="blue">共 {total} 道题</Tag>
          <Button icon={<ReloadOutlined />} onClick={fetchData}>刷新</Button>
          <Button onClick={selectAllCurrentPage} disabled={questions.length === 0}>全选本页</Button>
          <Button onClick={clearQuestionSelection} disabled={selectedQuestionIds.size === 0}>取消选择</Button>
          <Button type="primary" icon={<CheckCircleOutlined />} onClick={handleBatchSetOnline} disabled={selectedQuestionIds.size === 0}>
            批量上线
          </Button>
        </Space>
      </div>

      {/* 筛选 */}
      <Card size="small" style={{ marginBottom: 16 }}>
        <Space size="large" wrap>
          <Space>
            <Text>题型：</Text>
            <Select value={questionType} onChange={(v) => { setQuestionType(v); setPage(1); }} options={QUESTION_TYPES} style={{ width: 120 }} />
          </Space>
          <Space>
            <Text>状态：</Text>
            <Select value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={STATUS_OPTIONS} style={{ width: 120 }} />
          </Space>
          <Space>
            <Text>题型节点：</Text>
            <Select
              value={questionTypeTag}
              onChange={(v) => { setQuestionTypeTag(v); setPage(1); }}
              options={[
                { value: '', label: '全部' },
                ...questionTypeNodes.map((n) => ({ value: n.id, label: n.path || n.name })),
              ]}
              style={{ width: 160 }}
              allowClear
            />
          </Space>
          <Space>
            <Text>难度：</Text>
            <Select
              value={difficulty}
              onChange={(v) => { setDifficulty(v); setPage(1); }}
              options={[{ value: '', label: '全部难度' }, ...tagOptions.difficulty.options]}
              style={{ width: 120 }}
              allowClear
            />
          </Space>
          <Space>
            <Text>分类：</Text>
            <Select
              value={category}
              onChange={(v) => { setCategory(v); setPage(1); }}
              options={[{ value: '', label: '全部分类' }, ...tagOptions.category.options]}
              style={{ width: 120 }}
              allowClear
            />
          </Space>
          <Space>
            <Text>地区：</Text>
            <Select
              value={region}
              onChange={(v) => { setRegion(v); setPage(1); }}
              options={[{ value: '', label: '全部地区' }, ...tagOptions.region.options]}
              style={{ width: 120 }}
              allowClear
            />
          </Space>
          <Space>
            <Text>场景：</Text>
            <Select
              value={scenario}
              onChange={(v) => { setScenario(v); setPage(1); }}
              options={[{ value: '', label: '全部场景' }, ...tagOptions.scenario.options]}
              style={{ width: 120 }}
              allowClear
            />
          </Space>
        </Space>
        <div style={{ marginTop: 8 }}>
          <Space size="large">
            <Switch checked={showAnswer} onChange={setShowAnswer} checkedChildren="答案" unCheckedChildren="答案" />
            <Switch checked={showAnalysis} onChange={setShowAnalysis} checkedChildren="分析" unCheckedChildren="分析" />
            <Switch checked={showDetailed} onChange={setShowDetailed} checkedChildren="详解" unCheckedChildren="详解" />
            <Switch checked={showMeta} onChange={setShowMeta} checkedChildren="描述/特征" unCheckedChildren="描述/特征" />
          </Space>
        </div>
      </Card>

      {/* 题目列表 */}
      <Spin spinning={loading}>
        {questions.length === 0 && !loading ? (
          <Empty description="暂无题目，请先上传试卷文档" />
        ) : (
          <div className="question-list">
            {questions.map((q) => (
              <div key={q.id} style={{ marginBottom: 8 }}>
                {editQuestionId === q.id ? (
                  <QuestionCardEdit
                    question={q}
                    onSave={(payload) => handleEditSave(q, payload)}
                    onCancel={handleEditClose}
                  />
                ) : (
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                    <Checkbox
                      checked={selectedQuestionIds.has(q.id)}
                      onChange={() => toggleQuestionSelect(q.id)}
                      style={{ marginTop: 12 }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <QuestionCard
                        question={q}
                        assetBaseUrl={q.assetBaseUrl || ''}
                        showAnswer={showAnswer}
                        showAnalysis={showAnalysis}
                        showDetailed={showDetailed}
                        showMeta={showMeta}
                        status={q.status}
                        deletable
                        onDelete={() => handleDelete(q.id)}
                        editable
                        onEdit={() => handleEditSaved(q)}
                        onSetOnline={q.status === 'pending_verification' ? () => handleSetOnline(q) : null}
                        onAddToBasket={handleAddToBasket}
                        inBasket={basketIds.has(q.id)}
                      />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Spin>

      {/* 分页 */}
      {total > pageSize && (
        <div style={{ textAlign: 'center', padding: '24px 0' }}>
          <Pagination
            current={page}
            pageSize={pageSize}
            total={total}
            onChange={(p, ps) => { setPage(p); setPageSize(ps); }}
            showSizeChanger
            showQuickJumper
            showTotal={(t) => `共 ${t} 道题`}
          />
        </div>
      )}

      {/* ── 浮动试题篮按钮 ── */}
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
          onClick={() => setBasketDrawerOpen(true)}
          style={{
            height: 56,
            paddingLeft: 20,
            paddingRight: 20,
            boxShadow: '0 2px 12px rgba(0,0,0,0.15)',
          }}
        >
          试题篮
          {basket.length > 0 && (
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
              {basket.length}
            </span>
          )}
        </Button>
      </div>

      {/* ── 试题篮侧拉窗 ── */}
      <Drawer
        title="试题篮"
        placement="right"
        width={480}
        open={basketDrawerOpen}
        onClose={() => setBasketDrawerOpen(false)}
        extra={
          <Space>
            <Button size="small" onClick={basketSelectAll}>全选</Button>
            <Button size="small" onClick={basketDeselectAll}>取消选择</Button>
            <Button
              type="primary"
              size="small"
              icon={<DownloadOutlined />}
              onClick={() => setExportModalOpen(true)}
              disabled={basket.length === 0}
            >
              下载
            </Button>
          </Space>
        }
      >
        {basket.length === 0 ? (
          <Empty description="暂无试题，点击题目卡片上的「加入试题篮」添加" />
        ) : (
          <div>
            <Text type="secondary" style={{ marginBottom: 8, display: 'block' }}>
              共 {basket.length} 道题，已选 {basketSelectedIds.size} 道（支持拖拽排序）
            </Text>
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={basket.map((x) => x.id)} strategy={verticalListSortingStrategy}>
                {basket.map((item, index) => (
                  <SortableBasketItem
                    key={item.id}
                    item={item}
                    index={index}
                    isSelected={basketSelectedIds.has(item.id)}
                    onToggleSelect={toggleBasketSelect}
                    onRemove={removeFromBasket}
                  />
                ))}
              </SortableContext>
            </DndContext>
          </div>
        )}
      </Drawer>

      {/* ── 下载模式弹窗 ── */}
      <Modal
        title="下载试卷"
        open={exportModalOpen}
        onCancel={() => setExportModalOpen(false)}
        footer={[
          <Button key="cancel" onClick={() => setExportModalOpen(false)}>取消</Button>,
          <Button key="download" type="primary" icon={<DownloadOutlined />} loading={exporting} onClick={doExportFromModal}>
            下载
          </Button>,
        ]}
        width={480}
      >
        <div style={{ marginBottom: 16 }}>
          <Text type="secondary">
            {basketSelectedIds.size > 0
              ? `已选 ${basketSelectedIds.size} 道题`
              : `将下载试题篮全部 ${basket.length} 道题`}
            ，请选择下载模式：
          </Text>
        </div>
        <Radio.Group value={exportMode} onChange={(e) => setExportMode(e.target.value)} style={{ width: '100%' }}>
          <Space direction="vertical" style={{ width: '100%' }} size={12}>
            {EXPORT_MODES.map((m) => (
              <Radio key={m.value} value={m.value} style={{ width: '100%' }}>
                <div>
                  <Text strong>{m.label}</Text>
                  <br />
                  <Text type="secondary" style={{ fontSize: 12 }}>{m.desc}</Text>
                </div>
              </Radio>
            ))}
          </Space>
        </Radio.Group>
      </Modal>
    </div>
  );
}

export default QuestionListPage;
