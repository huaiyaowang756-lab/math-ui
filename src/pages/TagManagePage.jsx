import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Typography, Card, Tabs, Table, Button, Space, Input, Modal, Form,
  InputNumber, message, Popconfirm, Empty, Spin, Tag,
} from 'antd';
import {
  PlusOutlined, EditOutlined, DeleteOutlined, ReloadOutlined,
} from '@ant-design/icons';
import { listTags, createTag, updateTag, deleteTag } from '../api';

const { Title } = Typography;

const TAG_TYPE_CONFIG = {
  difficulty: { label: '难度', color: 'red', examples: '简单、中等、困难' },
  category: { label: '分类', color: 'blue', examples: '代数、几何、概率统计' },
  region: { label: '地区', color: 'green', examples: '全国、北京、上海' },
  scenario: { label: '场景', color: 'orange', examples: '高考、模考、期中考试' },
};

function TagTypePanel({ tagType }) {
  const config = TAG_TYPE_CONFIG[tagType];
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTag, setEditingTag] = useState(null);
  const [form] = Form.useForm();

  const fetchTags = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listTags(tagType);
      setTags(res.tags || []);
    } catch {
      message.error('加载失败');
    } finally {
      setLoading(false);
    }
  }, [tagType]);

  useEffect(() => {
    fetchTags();
  }, [fetchTags]);

  const openCreate = () => {
    setEditingTag(null);
    form.resetFields();
    form.setFieldsValue({ name: '', order: 0 });
    setModalOpen(true);
  };

  const openEdit = (tag) => {
    setEditingTag(tag);
    form.setFieldsValue({ name: tag.name, order: tag.order || 0 });
    setModalOpen(true);
  };

  const handleSubmit = async (values) => {
    try {
      if (editingTag) {
        await updateTag(editingTag.id, { name: values.name, order: values.order || 0 });
        message.success('更新成功');
      } else {
        await createTag({ tagType: tagType, name: values.name, order: values.order || 0 });
        message.success('创建成功');
      }
      setModalOpen(false);
      fetchTags();
    } catch (err) {
      message.error(err.response?.data?.error || '操作失败');
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteTag(id);
      message.success('删除成功');
      fetchTags();
    } catch {
      message.error('删除失败');
    }
  };

  const columns = [
    {
      title: '序号',
      dataIndex: 'order',
      key: 'order',
      width: 80,
      sorter: (a, b) => (a.order || 0) - (b.order || 0),
    },
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      render: (name) => <Tag color={config.color}>{name}</Tag>,
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (v) => v ? new Date(v).toLocaleString() : '-',
    },
    {
      title: '操作',
      key: 'action',
      width: 160,
      render: (_, row) => (
        <Space>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(row)}>
            编辑
          </Button>
          <Popconfirm title="确定删除？" onConfirm={() => handleDelete(row.id)} okText="删除" cancelText="取消">
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <span style={{ color: '#666' }}>
          管理{config.label}标签，例如：{config.examples}
        </span>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={fetchTags}>刷新</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            新增{config.label}
          </Button>
        </Space>
      </div>
      <Spin spinning={loading}>
        {tags.length === 0 && !loading ? (
          <Empty description={`暂无${config.label}标签，点击「新增${config.label}」添加`} />
        ) : (
          <Table
            dataSource={tags}
            columns={columns}
            rowKey="id"
            pagination={false}
            size="middle"
          />
        )}
      </Spin>

      <Modal
        title={editingTag ? `编辑${config.label}` : `新增${config.label}`}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        width={400}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item
            name="name"
            label="名称"
            rules={[{ required: true, message: '请输入名称' }]}
          >
            <Input placeholder={`如：${config.examples.split('、')[0]}`} />
          </Form.Item>
          <Form.Item name="order" label="排序（数字越小越靠前）">
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button onClick={() => setModalOpen(false)}>取消</Button>
              <Button type="primary" htmlType="submit">
                {editingTag ? '保存' : '创建'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

function TagManagePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('type') || 'difficulty';

  const handleTabChange = (key) => {
    setSearchParams({ type: key });
  };

  const tabItems = Object.entries(TAG_TYPE_CONFIG).map(([key, config]) => ({
    key,
    label: `${config.label}标签`,
    children: <TagTypePanel tagType={key} />,
  }));

  return (
    <div>
      <Title level={3} style={{ marginBottom: 16 }}>标签管理</Title>
      <Card>
        <Tabs activeKey={activeTab} onChange={handleTabChange} items={tabItems} />
      </Card>
    </div>
  );
}

export default TagManagePage;
