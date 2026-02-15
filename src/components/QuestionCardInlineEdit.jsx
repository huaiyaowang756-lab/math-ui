import { useState, useEffect } from 'react';
import {
  Card, Select, Input, InputNumber, Button, Space, Typography,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, CheckOutlined } from '@ant-design/icons';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import ContentBlock from './ContentBlock';

const { Text } = Typography;

const SECTION_KEYS = [
  { key: 'questionBody', label: '【题干】' },
  { key: 'answer', label: '【答案】' },
  { key: 'analysis', label: '【分析】' },
  { key: 'detailedSolution', label: '【详解】' },
];

const BLOCK_TYPE_LABELS = { text: '文本', latex: '公式', image: '图片', svg: 'SVG' };

/** 单个内容块：展示态（扁平可点）或编辑态（原地输入+预览） */
function EditableBlock({ block, isActive, onSelect, onChange, onRemove, onDone, assetBaseUrl }) {
  const isTextOrLatex = block.type === 'text' || block.type === 'latex';
  const isImage = block.type === 'image' || block.type === 'svg';

  // 展示态：扁平块 + 编辑入口
  if (!isActive) {
    const isEmpty = isTextOrLatex ? !(block.content || '').trim() : !(block.url || '').trim();
    return (
      <span
        className="inline-edit-block display"
        onClick={() => onSelect()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && onSelect()}
      >
        <span className="inline-edit-block-content">
          {isEmpty ? (
            <span style={{ color: '#9ca3af', fontStyle: 'italic' }}>（空，点击编辑）</span>
          ) : (
            <ContentBlock block={block} assetBaseUrl={assetBaseUrl} />
          )}
        </span>
        <span className="inline-edit-block-badge" title="点击编辑">
          {BLOCK_TYPE_LABELS[block.type] || block.type}
          <EditOutlined style={{ marginLeft: 4, fontSize: 12 }} />
        </span>
      </span>
    );
  }

  // 编辑态：原地替换为输入 + 底部预览
  return (
    <span className="inline-edit-block editing">
      {isTextOrLatex && (
        <div className="inline-edit-block-editor">
          <Input.TextArea
            value={block.content || ''}
            onChange={(e) => onChange({ ...block, content: e.target.value })}
            placeholder={block.type === 'latex' ? 'LaTeX 公式' : '文本'}
            rows={block.type === 'latex' ? 2 : 3}
            autoFocus
            style={{ fontFamily: block.type === 'latex' ? 'monospace' : undefined }}
          />
          {block.type === 'latex' && (block.content || '').trim() && (
            <div className="inline-edit-block-preview">
              <Text type="secondary" style={{ fontSize: 12 }}>预览：</Text>
              <LatexPreview content={block.content} />
            </div>
          )}
        </div>
      )}
      {isImage && (
        <div className="inline-edit-block-editor">
          <Space direction="vertical" size={8} style={{ width: '100%' }}>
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
                style={{ width: 72 }}
              />
              <InputNumber
                min={1}
                placeholder="高"
                value={block.height}
                onChange={(h) => onChange({ ...block, height: h })}
                style={{ width: 72 }}
              />
            </Space>
            {block.url && (
              <div className="inline-edit-block-preview">
                <Text type="secondary" style={{ fontSize: 12 }}>预览：</Text>
                <ContentBlock block={block} assetBaseUrl={assetBaseUrl} />
              </div>
            )}
          </Space>
        </div>
      )}
      <Space size={4} style={{ marginTop: 6 }}>
        <Button size="small" type="primary" icon={<CheckOutlined />} onClick={onDone}>
          完成
        </Button>
        <Button size="small" danger icon={<DeleteOutlined />} onClick={onRemove}>
          删除
        </Button>
      </Space>
    </span>
  );
}

