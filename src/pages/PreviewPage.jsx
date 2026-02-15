import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Button, Space, Typography, message, Empty, Switch, Row, Col,
  Statistic, Card, Divider, Alert, Spin,
} from 'antd';
import {
  SaveOutlined, ArrowLeftOutlined, CheckCircleOutlined,
  FileTextOutlined, FunctionOutlined,
} from '@ant-design/icons';
import QuestionCard from '../components/QuestionCard';
import { saveQuestions, getUploadTask } from '../api';

const { Title, Text } = Typography;

const TYPE_LABELS = {
  single_choice: '单选',
  multiple_choice: '多选',
  fill_blank: '填空',
  solution: '解答',
};

function PreviewPage() {
  const navigate = useNavigate();
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savingIndex, setSavingIndex] = useState(null); // 正在保存的单题索引
  const [savedIdByIndex, setSavedIdByIndex] = useState({}); // 已保存：index -> 题目 id
  const [showAnswer, setShowAnswer] = useState(true);
  const [showAnalysis, setShowAnalysis] = useState(true);
  const [showDetailed, setShowDetailed] = useState(false);

  const [searchParams] = useSearchParams();
  const taskId = searchParams.get('task_id');

  useEffect(() => {
    const loadResult = async () => {
      if (taskId) {
        try {
          const res = await getUploadTask(taskId);
          const task = res.task;
          if (task?.status === 'completed' && task?.result) {
            setResult(task.result);
            sessionStorage.setItem('parseResult', JSON.stringify(task.result));
          } else {
            message.error('任务未完成或不存在');
            navigate('/');
          }
        } catch {
          message.error('加载任务失败');
          navigate('/');
        }
        return;
      }
      const raw = sessionStorage.getItem('parseResult');
      if (raw) {
        try {
          setResult(JSON.parse(raw));
        } catch {
          navigate('/');
        }
      } else {
        navigate('/');
      }
    };
    loadResult();
  }, [navigate, taskId]);

  if (!result) {
    return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;
  }

  const { session_id, source_filename, questions, asset_base_url, stats } = result;

  // 统计各题型数量
  const typeCounts = {};
  questions.forEach((q) => {
    const t = q.questionType || 'unknown';
    typeCounts[t] = (typeCounts[t] || 0) + 1;
  });

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      const res = await saveQuestions({
        session_id,
        source_filename,
        asset_base_url,
        questions,
      });
      if (res.success) {
        const byIndex = {};
        (res.ids || []).forEach((id, i) => { byIndex[i] = id; });
        setSavedIdByIndex(byIndex);
        message.success(`成功保存 ${res.count} 道题目到数据库（待校验状态）`);
        sessionStorage.removeItem('parseResult');
        navigate('/questions');
      } else {
        message.error('保存失败');
      }
    } catch (err) {
      message.error(err.response?.data?.error || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOne = async (index) => {
    const q = questions[index];
    if (!q) return;
    setSavingIndex(index);
    try {
      const res = await saveQuestions({
        session_id,
        source_filename,
        asset_base_url,
        questions: [q],
      });
      if (res.success && res.ids && res.ids[0]) {
        setSavedIdByIndex((prev) => ({ ...prev, [index]: res.ids[0] }));
        message.success('本题已保存（待校验状态）');
      } else {
        message.error('保存失败');
      }
    } catch (err) {
      message.error(err.response?.data?.error || '保存失败');
    } finally {
      setSavingIndex(null);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Space>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/')}>
            重新上传
          </Button>
          <Title level={4} style={{ margin: 0 }}>
            解析结果预览
          </Title>
        </Space>
        <Button
          type="primary"
          icon={<SaveOutlined />}
          size="large"
          loading={saving}
          onClick={handleSaveAll}
        >
          一键保存全部（{questions.length} 道）
        </Button>
      </div>

      {/* 统计信息 */}
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={16}>
          <Col span={6}>
            <Statistic
              title="来源文件"
              value={source_filename}
              prefix={<FileTextOutlined />}
              valueStyle={{ fontSize: 14 }}
            />
          </Col>
          <Col span={4}>
            <Statistic title="总题数" value={questions.length} />
          </Col>
          {Object.entries(typeCounts).map(([type, count]) => (
            <Col span={3} key={type}>
              <Statistic
                title={TYPE_LABELS[type] || type}
                value={count}
                valueStyle={{ fontSize: 16 }}
              />
            </Col>
          ))}
          {stats?.latex_conversion && (
            <Col span={4}>
              <Statistic
                title="LaTeX 转换"
                value={stats.latex_conversion.converted}
                suffix={`/ ${stats.latex_conversion.total_images}`}
                prefix={<FunctionOutlined />}
              />
            </Col>
          )}
        </Row>
      </Card>

      {/* 显示控制 */}
      <Card size="small" style={{ marginBottom: 16 }}>
        <Space size="large">
          <Switch
            checked={showAnswer}
            onChange={setShowAnswer}
            checkedChildren="答案"
            unCheckedChildren="答案"
          />
          <Switch
            checked={showAnalysis}
            onChange={setShowAnalysis}
            checkedChildren="分析"
            unCheckedChildren="分析"
          />
          <Switch
            checked={showDetailed}
            onChange={setShowDetailed}
            checkedChildren="详解"
            unCheckedChildren="详解"
          />
        </Space>
      </Card>

      {/* 题目列表 */}
      {questions.length === 0 ? (
        <Empty description="未识别到题目" />
      ) : (
        <div className="question-list">
          {questions.map((q, i) => (
            <QuestionCard
              key={`${q.index}-${i}`}
              question={q}
              assetBaseUrl={asset_base_url}
              showAnswer={showAnswer}
              showAnalysis={showAnalysis}
              showDetailed={showDetailed}
              previewSave
              saved={!!savedIdByIndex[i]}
              saving={savingIndex === i}
              onSave={() => handleSaveOne(i)}
            />
          ))}
        </div>
      )}

      {/* 底部保存按钮 */}
      {questions.length > 0 && (
        <div style={{ textAlign: 'center', padding: '24px 0' }}>
          <Button
            type="primary"
            icon={<CheckCircleOutlined />}
            size="large"
            loading={saving}
            onClick={handleSaveAll}
          >
            确认无误，一键保存全部 {questions.length} 道题目（待校验）
          </Button>
        </div>
      )}
    </div>
  );
}

export default PreviewPage;
