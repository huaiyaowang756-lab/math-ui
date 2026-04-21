import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Button, Space, Typography, message, Empty, Switch, Row, Col,
  Statistic, Card, Divider, Alert, Spin, Select, Tag, Form, Collapse,
} from 'antd';
import {
  SaveOutlined, ArrowLeftOutlined, CheckCircleOutlined,
  FileTextOutlined, FunctionOutlined, SettingOutlined,
} from '@ant-design/icons';
import QuestionCard from '../components/QuestionCard';
import { saveQuestions, getUploadTask, fixFormulaLatex } from '../api';
import { useAllTagOptions } from '../hooks/useTags';
import KnowledgePointSelect from '../components/KnowledgePointSelect';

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
  const [task, setTask] = useState(null); // 任务信息，含 documentId，保存题目时记录来源试卷
  const [saving, setSaving] = useState(false);
  const [savingIndex, setSavingIndex] = useState(null); // 正在保存的单题索引
  const [savedIdByIndex, setSavedIdByIndex] = useState({}); // 已保存：index -> 题目 id
  const [showAnswer, setShowAnswer] = useState(true);
  const [showAnalysis, setShowAnalysis] = useState(true);
  const [showDetailed, setShowDetailed] = useState(false);
  const [presets, setPresets] = useState({ difficulty: '', categories: [], regions: [], scenario: '', knowledgePoints: [] });
  const tagOptions = useAllTagOptions();

  const [searchParams] = useSearchParams();
  const taskId = searchParams.get('task_id');

  useEffect(() => {
    const loadResult = async () => {
      if (taskId) {
        try {
          const res = await getUploadTask(taskId);
          const t = res.task;
          if (t?.status === 'completed' && t?.result) {
            setResult(t.result);
            setTask(t);
            if (t.presets) {
              setPresets({
                difficulty: t.presets.difficulty || '',
                categories: t.presets.categories || [],
                regions: t.presets.regions || [],
                scenario: t.presets.scenario || '',
                knowledgePoints: t.presets.knowledgePoints || [],
              });
            }
            sessionStorage.setItem('parseResult', JSON.stringify(t.result));
          } else {
            message.error('任务未完成或不存在');
            navigate('/upload');
          }
        } catch {
          message.error('加载任务失败');
          navigate('/upload');
        }
        return;
      }
      const raw = sessionStorage.getItem('parseResult');
      if (raw) {
        try {
          setResult(JSON.parse(raw));
          setTask(null);
        } catch {
          navigate('/upload');
        }
      } else {
        navigate('/upload');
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
      const payload = {
        session_id,
        source_filename,
        asset_base_url,
        questions,
        presets: {
          difficulty: presets.difficulty || '',
          categories: presets.categories || [],
          regions: presets.regions || [],
          scenario: presets.scenario || '',
          knowledge_points: presets.knowledgePoints || [],
        },
      };
      if (task?.documentId) {
        payload.source_document_id = task.documentId;
        payload.source_document_filename = source_filename;
      }
      const res = await saveQuestions(payload);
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
      const payload = {
        session_id,
        source_filename,
        asset_base_url,
        questions: [q],
        presets: {
          difficulty: presets.difficulty || '',
          categories: presets.categories || [],
          regions: presets.regions || [],
          scenario: presets.scenario || '',
          knowledge_points: presets.knowledgePoints || [],
        },
      };
      if (task?.documentId) {
        payload.source_document_id = task.documentId;
        payload.source_document_filename = source_filename;
      }
      const res = await saveQuestions(payload);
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
      setResult((prev) => {
        if (!prev?.questions?.[questionIndex]) return prev;
        const questionsNext = [...prev.questions];
        const q = { ...questionsNext[questionIndex] };
        const arr = [...(q[sectionKey] || [])];
        if (!arr[blockIndex] || arr[blockIndex].type !== 'latex') return prev;
        arr[blockIndex] = { ...arr[blockIndex], content: fixed };
        q[sectionKey] = arr;
        questionsNext[questionIndex] = q;
        return { ...prev, questions: questionsNext };
      });
      message.success('AI 修复完成');
    } catch (err) {
      message.error(err.response?.data?.error || 'AI 修复失败');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Space>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/upload')}>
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

      {/* 预设字段（可修正） */}
      <Collapse
        size="small"
        style={{ marginBottom: 16 }}
        items={[{
          key: 'presets',
          label: (
            <Space>
              <SettingOutlined />
              <span>题目属性预设（保存时自动应用到每道题）</span>
              {presets.difficulty && <Tag color="red">{presets.difficulty}</Tag>}
              {(presets.categories || []).map((c) => <Tag key={c} color="blue">{c}</Tag>)}
              {(presets.regions || []).map((r) => <Tag key={r} color="green">{r}</Tag>)}
              {presets.scenario && <Tag color="orange">{presets.scenario}</Tag>}
            </Space>
          ),
          children: (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 24px' }}>
              <div>
                <div style={{ marginBottom: 4, fontWeight: 500, fontSize: 13 }}>难度</div>
                <Select
                  allowClear
                  placeholder="选择难度"
                  value={presets.difficulty || undefined}
                  onChange={(v) => setPresets((p) => ({ ...p, difficulty: v || '' }))}
                  options={tagOptions.difficulty.options}
                  style={{ width: '100%' }}
                  showSearch
                />
              </div>
              <div>
                <div style={{ marginBottom: 4, fontWeight: 500, fontSize: 13 }}>场景</div>
                <Select
                  allowClear
                  placeholder="选择场景"
                  value={presets.scenario || undefined}
                  onChange={(v) => setPresets((p) => ({ ...p, scenario: v || '' }))}
                  options={tagOptions.scenario.options}
                  style={{ width: '100%' }}
                  showSearch
                />
              </div>
              <div>
                <div style={{ marginBottom: 4, fontWeight: 500, fontSize: 13 }}>分类</div>
                <Select
                  mode="multiple"
                  allowClear
                  placeholder="选择分类（可多选）"
                  value={presets.categories || []}
                  onChange={(v) => setPresets((p) => ({ ...p, categories: v || [] }))}
                  options={tagOptions.category.options}
                  style={{ width: '100%' }}
                  showSearch
                />
              </div>
              <div>
                <div style={{ marginBottom: 4, fontWeight: 500, fontSize: 13 }}>地区</div>
                <Select
                  mode="multiple"
                  allowClear
                  placeholder="选择地区（可多选）"
                  value={presets.regions || []}
                  onChange={(v) => setPresets((p) => ({ ...p, regions: v || [] }))}
                  options={tagOptions.region.options}
                  style={{ width: '100%' }}
                  showSearch
                />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <div style={{ marginBottom: 4, fontWeight: 500, fontSize: 13 }}>知识点</div>
                <KnowledgePointSelect
                  value={presets.knowledgePoints || []}
                  onChange={(v) => setPresets((p) => ({ ...p, knowledgePoints: v || [] }))}
                  placeholder="搜索并选择知识点（可多选）"
                  style={{ width: '100%' }}
                />
              </div>
            </div>
          ),
        }]}
      />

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
              onFixLatex={(sectionKey, blockIndex, latex) => handleFixLatex(i, sectionKey, blockIndex, latex)}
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
