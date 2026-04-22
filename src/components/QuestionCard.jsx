import { Card, Tag, Space, Button, Popconfirm, Tooltip } from 'antd';
import { DeleteOutlined, SaveOutlined, CheckCircleOutlined, ShoppingCartOutlined, FileTextOutlined, DownloadOutlined, EyeOutlined } from '@ant-design/icons';
import ContentBlock from './ContentBlock';

const QUESTION_TYPE_MAP = {
  single_choice: { label: '单选题', color: 'blue' },
  multiple_choice: { label: '多选题', color: 'purple' },
  fill_blank: { label: '填空题', color: 'green' },
  solution: { label: '解答题', color: 'orange' },
};

function ContentBlocks({
  blocks,
  assetBaseUrl,
  sectionKey = '',
  onFixLatex,
}) {
  if (!Array.isArray(blocks) || blocks.length === 0) return null;
  return (
    <span className="content-blocks">
      {blocks.map((block, i) => (
        <ContentBlock
          key={i}
          block={block}
          assetBaseUrl={assetBaseUrl}
          enableAiFix={block?.type === 'latex' && typeof onFixLatex === 'function'}
          onAiFix={block?.type === 'latex' && typeof onFixLatex === 'function'
            ? () => onFixLatex(sectionKey, i, block?.content || '')
            : undefined}
        />
      ))}
    </span>
  );
}

