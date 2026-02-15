import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload, Button, Card, Switch, Space, Typography, message, Alert, Spin,
  Statistic, Row, Col,
} from 'antd';
import { InboxOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { uploadDocx } from '../api';

const { Dragger } = Upload;
const { Title, Text } = Typography;

function UploadPage() {
  const navigate = useNavigate();
  const [useLatex, setUseLatex] = useState(true);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleUpload = async (info) => {
    const file = info.file;
    if (!file) return;

    setLoading(true);
    setProgress(0);

    try {
      const result = await uploadDocx(file, useLatex, (e) => {
        if (e.total) {
          setProgress(Math.round((e.loaded / e.total) * 100));
        }
      });

      if (result.error) {
        message.error(result.error);
        return;
      }

      const count = result.questions?.length || 0;
      message.success(`成功解析 ${count} 道题目`);

      // 将结果存入 sessionStorage，跳转到预览页
      sessionStorage.setItem('parseResult', JSON.stringify(result));
      navigate('/preview');
    } catch (err) {
      const msg = err.response?.data?.error || err.message || '上传失败';
      message.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 720, margin: '0 auto' }}>
      <Title level={3}>上传试题文档</Title>
      <Text type="secondary" style={{ display: 'block', marginBottom: 24 }}>
        上传 Word 文档（.docx），系统将自动识别其中的数学试题、答案和公式。
      </Text>

      <Card style={{ marginBottom: 16 }}>
        <Space style={{ marginBottom: 16 }}>
          <Switch
            checked={useLatex}
            onChange={setUseLatex}
            checkedChildren="公式转 LaTeX"
            unCheckedChildren="公式保留图片"
          />
          <Text type="secondary">
            {useLatex
              ? 'WMF 公式将通过 OCR 转为 LaTeX 渲染（默认开启，需要 pix2tex）'
              : 'WMF 公式将保留为 PNG 图片'}
          </Text>
        </Space>

        <Spin spinning={loading} tip={`正在解析文档... ${progress > 0 ? progress + '%' : ''}`}>
          <Dragger
            accept=".docx,.doc"
            multiple={false}
            showUploadList={false}
            customRequest={({ file }) => handleUpload({ file })}
            disabled={loading}
            style={{ padding: '40px 0' }}
          >
            <p className="ant-upload-drag-icon">
              <InboxOutlined style={{ fontSize: 48, color: '#4f46e5' }} />
            </p>
            <p className="ant-upload-text">点击或拖拽 .docx 文件到此区域</p>
            <p className="ant-upload-hint">
              支持高中数学试卷文档，包含选择题、填空题、解答题
            </p>
          </Dragger>
        </Spin>
      </Card>

      <Alert
        type="info"
        showIcon
        icon={<ThunderboltOutlined />}
        message="使用说明"
        description={
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            <li>上传 .docx 格式的数学试卷文档</li>
            <li>系统自动识别题目序号、答案、分析、详解等结构</li>
            <li>WMF 公式默认自动转为 LaTeX 渲染，题目附图（PNG/JPEG）保存到对象存储</li>
            <li>解析结果可预览确认后保存到数据库</li>
          </ul>
        }
      />
    </div>
  );
}

export default UploadPage;
