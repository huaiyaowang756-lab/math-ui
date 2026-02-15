import { Card, Tag, Space, Button, Popconfirm } from 'antd';
import { DeleteOutlined, SaveOutlined, CheckCircleOutlined, ShoppingCartOutlined } from '@ant-design/icons';
import ContentBlock from './ContentBlock';

const QUESTION_TYPE_MAP = {
  single_choice: { label: '单选题', color: 'blue' },
  multiple_choice: { label: '多选题', color: 'purple' },
  fill_blank: { label: '填空题', color: 'green' },
  solution: { label: '解答题', color: 'orange' },
};

function ContentBlocks({ blocks, assetBaseUrl }) {
  if (!Array.isArray(blocks) || blocks.length === 0) return null;
  return (
    <span className="content-blocks">
      {blocks.map((block, i) => (
        <ContentBlock key={i} block={block} assetBaseUrl={assetBaseUrl} />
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
}) {
  const { index, questionType, questionBody, answer, analysis, detailedSolution } = question;
  const typeInfo = QUESTION_TYPE_MAP[questionType] || { label: questionType || '未知', color: 'default' };
  const statusTag =
    status === 'online'
      ? <Tag color="green">已上线</Tag>
      : status === 'pending_verification'
        ? <Tag color="orange">待校验</Tag>
        : null;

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
          保存本题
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

  return (
    <Card
      className="question-card"
      size="small"
      title={
        <Space>
          <span className="question-index">第 {index} 题</span>
          <Tag color={typeInfo.color}>{typeInfo.label}</Tag>
          {statusTag}
        </Space>
      }
      extra={extraButtons.length ? <Space size="small">{extraButtons}</Space> : null}
    >
      <div className="question-body">
        <ContentBlocks blocks={questionBody} assetBaseUrl={assetBaseUrl} />
      </div>

      {showAnswer && answer && answer.length > 0 && (
        <div className="question-section">
          <strong className="section-label">【答案】</strong>
          <ContentBlocks blocks={answer} assetBaseUrl={assetBaseUrl} />
        </div>
      )}

      {showAnalysis && Array.isArray(analysis) && analysis.length > 0 && (
        <div className="question-section">
          <strong className="section-label">【分析】</strong>
          <ContentBlocks blocks={analysis} assetBaseUrl={assetBaseUrl} />
        </div>
      )}

      {showDetailed && Array.isArray(detailedSolution) && detailedSolution.length > 0 && (
        <div className="question-section">
          <strong className="section-label">【详解】</strong>
          <ContentBlocks blocks={detailedSolution} assetBaseUrl={assetBaseUrl} />
        </div>
      )}
    </Card>
  );
}

export default QuestionCard;
