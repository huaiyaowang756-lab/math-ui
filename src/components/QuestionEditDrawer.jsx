import { useState, useEffect, useCallback } from 'react';
import {
  Drawer, Form, Select, Input, InputNumber, Button, Space, message, Spin, Divider, Typography, Card,
} from 'antd';
import { PlusOutlined, DeleteOutlined, EyeOutlined } from '@ant-design/icons';
import { getQuestion, updateQuestion } from '../api';
import ContentBlock from './ContentBlock';

const { Text } = Typography;

const BLOCK_TYPES = [
  { value: 'text', label: '文本' },
  { value: 'latex', label: 'LaTeX 公式' },
  { value: 'image', label: '图片' },
  { value: 'svg', label: 'SVG' },
];

const SECTION_KEYS = [
  { key: 'questionBody', label: '题干' },
  { key: 'answer', label: '答案' },
  { key: 'analysis', label: '分析' },
  { key: 'detailedSolution', label: '详解' },
];

function BlockEditor({ block, onChange, onRemove, assetBaseUrl }) {
  const isTextOrLatex = block.type === 'text' || block.type === 'latex';
  const isImage = block.type === 'image' || block.type === 'svg';

  return (
    <div style={{ border: '1px solid #f0f0f0', borderRadius: 8, padding: 12, marginBottom: 8, background: '#fafafa' }}>
      <Space style={{ marginBottom: 8 }} wrap>
        <Select
          size="small"
          value={block.type}
          onChange={(t) => onChange({ ...block, type: t })}
          options={BLOCK_TYPES}
          style={{ width: 100 }}
        />
        <Button type="text" danger size="small" icon={<DeleteOutlined />} onClick={onRemove} />
      </Space>
      {isTextOrLatex && (
        <Input.TextArea
          value={block.content || ''}
          onChange={(e) => onChange({ ...block, content: e.target.value })}
          placeholder={block.type === 'latex' ? 'LaTeX 公式，如 x^2 + y^2' : '文本内容'}
          rows={block.type === 'latex' ? 2 : 3}
          style={{ fontFamily: block.type === 'latex' ? 'monospace' : undefined }}
        />
      )}
      {isImage && (
        <Space direction="vertical" style={{ width: '100%' }} size={8}>
          <Input
            value={block.url || ''}
            onChange={(e) => onChange({ ...block, url: e.target.value })}
            placeholder="图片 URL 或相对路径"
          />
          <Space>
            <InputNumber
              min={1}
              placeholder="宽"
              value={block.width}
              onChange={(w) => onChange({ ...block, width: w })}
              style={{ width: 80 }}
            />
            <InputNumber
              min={1}
              placeholder="高"
              value={block.height}
              onChange={(h) => onChange({ ...block, height: h })}
              style={{ width: 80 }}
            />
          </Space>
          {block.url && (
            <div className="content-blocks" style={{ marginTop: 8 }}>
              <ContentBlock block={block} assetBaseUrl={assetBaseUrl} />
            </div>
          )}
        </Space>
      )}
    </div>
  );
}

