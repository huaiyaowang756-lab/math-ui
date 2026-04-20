import { useState, useEffect, useRef } from 'react';
import {
  Card, Select, Input, InputNumber, Button, Space, Typography, message, Image, Divider, Form,
} from 'antd';
import { PlusOutlined, DeleteOutlined, CheckOutlined, PictureOutlined, SwapOutlined, ThunderboltOutlined } from '@ant-design/icons';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import ContentBlock from './ContentBlock';
import { recognizeFormulaImage, recognizeFormulaUrl, fixFormulaLatex } from '../api';
import { useAllTagOptions } from '../hooks/useTags';
import KnowledgePointSelect from './KnowledgePointSelect';

const { Text } = Typography;

const SECTION_KEYS = [
  { key: 'questionBody', label: '【题干】' },
  { key: 'answer', label: '【答案】' },
  { key: 'analysis', label: '【分析】' },
  { key: 'detailedSolution', label: '【详解】' },
];

/** 单个内容块：展示态（扁平可点）或编辑态（原地输入+预览） */
function EditableBlock({ block, isActive, onSelect, onChange, onRemove, onDone, onCancel, assetBaseUrl }) {
  const isTextOrLatex = block.type === 'text' || block.type === 'latex';
  const isImage = block.type === 'image' || block.type === 'svg';
  const formulaUploadRef = useRef(null);
  const formulaPreviewUrlRef = useRef(null);
  const [uploadingFormula, setUploadingFormula] = useState(false);
  const [formulaPreviewUrl, setFormulaPreviewUrl] = useState(null);
  const [convertingToLatex, setConvertingToLatex] = useState(false);
  const [fixingLatex, setFixingLatex] = useState(false);
  const [convertedFromImage, setConvertedFromImage] = useState(null); // 转换前的原始图片块，用于对比

  useEffect(() => () => {
    if (formulaPreviewUrlRef.current) {
      URL.revokeObjectURL(formulaPreviewUrlRef.current);
      formulaPreviewUrlRef.current = null;
    }
  }, []);

  // 退出编辑态时清除转换对比图
  useEffect(() => {
    if (!isActive) {
      setConvertedFromImage(null);
    }
  }, [isActive]);

  const recognizeAndSetFormula = async (file) => {
    if (!file) return;
    if (formulaPreviewUrlRef.current) {
      URL.revokeObjectURL(formulaPreviewUrlRef.current);
      formulaPreviewUrlRef.current = null;
    }
    formulaPreviewUrlRef.current = URL.createObjectURL(file);
    setFormulaPreviewUrl(formulaPreviewUrlRef.current);
    setUploadingFormula(true);
    try {
      const res = await recognizeFormulaImage(file);
      if (res?.latex) {
        onChange({ ...block, content: res.latex });
        message.success('公式识别成功');
      } else {
        message.error(res?.error || '公式识别失败');
      }
    } catch (err) {
      message.error(err.response?.data?.error || '上传识别失败');
    } finally {
      setUploadingFormula(false);
    }
  };

  const handleFormulaImageUpload = (e) => {
    const file = e?.target?.files?.[0];
    if (!file) return;
    const name = (file.name || '').toLowerCase();
    if (!['.png', '.jpg', '.jpeg'].some((ext) => name.endsWith(ext))) {
      message.warning('请选择 PNG、JPG、JPEG 格式的图片');
      e.target.value = '';
      return;
    }
    recognizeAndSetFormula(file);
    e.target.value = '';
  };

  const handlePasteFormulaImage = (e) => {
    if (block.type !== 'latex' || uploadingFormula) return;
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.kind === 'file' && item.type.indexOf('image/') === 0) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          e.stopPropagation();
          recognizeAndSetFormula(file);
        }
        return;
      }
    }
  };

  /** 将当前图片块通过 OCR 转换为 LaTeX 公式 */
  const handleConvertImageToLatex = async () => {
    const rawUrl = (block.url || '').trim();
    if (!rawUrl) {
      message.warning('图片 URL 为空');
      return;
    }
    // 构造完整 URL
    let fullUrl = rawUrl;
    if (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) {
      const base = (assetBaseUrl || '').replace(/\/+$/, '');
      fullUrl = base ? `${base}/${rawUrl.replace(/^\/+/, '')}` : rawUrl;
      // 相对路径 → 补全为 origin + path
      if (!fullUrl.startsWith('http')) {
        fullUrl = `${window.location.origin}/${fullUrl.replace(/^\/+/, '')}`;
      }
    }
    setConvertingToLatex(true);
    try {
      const res = await recognizeFormulaUrl(fullUrl);
      if (res?.latex) {
        // 保存原始图片信息，用于转换后对比
        setConvertedFromImage({ ...block });
        // 将图片块替换为 LaTeX 公式块
        onChange({ type: 'latex', content: res.latex });
        message.success('已转换为 LaTeX 公式，请对比确认后点击完成');
      } else {
        message.error(res?.error || '公式识别失败');
      }
    } catch (err) {
      message.error(err.response?.data?.error || '转换失败，请重试');
    } finally {
      setConvertingToLatex(false);
    }
  };

  /** 使用豆包修复当前 LaTeX */
  const handleFixLatexByAI = async () => {
    const src = (block.content || '').trim();
    if (!src) {
      message.warning('请先输入需要修复的 LaTeX');
      return;
    }
    setFixingLatex(true);
    try {
      const res = await fixFormulaLatex(src);
      if (res?.latex) {
        onChange({ ...block, content: res.latex });
        message.success('AI 修复完成');
      } else {
        message.error(res?.error || 'AI 修复失败');
      }
    } catch (err) {
      message.error(err.response?.data?.error || 'AI 修复失败');
    } finally {
      setFixingLatex(false);
    }
  };

  // 展示态：扁平块 + 编辑入口；换行节点不渲染，仅占位使后续节点新起一行
  if (!isActive) {
    const rawContent = block.content || '';
    const isNewlineNode = isTextOrLatex && (rawContent === '\n' || rawContent === '\r\n' || (rawContent.trim() === '' && /\n/.test(rawContent)));
    if (isNewlineNode) {
      return <br className="inline-edit-block-newline-only" aria-hidden />;
    }
    const isEmpty = isTextOrLatex ? !rawContent.trim() : !(block.url || '').trim();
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
      </span>
    );
  }

  // 编辑态：原地替换为输入 + 底部预览（公式支持上传截图识别）
  return (
    <span className="inline-edit-block editing">
      {isTextOrLatex && (
        <div
          className="inline-edit-block-editor"
          onPaste={block.type === 'latex' ? handlePasteFormulaImage : undefined}
        >
          <Input.TextArea
            value={block.content || ''}
            onChange={(e) => onChange({ ...block, content: e.target.value })}
            placeholder={block.type === 'latex' ? 'LaTeX 公式，或直接粘贴截图 (Ctrl+V)' : '文本'}
            rows={block.type === 'latex' ? 2 : 3}
            autoFocus
            style={{ fontFamily: block.type === 'latex' ? 'monospace' : undefined }}
          />
          {block.type === 'latex' && (
            <div style={{ marginTop: 8 }}>
              <input
                ref={formulaUploadRef}
                type="file"
                accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                style={{ display: 'none' }}
                onChange={handleFormulaImageUpload}
              />
              <Space align="center" wrap>
                <Button
                  size="small"
                  icon={<PictureOutlined />}
                  loading={uploadingFormula}
                  onClick={() => formulaUploadRef.current?.click()}
                >
                  上传公式截图
                </Button>
                <Button
                  size="small"
                  icon={<ThunderboltOutlined />}
                  loading={fixingLatex}
                  onClick={handleFixLatexByAI}
                >
                  AI 修复
                </Button>
                {formulaPreviewUrl && (
                  <span
                    className="formula-screenshot-preview"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: 4,
                      border: '1px solid #e5e7eb',
                      borderRadius: 6,
                      background: '#fff',
                      cursor: 'pointer',
                    }}
                  >
                    <Image
                      src={formulaPreviewUrl}
                      alt="公式截图"
                      style={{ maxWidth: 120, maxHeight: 64, objectFit: 'contain', display: 'block' }}
                      preview={{ mask: '点击查看大图' }}
                    />
                  </span>
                )}
                <Text type="secondary" style={{ fontSize: 12 }}>
                  支持粘贴截图 (Ctrl+V / Cmd+V) 或点击上传，识别为 LaTeX
                </Text>
              </Space>
            </div>
          )}
          {block.type === 'latex' && (block.content || '').trim() && (
            <div className="inline-edit-block-preview">
              <Text type="secondary" style={{ fontSize: 12 }}>预览：</Text>
              <LatexPreview content={block.content} />
            </div>
          )}
          {convertedFromImage && (
            <div
              style={{
                marginTop: 8,
                padding: '8px 12px',
                background: '#fafafa',
                border: '1px solid #e5e7eb',
                borderRadius: 6,
              }}
            >
              <Text type="secondary" style={{ fontSize: 12 }}>原始图片（对比参考）：</Text>
              <div style={{ marginTop: 4 }}>
                <ContentBlock block={convertedFromImage} assetBaseUrl={assetBaseUrl} />
              </div>
            </div>
          )}
        </div>
      )}
      {isImage && (
        <div className="inline-edit-block-editor">
          <Space direction="vertical" size={8} style={{ width: '100%' }}>
            <div>
              <Button
                size="small"
                type="primary"
                ghost
                icon={<SwapOutlined />}
                loading={convertingToLatex}
                onClick={handleConvertImageToLatex}
              >
                转换为 LaTeX 公式
              </Button>
            </div>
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
        {onCancel && (
          <Button size="small" onClick={onCancel}>
            取消
          </Button>
        )}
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
  if (!question) return {
    questionType: 'single_choice', questionBody: [], answer: [], analysis: [], detailedSolution: [],
    difficulty: '', categories: [], regions: [], scenario: '', knowledgePoints: [], description: '', features: [],
  };
  return {
    questionType: question.questionType || 'single_choice',
    questionBody: [...(question.questionBody || [])],
    answer: [...(question.answer || [])],
    analysis: [...(question.analysis || [])],
    detailedSolution: [...(question.detailedSolution || [])],
    difficulty: question.difficulty || '',
    categories: [...(question.categories || [])],
    regions: [...(question.regions || [])],
    scenario: question.scenario || '',
    knowledgePoints: [...(question.knowledgePoints || [])],
    description: question.description || '',
    features: (question.features || []).map((f) => [...f]),
  };
}

/**
 * 原地编辑卡片：编辑模式下每个 type 节点为扁平可点块，点击后原地变为对应编辑器并带预览。
 */
export function QuestionCardInlineEdit({ question, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => draftFromQuestion(question));
  const [activeBlock, setActiveBlock] = useState(null); // { sectionKey, index }
  const [originalBlockSnapshot, setOriginalBlockSnapshot] = useState(null); // 进入编辑时的块快照，用于取消恢复
  const [saving, setSaving] = useState(false);
  const tagOptions = useAllTagOptions();

  useEffect(() => {
    setDraft(draftFromQuestion(question));
    setActiveBlock(null);
    setOriginalBlockSnapshot(null);
  }, [question?.id]);

  useEffect(() => {
    if (activeBlock) {
      const arr = draft[activeBlock.sectionKey] || [];
      const b = arr[activeBlock.index];
      setOriginalBlockSnapshot(b ? JSON.parse(JSON.stringify(b)) : null);
    } else {
      setOriginalBlockSnapshot(null);
    }
  }, [activeBlock?.sectionKey, activeBlock?.index]);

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
    setOriginalBlockSnapshot(null);
  };

  const handleCancelBlock = () => {
    if (activeBlock && originalBlockSnapshot) {
      updateBlock(activeBlock.sectionKey, activeBlock.index, originalBlockSnapshot);
    }
    setActiveBlock(null);
    setOriginalBlockSnapshot(null);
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
        difficulty: draft.difficulty || '',
        categories: draft.categories || [],
        regions: draft.regions || [],
        scenario: draft.scenario || '',
        knowledgePoints: draft.knowledgePoints || [],
        description: draft.description || '',
        features: (draft.features || []).filter((f) => f[0] || f[1]),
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
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px', marginBottom: 12 }}>
        <div>
          <span style={{ fontSize: 12, color: '#666' }}>难度：</span>
          <Select
            size="small"
            allowClear
            placeholder="选择难度"
            value={draft.difficulty || undefined}
            onChange={(v) => setDraft((p) => ({ ...p, difficulty: v || '' }))}
            options={tagOptions.difficulty.options}
            style={{ width: '100%', marginTop: 2 }}
            showSearch
          />
        </div>
        <div>
          <span style={{ fontSize: 12, color: '#666' }}>场景：</span>
          <Select
            size="small"
            allowClear
            placeholder="选择场景"
            value={draft.scenario || undefined}
            onChange={(v) => setDraft((p) => ({ ...p, scenario: v || '' }))}
            options={tagOptions.scenario.options}
            style={{ width: '100%', marginTop: 2 }}
            showSearch
          />
        </div>
        <div>
          <span style={{ fontSize: 12, color: '#666' }}>分类：</span>
          <Select
            size="small"
            mode="multiple"
            allowClear
            placeholder="选择分类"
            value={draft.categories || []}
            onChange={(v) => setDraft((p) => ({ ...p, categories: v || [] }))}
            options={tagOptions.category.options}
            style={{ width: '100%', marginTop: 2 }}
            showSearch
          />
        </div>
        <div>
          <span style={{ fontSize: 12, color: '#666' }}>地区：</span>
          <Select
            size="small"
            mode="multiple"
            allowClear
            placeholder="选择地区"
            value={draft.regions || []}
            onChange={(v) => setDraft((p) => ({ ...p, regions: v || [] }))}
            options={tagOptions.region.options}
            style={{ width: '100%', marginTop: 2 }}
            showSearch
          />
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <span style={{ fontSize: 12, color: '#666' }}>知识点：</span>
          <KnowledgePointSelect
            size="small"
            value={draft.knowledgePoints || []}
            onChange={(v) => setDraft((p) => ({ ...p, knowledgePoints: v || [] }))}
            placeholder="搜索并选择知识点"
            style={{ width: '100%', marginTop: 2 }}
          />
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <span style={{ fontSize: 12, color: '#666' }}>题目描述：</span>
          <Input.TextArea
            size="small"
            autoSize={{ minRows: 1, maxRows: 8 }}
            placeholder="题目的文字描述"
            value={draft.description || ''}
            onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
            style={{ marginTop: 2 }}
          />
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <span style={{ fontSize: 12, color: '#666' }}>特征：</span>
          {(draft.features || []).map((feat, idx) => (
            <div key={idx} style={{ display: 'flex', gap: 6, marginTop: 4, alignItems: 'flex-start' }}>
              <Input
                size="small"
                style={{ flex: '0 0 28%' }}
                placeholder="标题"
                value={feat[0] || ''}
                onChange={(e) => setDraft((p) => {
                  const arr = [...(p.features || [])];
                  arr[idx] = [e.target.value, arr[idx][1] || ''];
                  return { ...p, features: arr };
                })}
              />
              <Input.TextArea
                size="small"
                autoSize={{ minRows: 1, maxRows: 4 }}
                style={{ flex: 1 }}
                placeholder="描述"
                value={feat[1] || ''}
                onChange={(e) => setDraft((p) => {
                  const arr = [...(p.features || [])];
                  arr[idx] = [arr[idx][0] || '', e.target.value];
                  return { ...p, features: arr };
                })}
              />
              <Button
                type="text"
                danger
                size="small"
                icon={<DeleteOutlined />}
                onClick={() => setDraft((p) => {
                  const arr = [...(p.features || [])];
                  arr.splice(idx, 1);
                  return { ...p, features: arr };
                })}
              />
            </div>
          ))}
          <Button
            type="dashed"
            size="small"
            icon={<PlusOutlined />}
            onClick={() => setDraft((p) => ({ ...p, features: [...(p.features || []), ['', '']] }))}
            style={{ marginTop: 4, width: '100%' }}
          >
            添加特征
          </Button>
        </div>
      </div>

      <Divider style={{ margin: '8px 0' }} />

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
                  onCancel={handleCancelBlock}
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
