import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Typography, Select, Button, Pagination, Empty, Spin, Card, Modal, Form,
  Input, Tag, message, Table, Space, Popconfirm, Upload, Collapse,
} from 'antd';
import { ReloadOutlined, UploadOutlined, DeleteOutlined, EditOutlined, FileOutlined, EyeOutlined, DownloadOutlined, ThunderboltOutlined, SettingOutlined } from '@ant-design/icons';
import { uploadDocument, listDocuments, updateDocument, deleteDocument, parseDocument } from '../api';
import QuestionFieldsForm from '../components/QuestionFieldsForm';

const { Title, Text } = Typography;

const DOC_TYPES = [
  { value: 'exam', label: '试卷' },
  { value: 'topic', label: '专题' },
  { value: 'other', label: '其他' },
];

function DocumentManagePage() {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [docType, setDocType] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [parsingId, setParsingId] = useState(null);
  const [parseModalOpen, setParseModalOpen] = useState(false);
  const [parseTargetDoc, setParseTargetDoc] = useState(null);

  const [uploadForm] = Form.useForm();
  const [editForm] = Form.useForm();
  const [parseForm] = Form.useForm();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, page_size: pageSize };
      if (docType) params.doc_type = docType;
      const res = await listDocuments(params);
      setDocuments(res.documents || []);
      setTotal(res.total || 0);
    } catch (err) {
      message.error('加载失败');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, docType]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleUpload = async (values) => {
    const fileList = values.file;
    const file = fileList?.[0]?.originFileObj ?? fileList?.[0];
    if (!file) {
      message.warning('请选择文件');
      return;
    }
    const name = (file.name || '').toLowerCase();
    if (!['.doc', '.docx', '.pdf', '.ppt', '.pptx'].some((e) => name.endsWith(e))) {
      message.error('仅支持 Word、PDF、PPT 格式');
      return;
    }
    setUploading(true);
    try {
      await uploadDocument(file, {
        description: values.description || '',
        docType: values.doc_type || 'other',
        tags: values.tags ? (Array.isArray(values.tags) ? values.tags : []) : [],
        videoUrl: values.video_url || '',
      });
      message.success('上传成功');
      setUploadModalOpen(false);
      uploadForm.resetFields();
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.error || '上传失败');
    } finally {
      setUploading(false);
    }
  };

  const handleEdit = (doc) => {
    setEditingDoc(doc);
    editForm.setFieldsValue({
      description: doc.description || '',
      docType: doc.docType || 'other',
      tags: doc.tags || [],
      videoUrl: doc.videoUrl || '',
    });
    setEditModalOpen(true);
  };

  const handleEditSubmit = async (values) => {
    if (!editingDoc) return;
    try {
      await updateDocument(editingDoc.id, {
        description: values.description || '',
        docType: values.docType || 'other',
        tags: Array.isArray(values.tags) ? values.tags : [],
        videoUrl: values.videoUrl || '',
      });
      message.success('保存成功');
      setEditModalOpen(false);
      setEditingDoc(null);
      fetchData();
    } catch (err) {
      message.error('保存失败');
    }
  };

  const handlePreview = (doc) => {
    setPreviewDoc(doc);
    setPreviewModalOpen(true);
  };

  const handleOpenParse = (doc) => {
    const ext = (doc.filename || '').toLowerCase();
    if (!ext.endsWith('.doc') && !ext.endsWith('.docx')) {
      message.warning('仅支持 .doc、.docx 格式的试卷解析');
      return;
    }
    setParseTargetDoc(doc);
    parseForm.resetFields();
    setParseModalOpen(true);
  };

  const handleParseSubmit = async () => {
    if (!parseTargetDoc) return;
    const values = parseForm.getFieldsValue();
    const presets = {
      difficulty: values.difficulty || '',
      categories: values.categories || [],
      regions: values.regions || [],
      scenario: values.scenario || '',
      knowledgePoints: values.knowledgePoints || [],
    };
    setParsingId(parseTargetDoc.id);
    setParseModalOpen(false);
    try {
      await parseDocument(parseTargetDoc.id, false, presets);
      message.success('已提交解析任务，正在跳转到导入试题页面');
      navigate('/upload');
    } catch (err) {
      message.error(err.response?.data?.error || '解析任务创建失败');
    } finally {
      setParsingId(null);
      setParseTargetDoc(null);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteDocument(id);
      message.success('删除成功');
      fetchData();
    } catch {
      message.error('删除失败');
    }
  };

  const columns = [
    {
      title: '文件名',
      dataIndex: 'filename',
      key: 'filename',
      render: (name, row) => (
        <span>
          <FileOutlined style={{ marginRight: 4 }} />
          {name || '(未命名)'}
        </span>
      ),
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
    {
      title: '类型',
      dataIndex: 'docType',
      key: 'docType',
      width: 80,
      render: (v) => DOC_TYPES.find((t) => t.value === v)?.label || v,
    },
    {
      title: '标签',
      dataIndex: 'tags',
      key: 'tags',
      render: (tags) => (tags || []).map((t) => <Tag key={t}>{t}</Tag>),
    },
    {
      title: '讲解视频',
      dataIndex: 'videoUrl',
      key: 'videoUrl',
      ellipsis: true,
      render: (v) => (v ? <a href={v} target="_blank" rel="noopener noreferrer">链接</a> : '-'),
    },
    {
      title: '操作',
      key: 'action',
      width: 280,
      render: (_, row) => {
        const name = (row.filename || row.url || '').toLowerCase();
        const isDoc = name.endsWith('.doc') || name.endsWith('.docx');
        return (
        <Space size="small" wrap={false} style={{ whiteSpace: 'nowrap' }}>
          {isDoc && (
            <Button
              type="link"
              size="small"
              icon={<ThunderboltOutlined />}
              loading={parsingId === row.id}
              onClick={() => handleOpenParse(row)}
            >
              导入试卷
            </Button>
          )}
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => handlePreview(row)}>
            预览
          </Button>
          <Button type="link" size="small" icon={<DownloadOutlined />} href={`/api/documents/${row.id}/download/`}>
            下载
          </Button>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(row)}>
            编辑
          </Button>
          <Popconfirm title="确定删除？" onConfirm={() => handleDelete(row.id)} okText="删除" cancelText="取消">
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
        );
      },
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0 }}>试卷管理</Title>
        <Space>
          <Select
            value={docType}
            onChange={(v) => { setDocType(v); setPage(1); }}
            options={[{ value: '', label: '全部类型' }, ...DOC_TYPES]}
            style={{ width: 120 }}
          />
          <Button icon={<ReloadOutlined />} onClick={fetchData}>刷新</Button>
          <Button type="primary" icon={<UploadOutlined />} onClick={() => setUploadModalOpen(true)}>
            上传文档
          </Button>
        </Space>
      </div>

      <Card size="small">
        <Spin spinning={loading}>
          {documents.length === 0 && !loading ? (
            <Empty description="暂无文档，点击「上传文档」添加" />
          ) : (
            <Table
              dataSource={documents}
              columns={columns}
              rowKey="id"
              pagination={false}
              scroll={{ x: 'max-content' }}
            />
          )}
        </Spin>
        {total > pageSize && (
          <div style={{ textAlign: 'right', marginTop: 16 }}>
            <Pagination
              current={page}
              pageSize={pageSize}
              total={total}
              onChange={(p, ps) => { setPage(p); setPageSize(ps); }}
              showSizeChanger
              showTotal={(t) => `共 ${t} 条`}
            />
          </div>
        )}
      </Card>

      {/* 上传弹窗 */}
      <Modal
        title="上传文档"
        open={uploadModalOpen}
        onCancel={() => { setUploadModalOpen(false); uploadForm.resetFields(); }}
        footer={null}
        width={480}
      >
        <Form form={uploadForm} layout="vertical" onFinish={handleUpload}>
          <Form.Item name="file" label="文件" rules={[{ required: true, message: '请选择文件' }]} valuePropName="fileList" getValueFromEvent={(e) => (e?.fileList ? [e.fileList[e.fileList.length - 1]] : [])}>
            <Upload beforeUpload={() => false} maxCount={1} accept=".doc,.docx,.pdf,.ppt,.pptx">
              <Button icon={<UploadOutlined />}>选择 Word / PDF / PPT 文件</Button>
            </Upload>
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={2} placeholder="文档描述" />
          </Form.Item>
          <Form.Item name="doc_type" label="类型" initialValue="other">
            <Select options={DOC_TYPES} />
          </Form.Item>
          <Form.Item name="tags" label="标签">
            <Select mode="tags" placeholder="输入后回车添加" tokenSeparators={[',']} />
          </Form.Item>
          <Form.Item name="video_url" label="讲解视频地址">
            <Input placeholder="https://..." />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button onClick={() => setUploadModalOpen(false)}>取消</Button>
              <Button type="primary" htmlType="submit" loading={uploading} icon={<UploadOutlined />}>
                上传
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* 预览弹窗 */}
      <Modal
        title={previewDoc ? `预览：${previewDoc.filename || '(未命名)'}` : '预览'}
        open={previewModalOpen}
        onCancel={() => { setPreviewModalOpen(false); setPreviewDoc(null); }}
        footer={null}
        width="90%"
        style={{ top: 24 }}
        styles={{ body: { height: 'calc(100vh - 120px)', padding: 0 } }}
      >
        {previewDoc && (
          <iframe
            src={`/api/documents/${previewDoc.id}/preview-pdf/`}
            title="文档预览"
            style={{ width: '100%', height: '100%', border: 'none' }}
          />
        )}
      </Modal>

      {/* 编辑弹窗 */}
      <Modal
        title="编辑文档"
        open={editModalOpen}
        onCancel={() => { setEditModalOpen(false); setEditingDoc(null); }}
        footer={null}
        width={480}
      >
        <Form form={editForm} layout="vertical" onFinish={handleEditSubmit}>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={2} placeholder="文档描述" />
          </Form.Item>
          <Form.Item name="docType" label="类型">
            <Select options={DOC_TYPES} />
          </Form.Item>
          <Form.Item name="tags" label="标签">
            <Select mode="tags" placeholder="输入后回车添加" tokenSeparators={[',']} />
          </Form.Item>
          <Form.Item name="videoUrl" label="讲解视频地址">
            <Input placeholder="https://..." />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button onClick={() => setEditModalOpen(false)}>取消</Button>
              <Button type="primary" htmlType="submit">保存</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* 解析预设弹窗 */}
      <Modal
        title={`导入试卷：${parseTargetDoc?.filename || ''}`}
        open={parseModalOpen}
        onCancel={() => { setParseModalOpen(false); setParseTargetDoc(null); }}
        footer={null}
        width={520}
      >
        <div style={{ marginBottom: 16, color: '#666' }}>
          可对解析出的题目预设属性值，不设置则默认为空。导入后可在解析任务详情中对各题进行二次修正。
        </div>
        <Form form={parseForm} layout="vertical" onFinish={handleParseSubmit}>
          <QuestionFieldsForm showDescription={false} showKnowledgePoints={true} />
          <Form.Item style={{ marginTop: 16 }}>
            <Space>
              <Button onClick={() => setParseModalOpen(false)}>取消</Button>
              <Button
                type="primary"
                htmlType="submit"
                icon={<ThunderboltOutlined />}
                loading={parsingId === parseTargetDoc?.id}
              >
                开始解析
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default DocumentManagePage;