/** 实时预览：根据 formData 渲染题目展示效果 */
function LivePreview({ formData, assetBaseUrl, questionIndex = 1 }) {
  const sections = [
    { key: 'questionBody', label: null },
    { key: 'answer', label: '【答案】' },
    { key: 'analysis', label: '【分析】' },
    { key: 'detailedSolution', label: '【详解】' },
  ];
  const typeLabel = {
    single_choice: '单选题',
    multiple_choice: '多选题',
    fill_blank: '填空题',
    solution: '解答题',
  }[formData.questionType] || formData.questionType;

  return (
    <div className="question-card live-preview-card" style={{ background: '#fff', borderRadius: 8, border: '1px solid #f0f0f0', overflow: 'hidden' }}>
      <div style={{ padding: '12px 16px', borderBottom: '1px solid #f0f0f0', background: '#fafafa' }}>
        <Space>
          <Text strong style={{ color: '#4f46e5' }}>第 {questionIndex} 题</Text>
          <Text type="secondary">{typeLabel}</Text>
        </Space>
      </div>
      <div style={{ padding: 16 }}>
        {sections.map(({ key, label }) => {
          const blocks = formData[key] || [];
          if (blocks.length === 0 && key === 'questionBody') {
            return (
              <div key={key} className="question-body" style={{ color: '#9ca3af', fontStyle: 'italic' }}>
                暂无题干
              </div>
            );
          }
          if (blocks.length === 0) return null;
          return (
            <div key={key} style={label ? { marginTop: 12, paddingTop: 12, borderTop: '1px solid #f0f0f0' } : undefined}>
              {label && <strong className="section-label" style={{ color: '#4f46e5', marginRight: 4 }}>{label}</strong>}
              <span className="content-blocks question-body" style={{ fontSize: 15, lineHeight: 1.8, whiteSpace: 'pre-line' }}>
                {blocks.map((block, i) => (
                  <ContentBlock key={i} block={block} assetBaseUrl={assetBaseUrl} />
                ))}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** 从题目对象初始化 formData */
function formDataFromQuestion(question) {
  if (!question) {
    return {
      questionType: 'single_choice',
      questionBody: [],
      answer: [],
      analysis: [],
      detailedSolution: [],
    };
  }
  return {
    questionType: question.questionType || 'single_choice',
    questionBody: [...(question.questionBody || [])],
    answer: [...(question.answer || [])],
    analysis: [...(question.analysis || [])],
    detailedSolution: [...(question.detailedSolution || [])],
  };
}

/**
 * 编辑表单（表单 + 实时预览 + 保存/取消），可放在抽屉或卡片内。
 * 接收完整 question 对象，不负责拉取接口。
 */
export function QuestionEditForm({ question, onSave, onCancel }) {
  const [formData, setFormData] = useState(() => formDataFromQuestion(question));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFormData(formDataFromQuestion(question));
  }, [question?.id]);

  const updateBlock = (sectionKey, index, block) => {
    setFormData((prev) => {
      const arr = [...(prev[sectionKey] || [])];
      arr[index] = block;
      return { ...prev, [sectionKey]: arr };
    });
  };

  const addBlock = (sectionKey) => {
    setFormData((prev) => ({
      ...prev,
      [sectionKey]: [...(prev[sectionKey] || []), { type: 'text', content: '' }],
    }));
  };

  const removeBlock = (sectionKey, index) => {
    setFormData((prev) => {
      const arr = [...(prev[sectionKey] || [])];
      arr.splice(index, 1);
      return { ...prev, [sectionKey]: arr };
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        questionType: formData.questionType,
        questionBody: formData.questionBody,
        answer: formData.answer,
        analysis: formData.analysis,
        detailedSolution: formData.detailedSolution,
      };
      await onSave(payload);
    } finally {
      setSaving(false);
    }
  };

  const assetBaseUrl = question?.assetBaseUrl || '';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <Form layout="vertical">
        <Form.Item label="题型">
          <Select
            value={formData.questionType}
            onChange={(v) => setFormData((p) => ({ ...p, questionType: v }))}
            options={[
              { value: 'single_choice', label: '单选题' },
              { value: 'multiple_choice', label: '多选题' },
              { value: 'fill_blank', label: '填空题' },
              { value: 'solution', label: '解答题' },
            ]}
            style={{ width: '100%' }}
          />
        </Form.Item>

        {SECTION_KEYS.map(({ key, label }) => (
          <Form.Item key={key} label={label}>
            <div style={{ marginBottom: 8 }}>
              {(formData[key] || []).map((block, i) => (
                <BlockEditor
                  key={i}
                  block={block}
                  assetBaseUrl={assetBaseUrl}
                  onChange={(b) => updateBlock(key, i, b)}
                  onRemove={() => removeBlock(key, i)}
                />
              ))}
              <Button
                type="dashed"
                icon={<PlusOutlined />}
                onClick={() => addBlock(key)}
                block
              >
                添加内容块
              </Button>
            </div>
          </Form.Item>
        ))}
      </Form>

      <Divider style={{ margin: '8px 0' }}>
        <Space size={4}>
          <EyeOutlined />
          <Text type="secondary">实时预览</Text>
        </Space>
      </Divider>
      <LivePreview
        formData={formData}
        assetBaseUrl={assetBaseUrl}
        questionIndex={question?.index ?? 1}
      />

      <Space style={{ marginTop: 8 }}>
        <Button onClick={onCancel}>取消</Button>
        <Button type="primary" loading={saving} onClick={handleSave}>
          保存
        </Button>
      </Space>
    </div>
  );
}

/** 原地编辑：编辑模式下按 type 切割、点击节点原地编辑，用于在题目列表中替代该题卡片。 */
export { QuestionCardInlineEdit as QuestionCardEdit } from './QuestionCardInlineEdit';

function QuestionEditDrawer({ questionId, open, onClose, onSuccess }) {
  const [question, setQuestion] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadQuestion = useCallback(async () => {
    if (!questionId || !open) return;
    setLoading(true);
    try {
      const res = await getQuestion(questionId);
      const q = res.question;
      if (q) setQuestion(q);
    } catch {
      message.error('加载题目失败');
      onClose();
    } finally {
      setLoading(false);
    }
  }, [questionId, open, onClose]);

  useEffect(() => {
    if (open && questionId) loadQuestion();
  }, [open, questionId, loadQuestion]);

  const handleSave = async (payload) => {
    try {
      await updateQuestion(questionId, payload);
      message.success('保存成功');
      onSuccess();
      onClose();
    } catch (err) {
      message.error(err.response?.data?.error || '保存失败');
      throw err;
    }
  };

  return (
    <Drawer
      title="编辑题目"
      placement="right"
      width={720}
      open={open}
      onClose={onClose}
    >
      <Spin spinning={loading}>
        {question && !loading && (
          <QuestionEditForm
            question={question}
            onSave={handleSave}
            onCancel={onClose}
          />
        )}
      </Spin>
    </Drawer>
  );
}

export default QuestionEditDrawer;