function LatexPreview({ content }) {
  if (!(content || '').trim()) return null;
  try {
    const html = katex.renderToString(content, {
      throwOnError: false,
      displayMode: false,
      errorColor: '#cc0000',
      strict: false,
    });
    return (
      <span
        className="content-latex-wrap"
        style={{ display: 'inline-block', marginTop: 4 }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  } catch (e) {
    return (
      <span style={{ color: '#b91c1c', fontSize: 12 }}>{content}</span>
    );
  }
}

function draftFromQuestion(question) {
  if (!question) return { questionType: 'single_choice', questionBody: [], answer: [], analysis: [], detailedSolution: [] };
  return {
    questionType: question.questionType || 'single_choice',
    questionBody: [...(question.questionBody || [])],
    answer: [...(question.answer || [])],
    analysis: [...(question.analysis || [])],
    detailedSolution: [...(question.detailedSolution || [])],
  };
}

/**
 * 原地编辑卡片：编辑模式下每个 type 节点为扁平可点块，点击后原地变为对应编辑器并带预览。
 */
export function QuestionCardInlineEdit({ question, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => draftFromQuestion(question));
  const [activeBlock, setActiveBlock] = useState(null); // { sectionKey, index }
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(draftFromQuestion(question));
    setActiveBlock(null);
  }, [question?.id]);

  const updateBlock = (sectionKey, index, block) => {
    setDraft((prev) => {
      const arr = [...(prev[sectionKey] || [])];
      arr[index] = block;
      return { ...prev, [sectionKey]: arr };
    });
  };

  const removeBlock = (sectionKey, index) => {
    setDraft((prev) => {
      const arr = [...(prev[sectionKey] || [])];
      arr.splice(index, 1);
      return { ...prev, [sectionKey]: arr };
    });
    setActiveBlock(null);
  };

  const addBlock = (sectionKey) => {
    const newBlock = { type: 'text', content: '' };
    setDraft((prev) => ({
      ...prev,
      [sectionKey]: [...(prev[sectionKey] || []), newBlock],
    }));
    setActiveBlock({ sectionKey, index: (draft[sectionKey] || []).length });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({
        questionType: draft.questionType,
        questionBody: draft.questionBody,
        answer: draft.answer,
        analysis: draft.analysis,
        detailedSolution: draft.detailedSolution,
      });
    } finally {
      setSaving(false);
    }
  };

  const assetBaseUrl = question?.assetBaseUrl || '';
  const typeLabel = { single_choice: '单选题', multiple_choice: '多选题', fill_blank: '填空题', solution: '解答题' }[draft.questionType] || draft.questionType;

  return (
    <Card
      className="question-card question-card-editing question-card-inline-edit"
      size="small"
      title={
        <Space wrap>
          <Text strong style={{ color: '#4f46e5' }}>第 {question?.index ?? 0} 题</Text>
          <Text type="secondary">编辑模式</Text>
          <Select
            size="small"
            value={draft.questionType}
            onChange={(v) => setDraft((p) => ({ ...p, questionType: v }))}
            options={[
              { value: 'single_choice', label: '单选题' },
              { value: 'multiple_choice', label: '多选题' },
              { value: 'fill_blank', label: '填空题' },
              { value: 'solution', label: '解答题' },
            ]}
            style={{ width: 100 }}
          />
          <Text type="secondary">{typeLabel}</Text>
        </Space>
      }
    >
      {SECTION_KEYS.map(({ key, label }, sectionIndex) => {
        const blocks = draft[key] || [];
        return (
          <div
            key={key}
            className="inline-edit-section"
            style={
              sectionIndex === 0
                ? { marginTop: 0, paddingTop: 0 }
                : { marginTop: 12, paddingTop: 12, borderTop: '1px solid #f0f0f0' }
            }
          >
            <strong className="section-label" style={{ color: '#4f46e5', marginRight: 4 }}>{label}</strong>
            <div className="inline-edit-blocks" style={{ display: 'inline', flexWrap: 'wrap' }}>
              {blocks.map((block, i) => (
                <EditableBlock
                  key={`${key}-${i}`}
                  block={block}
                  isActive={activeBlock?.sectionKey === key && activeBlock?.index === i}
                  onSelect={() => setActiveBlock({ sectionKey: key, index: i })}
                  onChange={(b) => updateBlock(key, i, b)}
                  onRemove={() => removeBlock(key, i)}
                  onDone={() => setActiveBlock(null)}
                  assetBaseUrl={assetBaseUrl}
                />
              ))}
              <Button
                type="dashed"
                size="small"
                icon={<PlusOutlined />}
                onClick={() => addBlock(key)}
                style={{ marginLeft: 4, verticalAlign: 'middle' }}
              >
                添加
              </Button>
            </div>
          </div>
        );
      })}

      <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid #f0f0f0' }}>
        <Space>
          <Button onClick={onCancel}>取消</Button>
          <Button type="primary" loading={saving} onClick={handleSave}>
            保存
          </Button>
        </Space>
      </div>
    </Card>
  );
}

export default QuestionCardInlineEdit;
