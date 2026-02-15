import { useState, useEffect, useCallback } from 'react';
import {
  Typography, Select, Space, Button, Pagination, Empty, Spin, Switch,
  message, Card, Modal, Tag,
} from 'antd';
import { DeleteOutlined, ReloadOutlined, CheckCircleOutlined } from '@ant-design/icons';
import QuestionCard from '../components/QuestionCard';
import { QuestionCardEdit } from '../components/QuestionEditDrawer';
import { listQuestions, deleteQuestion, deleteBatch, updateQuestion } from '../api';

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

function QuestionListPage() {
  const [questions, setQuestions] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [questionType, setQuestionType] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [showAnswer, setShowAnswer] = useState(true);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [showDetailed, setShowDetailed] = useState(false);
  const [editQuestionId, setEditQuestionId] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, page_size: pageSize, question_type: questionType };
      if (status) params.status = status;
      const res = await listQuestions(params);
      setQuestions(res.questions || []);
      setTotal(res.total || 0);
    } catch (err) {
      message.error('加载题目失败');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, questionType, status]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDelete = async (id) => {
    try {
      await deleteQuestion(id);
      message.success('删除成功');
      fetchData();
    } catch {
      message.error('删除失败');
    }
  };

  const handleDeleteAll = () => {
    Modal.confirm({
      title: '确认清空',
      content: `确定要删除当前筛选条件下的所有题目吗？共 ${total} 道。`,
      okText: '全部删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        try {
          const ids = questions.map((q) => q.id);
          if (ids.length > 0) {
            await deleteBatch(ids);
            message.success('删除成功');
            fetchData();
          }
        } catch {
          message.error('删除失败');
        }
      },
    });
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

  const handleEditSaved = (q) => {
    setEditQuestionId(q.id);
  };

  const handleEditClose = () => {
    setEditQuestionId(null);
  };

  const handleEditSave = async (q, payload) => {
    await updateQuestion(q.id, payload);
    message.success('保存成功');
    setEditQuestionId(null);
    fetchData();
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0 }}>题目管理</Title>
        <Space>
          <Tag color="blue">共 {total} 道题</Tag>
          <Button icon={<ReloadOutlined />} onClick={fetchData}>
            刷新
          </Button>
          {total > 0 && (
            <Button danger icon={<DeleteOutlined />} onClick={handleDeleteAll}>
              清空
            </Button>
          )}
        </Space>
      </div>

      {/* 筛选 & 控制 */}
      <Card size="small" style={{ marginBottom: 16 }}>
        <Space size="large" wrap>
          <Space>
            <Text>题型：</Text>
            <Select
              value={questionType}
              onChange={(v) => { setQuestionType(v); setPage(1); }}
              options={QUESTION_TYPES}
              style={{ width: 120 }}
            />
          </Space>
          <Space>
            <Text>状态：</Text>
            <Select
              value={status}
              onChange={(v) => { setStatus(v); setPage(1); }}
              options={STATUS_OPTIONS}
              style={{ width: 120 }}
            />
          </Space>
          <Switch checked={showAnswer} onChange={setShowAnswer} checkedChildren="答案" unCheckedChildren="答案" />
          <Switch checked={showAnalysis} onChange={setShowAnalysis} checkedChildren="分析" unCheckedChildren="分析" />
          <Switch checked={showDetailed} onChange={setShowDetailed} checkedChildren="详解" unCheckedChildren="详解" />
        </Space>
      </Card>

      {/* 题目列表 */}
      <Spin spinning={loading}>
        {questions.length === 0 && !loading ? (
          <Empty description="暂无题目，请先上传试卷文档" />
        ) : (
          <div className="question-list">
            {questions.map((q) =>
              editQuestionId === q.id ? (
                <QuestionCardEdit
                  key={q.id}
                  question={q}
                  onSave={(payload) => handleEditSave(q, payload)}
                  onCancel={handleEditClose}
                />
              ) : (
                <QuestionCard
                  key={q.id}
                  question={q}
                  assetBaseUrl={q.assetBaseUrl ? q.assetBaseUrl : ''}
                  showAnswer={showAnswer}
                  showAnalysis={showAnalysis}
                  showDetailed={showDetailed}
                  status={q.status}
                  deletable
                  onDelete={() => handleDelete(q.id)}
                  editable
                  onEdit={() => handleEditSaved(q)}
                  onSetOnline={q.status === 'pending_verification' ? () => handleSetOnline(q) : null}
                />
              )
            )}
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
    </div>
  );
}

export default QuestionListPage;
