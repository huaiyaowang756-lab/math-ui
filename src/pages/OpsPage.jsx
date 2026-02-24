import { useState, useEffect, useCallback } from 'react';
import {
  Card, Button, Space, message, Tabs, Table, Form, Input, InputNumber, Modal, Popconfirm,
} from 'antd';
import { ToolOutlined, DatabaseOutlined, RobotOutlined, PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { buildVectors, listLLMModels, createLLMModel, updateLLMModel, deleteLLMModel } from '../api';

function VectorBuildTab() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const handleBuildVectors = async () => {
    setLoading(true);
    setResult(null);
    try {
      const res = await buildVectors();
      setResult(res);
      if (res.error) {
        message.error(res.error);
      } else {
        message.success(res.message || `成功构建 ${res.success} 条向量`);
      }
    } catch (err) {
      const msg = err.response?.data?.error || err.message || '构建失败';
      message.error(msg);
      setResult({ error: msg, total: 0, success: 0, failed: 0 });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card.Grid style={{ width: '100%' }}>
      <Space direction="vertical" size="middle">
        <div>
          <DatabaseOutlined style={{ marginRight: 8 }} />
          <strong>向量索引构建</strong>
          <p style={{ marginTop: 8, color: '#666' }}>
            从 MongoDB 拉取所有已上线题目，生成 Doubao embedding 并写入 Qdrant 向量库。
            题目新增或修改后需重新构建。
          </p>
        </div>
        <Button type="primary" loading={loading} onClick={handleBuildVectors}>
          {loading ? '构建中...' : '构建向量'}
        </Button>
        {result && (
          <pre style={{
            background: '#f5f5f5',
            padding: 12,
            borderRadius: 8,
            marginTop: 12,
            fontSize: 13,
          }}>
            {JSON.stringify(result, null, 2)}
          </pre>
        )}
      </Space>
    </Card.Grid>
  );
}

function LLMManageTab() {
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form] = Form.useForm();

  const fetchModels = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listLLMModels();
      setModels(list);
    } catch {
      message.error('加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchModels();
  }, [fetchModels]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ name: '', model: '', order: 0 });
    setModalOpen(true);
  };

  const openEdit = (m) => {
    setEditing(m);
    form.setFieldsValue({ name: m.name, model: m.model, order: m.order || 0 });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const payload = { name: values.name, model: values.model, order: values.order ?? 0 };
      if (editing) {
        await updateLLMModel(editing.id, payload);
        message.success('更新成功');
      } else {
        await createLLMModel(payload);
        message.success('创建成功');
      }
      setModalOpen(false);
      fetchModels();
    } catch (err) {
      if (err.errorFields) return;
      message.error(err.response?.data?.error || '操作失败');
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteLLMModel(id);
      message.success('删除成功');
      fetchModels();
    } catch {
      message.error('删除失败');
    }
  };

  const columns = [
    { title: '排序', dataIndex: 'order', key: 'order', width: 80 },
    { title: '名称', dataIndex: 'name', key: 'name', ellipsis: true },
    { title: '模型', dataIndex: 'model', key: 'model', ellipsis: true },
    {
      title: '操作',
      key: 'action',
      width: 140,
      fixed: 'right',
      render: (_, r) => (
        <Space>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>编辑</Button>
          <Popconfirm title="确定删除？" onConfirm={() => handleDelete(r.id)}>
            <Button type="link" danger size="small" icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Card.Grid style={{ width: '100%' }}>
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <div>
          <RobotOutlined style={{ marginRight: 8 }} />
          <strong>大模型管理</strong>
          <p style={{ marginTop: 8, color: '#666' }}>
            管理推荐精筛可用的大模型。name 为切换列表中显示的名称，model 为火山引擎 Ark 的模型 ID（如 doubao-seed-2-0-lite-260215）。
          </p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          添加大模型
        </Button>
        <div style={{ overflowX: 'auto' }}>
          <Table
            loading={loading}
            dataSource={models}
            columns={columns}
            rowKey="id"
            pagination={false}
            scroll={{ x: 480 }}
          />
        </div>
      </Space>
      <Modal
        title={editing ? '编辑大模型' : '添加大模型'}
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true, message: '请输入名称' }]}>
            <Input placeholder="如：豆包 Lite" />
          </Form.Item>
          <Form.Item name="model" label="模型" rules={[{ required: true, message: '请输入模型 ID' }]}>
            <Input placeholder="如：doubao-seed-2-0-lite-260215" />
          </Form.Item>
          <Form.Item name="order" label="排序">
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </Card.Grid>
  );
}

export default function OpsPage() {
  return (
    <div style={{ padding: 24 }}>
      <Card
        title={
          <Space>
            <ToolOutlined />
            运维
          </Space>
        }
      >
        <Tabs
          items={[
            { key: 'vectors', label: '向量构建', children: <VectorBuildTab /> },
            { key: 'llm', label: '大模型管理', children: <LLMManageTab /> },
          ]}
        />
      </Card>
    </div>
  );
}
