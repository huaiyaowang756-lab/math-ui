import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Typography, Select, Button, Pagination, Empty, Spin, Card, Modal, Form,
  Input, Tag, message, Table, Space, Popconfirm, Upload, Breadcrumb,
} from 'antd';
import {
  ReloadOutlined, UploadOutlined, DeleteOutlined, EditOutlined, FileOutlined,
  EyeOutlined, DownloadOutlined, ThunderboltOutlined, FolderOutlined, PlusOutlined,
} from '@ant-design/icons';
import {
  uploadDocument, listDocuments, updateDocument, deleteDocument, parseDocument, createDocumentFolder,
  copyDocument,
} from '../api';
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
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [folderPath, setFolderPath] = useState([{ id: '', name: '试卷管理' }]);
  const [clipboardDoc, setClipboardDoc] = useState(null);
  const [draggingId, setDraggingId] = useState(null);
  const [dropFolderId, setDropFolderId] = useState('');

  const [uploadForm] = Form.useForm();
  const [editForm] = Form.useForm();
  const [parseForm] = Form.useForm();
  const [folderForm] = Form.useForm();
  const currentFolderId = folderPath[folderPath.length - 1]?.id || '';

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, page_size: pageSize, parent_id: currentFolderId };
      if (docType) params.doc_type = docType;
      const res = await listDocuments(params);
      setDocuments(res.documents || []);
      setTotal(res.total || 0);
    } catch (err) {
      message.error('加载失败');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, docType, currentFolderId]);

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
        parentId: currentFolderId,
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
    if (doc.isFolder) {
      editForm.setFieldsValue({ filename: doc.filename || '' });
    } else {
      editForm.setFieldsValue({
        description: doc.description || '',
        docType: doc.docType || 'other',
        tags: doc.tags || [],
        videoUrl: doc.videoUrl || '',
      });
    }
    setEditModalOpen(true);
  };

  const handleEditSubmit = async (values) => {
    if (!editingDoc) return;
    try {
      if (editingDoc.isFolder) {
        await updateDocument(editingDoc.id, { filename: values.filename || '' });
      } else {
        await updateDocument(editingDoc.id, {
          description: values.description || '',
          docType: values.docType || 'other',
          tags: Array.isArray(values.tags) ? values.tags : [],
          videoUrl: values.videoUrl || '',
        });
      }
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

  const handleCreateFolder = async (values) => {
    try {
      await createDocumentFolder({
        name: values.name,
        parentId: currentFolderId,
      });
      message.success('文件夹已创建');
      setCreateFolderOpen(false);
      folderForm.resetFields();
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.error || '创建文件夹失败');
    }
  };

  const handleMoveToFolder = async (docId, targetFolderId) => {
    if (!docId) return;
    try {
      await updateDocument(docId, { parentId: targetFolderId || '' });
      message.success('移动成功');
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.error || '移动失败');
    }
  };

  const handleCopy = (doc) => {
    setClipboardDoc({ id: doc.id, name: doc.filename || '未命名', isFolder: !!doc.isFolder });
    message.success(`已复制：${doc.filename || '未命名'}`);
  };

  const handlePaste = async () => {
    if (!clipboardDoc?.id) {
      message.warning('请先复制文件或文件夹');
      return;
    }
    try {
      await copyDocument(clipboardDoc.id, { targetParentId: currentFolderId });
      message.success('已粘贴');
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.error || '粘贴失败');
    }
  };

  const openFolder = (row) => {
    if (!row.isFolder) return;
    setFolderPath((prev) => [...prev, { id: row.id, name: row.filename || '未命名文件夹' }]);
    setPage(1);
  };

  const breadcrumbItems = useMemo(() => folderPath.map((it, idx) => ({
    title: idx === folderPath.length - 1 ? it.name : (
      <Button
        type="link"
        size="small"
        style={{ paddingInline: 0 }}
        onClick={() => {
          setFolderPath(folderPath.slice(0, idx + 1));
          setPage(1);
        }}
      >
        {it.name}
      </Button>
    ),
  })), [folderPath]);

  const columns = [
    {
      title: '文件名',
      dataIndex: 'filename',
      key: 'filename',
      render: (name, row) => (
        <Space size={6}>
          {row.isFolder ? <FolderOutlined style={{ color: '#2563eb' }} /> : <FileOutlined />}
          {row.isFolder ? (
            <Button type="link" size="small" style={{ paddingInline: 0 }} onClick={() => openFolder(row)}>
              {name || '(未命名文件夹)'}
            </Button>
          ) : (
            <span>{name || '(未命名)'}</span>
          )}
        </Space>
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
      render: (v, row) => (row.isFolder ? '文件夹' : (DOC_TYPES.find((t) => t.value === v)?.label || v)),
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
        if (row.isFolder) {
          return (
            <Space size="small" wrap={false}>
              <Button type="link" size="small" icon={<FolderOutlined />} onClick={() => openFolder(row)}>打开</Button>
              <Button type="link" size="small" onClick={() => handleCopy(row)}>复制</Button>
              <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(row)}>重命名</Button>
              <Popconfirm title="确定删除该文件夹及其全部内容？" onConfirm={() => handleDelete(row.id)} okText="删除" cancelText="取消">
                <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
              </Popconfirm>
            </Space>
          );
        }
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
          <Button type="link" size="small" onClick={() => handleCopy(row)}>复制</Button>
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
          <Button icon={<PlusOutlined />} onClick={() => setCreateFolderOpen(true)}>
            新建文件夹
          </Button>
          <Button onClick={handlePaste} disabled={!clipboardDoc}>
            粘贴
          </Button>
          <Button type="primary" icon={<UploadOutlined />} onClick={() => setUploadModalOpen(true)}>
            上传文档
          </Button>
        </Space>
      </div>
      <Card size="small" style={{ marginBottom: 12 }}>
        <Space size={12}>
          <Text type="secondary">当前位置</Text>
          <Breadcrumb items={breadcrumbItems} />
          {clipboardDoc && <Text type="secondary">{`剪贴板：${clipboardDoc.name}`}</Text>}
        </Space>
      </Card>

      <Card size="small">
        <Spin spinning={loading}>
          {documents.length === 0 && !loading ? (
            <Empty description="当前目录为空，可创建文件夹或上传文档" />
          ) : (
            <Table
              dataSource={documents}
              columns={columns}
              rowKey="id"
              pagination={false}
              scroll={{ x: 'max-content' }}
              rowClassName={(record) => (record.isFolder && dropFolderId === record.id ? 'doc-drop-target' : '')}
              onRow={(record) => ({
                draggable: true,
                onDragStart: (e) => {
                  e.dataTransfer.effectAllowed = 'move';
                  setDraggingId(record.id);
                },
                onDragEnd: () => {
                  setDraggingId(null);
                  setDropFolderId('');
                },
                onDragOver: (e) => {
                  if (!draggingId || draggingId === record.id || !record.isFolder) return;
                  e.preventDefault();
                  e.stopPropagation();
                  setDropFolderId(record.id);
                },
                onDrop: (e) => {
                  if (!record.isFolder) return;
                  e.preventDefault();
                  e.stopPropagation();
                  const sourceId = draggingId;
                  setDraggingId(null);
                  setDropFolderId('');
                  if (sourceId && sourceId !== record.id) {
                    handleMoveToFolder(sourceId, record.id);
                  }
                },
              })}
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

      <Modal
        title="新建文件夹"
        open={createFolderOpen}
        onCancel={() => { setCreateFolderOpen(false); folderForm.resetFields(); }}
        footer={null}
        width={420}
      >
        <Form form={folderForm} layout="vertical" onFinish={handleCreateFolder}>
          <Form.Item name="name" label="文件夹名称" rules={[{ required: true, message: '请输入文件夹名称' }]}>
            <Input placeholder="例如：高一上学期期中卷" />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button onClick={() => setCreateFolderOpen(false)}>取消</Button>
              <Button type="primary" htmlType="submit">创建</Button>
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
        title={editingDoc?.isFolder ? '重命名文件夹' : '编辑文档'}
        open={editModalOpen}
        onCancel={() => { setEditModalOpen(false); setEditingDoc(null); }}
        footer={null}
        width={480}
      >
        <Form form={editForm} layout="vertical" onFinish={handleEditSubmit}>
          {editingDoc?.isFolder ? (
            <Form.Item name="filename" label="文件夹名称" rules={[{ required: true, message: '请输入文件夹名称' }]}>
              <Input />
            </Form.Item>
          ) : (
            <>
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
            </>
          )}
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
      <style>{`
        .doc-drop-target td {
          background: #eef2ff !important;
        }
      `}</style>
    </div>
  );
}

export default DocumentManagePage;