function QuestionCard({
  question,
  assetBaseUrl = '',
  showAnswer = true,
  showAnalysis = true,
  showDetailed = false,
  showMeta = false,
  onDelete,
  deletable = false,
  previewSave = false,
  saved = false,
  saving = false,
  onSave,
  onEdit,
  editable = false,
  status,
  onSetOnline,
  onAddToBasket,
  inBasket = false,
  onFixLatex,
  onAddToQuestionBank,
  addingToQuestionBank = false,
  addedToQuestionBank = false,
  previewSaveText = '保存本题',
  duplicateInBankId = '',
  showSourceDocActions = true,
}) {
  const {
    index, questionType, questionBody, answer, analysis, detailedSolution,
    sourceDocumentId, sourceDocumentFilename,
    sourceText, knowledgeText, difficultyText,
    difficulty, categories, regions, scenario, knowledgePoints, knowledgePointDetails, description, features,
    questionTypeIds, questionTypeDetails,
  } = question;
  const kpDisplay = knowledgePointDetails || (knowledgePoints || []).map((kp) => ({ id: kp, name: kp }));
  const qtDisplay = questionTypeDetails || (questionTypeIds || []).map((id) => ({ id, name: id }));
  const featureList = features || [];
  const typeInfo = QUESTION_TYPE_MAP[questionType] || { label: questionType || '未知', color: 'default' };
  const hasSourceDoc = !!sourceDocumentId;
  const statusTag =
    status === 'online'
      ? <Tag color="green">已上线</Tag>
      : status === 'pending_verification'
        ? <Tag color="orange">待校验</Tag>
        : null;

  const hasMetadata = difficulty || (categories && categories.length > 0) ||
    (regions && regions.length > 0) || scenario ||
    (kpDisplay && kpDisplay.length > 0) || (qtDisplay && qtDisplay.length > 0) || description || featureList.length > 0;

  const extraButtons = [];
  if (previewSave && onSave) {
    extraButtons.push(
      saved ? (
        <Tag key="saved" icon={<CheckCircleOutlined />} color="success">已保存</Tag>
      ) : (
        <Button
          key="save"
          type="primary"
          size="small"
          icon={<SaveOutlined />}
          loading={saving}
          onClick={onSave}
        >
          {previewSaveText}
        </Button>
      )
    );
  }
  if (onAddToQuestionBank) {
    extraButtons.push(
      addedToQuestionBank ? (
        <Tag key="bank-saved" icon={<CheckCircleOutlined />} color="success">已入题库</Tag>
      ) : (
        <Button
          key="bank-save"
          type="default"
          size="small"
          loading={addingToQuestionBank}
          onClick={onAddToQuestionBank}
        >
          添加到题库
        </Button>
      )
    );
  }
  if (editable && onEdit) {
    extraButtons.push(
      <Button key="edit" type="link" size="small" onClick={onEdit}>编辑</Button>
    );
  }
  if (onSetOnline) {
    extraButtons.push(
      <Button
        key="online"
        type="primary"
        size="small"
        icon={<CheckCircleOutlined />}
        onClick={onSetOnline}
      >
        改为上线
      </Button>
    );
  }
  if (deletable && onDelete) {
    extraButtons.push(
      <Popconfirm key="del" title="确定删除这道题？" onConfirm={onDelete} okText="删除" cancelText="取消">
        <Button type="text" danger icon={<DeleteOutlined />} size="small" />
      </Popconfirm>
    );
  }
  if (onAddToBasket) {
    extraButtons.push(
      <Button
        key="basket"
        type={inBasket ? 'primary' : 'default'}
        size="small"
        icon={<ShoppingCartOutlined />}
        onClick={() => onAddToBasket(question)}
      >
        {inBasket ? '已加入' : '加入试题篮'}
      </Button>
    );
  }
  if (hasSourceDoc && showSourceDocActions) {
    const docPreviewUrl = `/api/documents/${sourceDocumentId}/preview-pdf/`;
    const docDownloadUrl = `/api/documents/${sourceDocumentId}/download/`;
    extraButtons.push(
      <Tooltip key="preview-doc" title="在新窗口打开原试卷，便于与本题对比">
        <Button
          type="link"
          size="small"
          icon={<EyeOutlined />}
          href={docPreviewUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          预览来源试卷
        </Button>
      </Tooltip>,
      <Tooltip key="download-doc" title="下载原试卷文件">
        <Button
          type="link"
          size="small"
          icon={<DownloadOutlined />}
          href={docDownloadUrl}
          download
        >
          下载来源试卷
        </Button>
      </Tooltip>,
    );
  }

  return (
    <Card
      className="question-card"
      size="small"
      title={
        <Space wrap>
          <span className="question-index">第 {index} 题</span>
          <Tag color={typeInfo.color}>{typeInfo.label}</Tag>
          {statusTag}
          {difficulty && <Tag color="red">{difficulty}</Tag>}
          {scenario && <Tag color="orange">{scenario}</Tag>}
          {(categories || []).map((c) => <Tag key={`cat-${c}`} color="blue">{c}</Tag>)}
          {(regions || []).map((r) => <Tag key={`reg-${r}`} color="green">{r}</Tag>)}
          {qtDisplay && qtDisplay.length > 0 && qtDisplay.map((qt) => (
            <Tag key={`qt-${qt.id}`} color="cyan">{qt.name}</Tag>
          ))}
          {duplicateInBankId && (
            <Tag color="gold">题库已存在</Tag>
          )}
          {hasSourceDoc && (
            <Tag icon={<FileTextOutlined />} color="default">
              来源：{sourceDocumentFilename || '原试卷'}
            </Tag>
          )}
          {sourceText && <Tag color="geekblue">{`试题来源：${sourceText}`}</Tag>}
          {difficultyText && <Tag color="magenta">{`解析难度：${difficultyText}`}</Tag>}
          {knowledgeText && <Tag color="purple">{`解析知识点：${knowledgeText}`}</Tag>}
        </Space>
      }
      extra={extraButtons.length ? <Space size="small">{extraButtons}</Space> : null}
    >
      {showMeta && (description || (kpDisplay && kpDisplay.length > 0) || (qtDisplay && qtDisplay.length > 0) || featureList.length > 0) && (
        <div style={{ marginBottom: 8, padding: '6px 0', borderBottom: '1px solid #f0f0f0', fontSize: 13 }}>
          {description && (
            <div style={{ color: '#666', marginBottom: 4 }}>
              <span style={{ fontWeight: 500 }}>描述：</span>{description}
            </div>
          )}
          {kpDisplay && kpDisplay.length > 0 && (
            <div style={{ marginBottom: featureList.length > 0 ? 4 : 0 }}>
              <span style={{ fontWeight: 500, color: '#666' }}>知识点：</span>
              {kpDisplay.map((kp) => <Tag key={kp.id} style={{ fontSize: 12 }}>{kp.name}</Tag>)}
            </div>
          )}
          {featureList.length > 0 && (
            <div>
              <span style={{ fontWeight: 500, color: '#666' }}>特征：</span>
              <div style={{ marginTop: 2 }}>
                {featureList.map((feat, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: 8, marginBottom: 2, paddingLeft: 12 }}>
                    <span style={{ fontWeight: 500, color: '#333', whiteSpace: 'nowrap' }}>{feat[0] || '-'}：</span>
                    <span style={{ color: '#555' }}>{feat[1] || '-'}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      <div className="question-body">
        <ContentBlocks
          blocks={questionBody}
          assetBaseUrl={assetBaseUrl}
          sectionKey="questionBody"
          onFixLatex={onFixLatex}
        />
      </div>

      {showAnswer && answer && answer.length > 0 && (
        <div className="question-section">
          <strong className="section-label">【答案】</strong>
          <ContentBlocks
            blocks={answer}
            assetBaseUrl={assetBaseUrl}
            sectionKey="answer"
            onFixLatex={onFixLatex}
          />
        </div>
      )}

      {showAnalysis && Array.isArray(analysis) && analysis.length > 0 && (
        <div className="question-section">
          <strong className="section-label">【分析】</strong>
          <ContentBlocks
            blocks={analysis}
            assetBaseUrl={assetBaseUrl}
            sectionKey="analysis"
            onFixLatex={onFixLatex}
          />
        </div>
      )}

      {showDetailed && Array.isArray(detailedSolution) && detailedSolution.length > 0 && (
        <div className="question-section">
          <strong className="section-label">【详解】</strong>
          <ContentBlocks
            blocks={detailedSolution}
            assetBaseUrl={assetBaseUrl}
            sectionKey="detailedSolution"
            onFixLatex={onFixLatex}
          />
        </div>
      )}
    </Card>
  );
}

export default QuestionCard;
