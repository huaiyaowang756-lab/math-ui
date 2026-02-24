import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload, Card, Switch, Space, Typography, message, Alert, Spin,
  List, Tag, Button, Empty,
} from 'antd';
import {
  InboxOutlined, ThunderboltOutlined, SyncOutlined, CheckCircleOutlined,
  CloseCircleOutlined, ClockCircleOutlined, EyeOutlined, DeleteOutlined,
} from '@ant-design/icons';
import { uploadDocx, listUploadTasks, deleteUploadTask } from '../api';

const { Dragger } = Upload;
const { Title, Text } = Typography;

const STATUS_MAP = {
  pending: { color: 'default', icon: <ClockCircleOutlined />, label: '排队中' },
  processing: { color: 'processing', icon: <SyncOutlined spin />, label: '解析中' },
  completed: { color: 'success', icon: <CheckCircleOutlined />, label: '已完成' },
  failed: { color: 'error', icon: <CloseCircleOutlined />, label: '失败' },
};

function UploadPage() {
  const navigate = useNavigate();
  const [useLatex, setUseLatex] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [tasks, setTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(true);

  const fetchTasks = useCallback(async () => {
    try {
      const res = await listUploadTasks({ limit: 20 });
      setTasks(res.tasks || []);
    } catch {
      setTasks([]);
    } finally {
      setTasksLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  // 有进行中任务时轮询
  const hasProcessing = tasks.some((t) => t.status === 'pending' || t.status === 'processing');
  useEffect(() => {
    if (!hasProcessing) return;
    const timer = setInterval(fetchTasks, 3000);
    return () => clearInterval(timer);
  }, [hasProcessing, fetchTasks]);

  const handleUpload = async (info) => {
    const file = info.file;
    if (!file) return;

    setUploading(true);
    setUploadProgress(0);

    try {
      const result = await uploadDocx(file, useLatex, (e) => {
        if (e.total) {
          setUploadProgress(Math.round((e.loaded / e.total) * 100));
        }
      });

      if (result.error) {
        message.error(result.error);
        return;
      }

      message.success('已提交解析任务，正在后台处理');
      await fetchTasks();
    } catch (err) {
      const msg = err.response?.data?.error || err.message || '上传失败';
      message.error(msg);
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleEnterTask = (task) => {
    if (task.status === 'completed' && task.result) {
      sessionStorage.setItem('parseResult', JSON.stringify(task.result));
      navigate(`/preview?task_id=${task.id}`);
    }
  };

  const handleDeleteTask = async (task, e) => {
    e?.stopPropagation?.();
    try {
      await deleteUploadTask(task.id);
      message.success('已删除');
      await fetchTasks();
    } catch (err) {
      const msg = err.response?.data?.error || err.message || '删除失败';
      message.error(msg);
    }
  };

  return (
    <div style={{ maxWidth: 800, margin: '0 auto' }}>
      <Title level={3}>导入试题</Title>
      <Text type="secondary" style={{ display: 'block', marginBottom: 24 }}>
        上传 Word 文档（.docx），系统将自动识别其中的数学试题、答案和公式。大文件采用异步解析，上传后可在下方查看任务状态。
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
              ? 'WMF 公式将通过 OCR 转为 LaTeX 渲染（需要 pix2tex）'
              : 'WMF 公式将保留为 PNG 图片（默认）'}
          </Text>
        </Space>

        <Spin spinning={uploading} tip={uploading ? `正在上传... ${uploadProgress > 0 ? uploadProgress + '%' : ''}` : null}>
          <Dragger
            accept=".docx,.doc"
            multiple={false}
            showUploadList={false}
            customRequest={({ file }) => handleUpload({ file })}
            disabled={uploading}
            style={{ padding: '40px 0' }}
          >
            <p className="ant-upload-drag-icon">
              <InboxOutlined style={{ fontSize: 48, color: '#4f46e5' }} />
            </p>
            <p className="ant-upload-text">点击或拖拽 .docx 文件到此区域</p>
            <p className="ant-upload-hint">
              支持高中数学试卷文档，包含选择题、填空题、解答题。大文件上传后异步解析，请在上传页面查看任务进度。
            </p>
          </Dragger>
        </Spin>
      </Card>

      {/* 任务列表 */}
      <Card
        title="导入任务"
        extra={
          <Button type="link" size="small" onClick={fetchTasks} loading={tasksLoading}>
            刷新
          </Button>
        }
        style={{ marginBottom: 16 }}
      >
        {tasksLoading && tasks.length === 0 ? (
          <Spin />
        ) : tasks.length === 0 ? (
          <Empty description="暂无任务，请上传试题文档" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        ) : (
          <List
            size="small"
            dataSource={tasks}
            renderItem={(task) => {
              const st = STATUS_MAP[task.status] || STATUS_MAP.pending;
              const questionCount = task.result?.questions?.length ?? 0;
              return (
                <List.Item
                  actions={[
                    task.status === 'completed' && task.result ? (
                      <Button
                        key="enter"
                        type="link"
                        size="small"
                        icon={<EyeOutlined />}
                        onClick={() => handleEnterTask(task)}
                      >
                        进入
                      </Button>
                    ) : null,
                    <Button
                      key="delete"
                      type="link"
                      size="small"
                      danger
                      icon={<DeleteOutlined />}
                      onClick={(e) => handleDeleteTask(task, e)}
                    >
                      删除
                    </Button>,
                  ].filter(Boolean)}
                >
                  <List.Item.Meta
                    avatar={
                      <Tag color={st.color} icon={st.icon}>
                        {st.label}
                      </Tag>
                    }
                    title={
                      <Space>
                        <span>{task.sourceFilename}</span>
                        {task.status === 'processing' && task.progress > 0 && (
                          <Text type="secondary">进度: {task.progress}%</Text>
                        )}
                      </Space>
                    }
                    description={
                      task.status === 'failed' ? (
                        <Text type="danger">{task.errorMsg || '解析失败'}</Text>
                      ) : task.status === 'completed' && questionCount > 0 ? (
                        <Text type="secondary">共 {questionCount} 道题目</Text>
                      ) : task.status === 'processing' || task.status === 'pending' ? (
                        <Text type="secondary">正在解析，请稍候...</Text>
                      ) : (
                        task.updatedAt
                      )
                    }
                  />
                </List.Item>
              );
            }}
          />
        )}
      </Card>

      <Alert
        type="info"
        showIcon
        icon={<ThunderboltOutlined />}
        message="使用说明"
        description={
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            <li>上传 .docx 格式的数学试卷文档，大文件不会超时，采用异步解析</li>
            <li>上传后在上方任务列表中查看解析状态和进度，可刷新页面查看最新状态</li>
            <li>解析完成后点击「进入」查看题目预览，确认后可保存到数据库</li>
            <li>WMF 公式默认保留为 PNG 图片，也可切换为 LaTeX 渲染</li>
          </ul>
        }
      />
    </div>
  );
}

export default UploadPage;
