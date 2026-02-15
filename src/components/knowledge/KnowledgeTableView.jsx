import { useState, useMemo } from 'react';
import {
  Card, Table, Button, Space, Input, Modal, Select, message, Popconfirm, Typography,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import {
  createKnowledgeCategory,
  updateKnowledgeCategory,
  deleteKnowledgeCategory,
  createKnowledgeNode,
  updateKnowledgeNode,
  deleteKnowledgeNode,
} from '../../api';

const { Text } = Typography;

/** 从树中递归收集所有节点（用于前置依赖选项等） */
function flattenNodes(tree, categoryPath = '') {
  let list = [];
  tree.forEach((item) => {
    const cat = item.category || {};
    const path = categoryPath ? `${categoryPath} / ${cat.name}` : cat.name;
    (item.nodes || []).forEach((n) => list.push({ ...n, categoryName: path }));
    if (item.children?.length) list = list.concat(flattenNodes(item.children, path));
  });
  return list;
}

/** 从树中递归收集所有分类（id, name, path），用于下拉选项 */
function flattenCategories(tree, pathPrefix = '') {
  let list = [];
  tree.forEach((item) => {
    const cat = item.category || {};
    const path = pathPrefix ? `${pathPrefix} / ${cat.name}` : cat.name;
    list.push({ id: cat.id, name: cat.name, path });
    if (item.children?.length) list = list.concat(flattenCategories(item.children, path));
  });
  return list;
}

function CategoryCard({ item, allNodes, categoryOptions, nodeOptions, marginLeft, onRefresh, onEditCategory, onAddNode, onEditNode, onDeleteCategory, onDeleteNode }) {
  const cat = item.category || {};
  const nodes = item.nodes || [];
  const children = item.children || [];

  return (
    <div style={{ marginLeft: marginLeft || 0, marginBottom: 16 }}>
      <Card
        size="small"
        title={
          <Space>
            <Text strong>{cat.name}</Text>
            <Button type="link" size="small" icon={<EditOutlined />} onClick={() => onEditCategory(cat)}>编辑</Button>
            <Popconfirm title="确定删除该分类？子分类及节点也会被删除" onConfirm={() => onDeleteCategory(cat.id)} okText="删除" cancelText="取消">
              <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
            </Popconfirm>
          </Space>
        }
        extra={
          <Space>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => onAddNode(cat.id)}>添加知识节点</Button>
            <Button size="small" icon={<PlusOutlined />} onClick={() => onEditCategory(null, cat.id)}>添加子分类</Button>
          </Space>
        }
      >
        <Table
          size="small"
          rowKey="id"
          dataSource={nodes}
          pagination={false}
          columns={[
            { title: '名称', dataIndex: 'name', key: 'name', width: 200 },
            {
              title: '前置依赖',
              key: 'prerequisiteIds',
              render: (_, row) => {
                const ids = row.prerequisiteIds || [];
                const names = ids.map((id) => allNodes.find((n) => n.id === id)?.name).filter(Boolean);
                return names.length ? names.join('、') : '—';
              },
            },
            {
              title: '操作',
              key: 'action',
              width: 160,
              render: (_, row) => (
                <Space>
                  <Button type="link" size="small" icon={<EditOutlined />} onClick={() => onEditNode(row)}>编辑</Button>
                  <Popconfirm title="确定删除该节点？" onConfirm={() => onDeleteNode(row.id)} okText="删除" cancelText="取消">
                    <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
        {children.length > 0 && (
          <div style={{ marginTop: 16 }}>
            {children.map((child) => (
              <CategoryCard
                key={child.category?.id}
                item={child}
                allNodes={allNodes}
                categoryOptions={categoryOptions}
                nodeOptions={nodeOptions}
                marginLeft={24}
                onRefresh={onRefresh}
                onEditCategory={onEditCategory}
                onAddNode={onAddNode}
                onEditNode={onEditNode}
                onDeleteCategory={onDeleteCategory}
                onDeleteNode={onDeleteNode}
              />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function KnowledgeTableView({ tree, onRefresh }) {
  const [categoryModal, setCategoryModal] = useState({ open: false, editing: null, parentId: null, name: '', order: 0 });
  const [nodeModal, setNodeModal] = useState({
    open: false,
    editing: null,
    categoryId: '',
    name: '',
    order: 0,
    prerequisiteIds: [],
  });

  const allNodes = useMemo(() => flattenNodes(tree), [tree]);
  const categoryOptions = useMemo(() => flattenCategories(tree).map((c) => ({ value: c.id, label: c.path })), [tree]);
  const nodeOptions = allNodes.map((n) => ({ value: n.id, label: `${n.name}（${n.categoryName}）` }));

  const handleSaveCategory = async () => {
    const { editing, parentId, name, order } = categoryModal;
    if (!name?.trim()) {
      message.warning('请输入分类名称');
      return;
    }
    try {
      const payload = { name: name.trim(), order, parentId: parentId || undefined };
      if (editing) {
        await updateKnowledgeCategory(editing.id, payload);
        message.success('分类已更新');
      } else {
        await createKnowledgeCategory(payload);
        message.success('分类已创建');
      }
      setCategoryModal({ open: false, editing: null, parentId: null, name: '', order: 0 });
      onRefresh();
    } catch (e) {
      message.error(e.response?.data?.error || '保存失败');
    }
  };

  const handleSaveNode = async () => {
    const { editing, categoryId, name, order, prerequisiteIds } = nodeModal;
    if (!name?.trim()) {
      message.warning('请输入节点名称');
      return;
    }
    if (!categoryId) {
      message.warning('请选择分类');
      return;
    }
    try {
      const payload = { categoryId, name: name.trim(), order, prerequisiteIds: prerequisiteIds || [] };
      if (editing) {
        await updateKnowledgeNode(editing.id, payload);
        message.success('节点已更新');
      } else {
        await createKnowledgeNode(payload);
        message.success('节点已创建');
      }
      setNodeModal({ open: false, editing: null, categoryId: '', name: '', order: 0, prerequisiteIds: [] });
      onRefresh();
    } catch (e) {
      message.error(e.response?.data?.error || '保存失败');
    }
  };

  const handleDeleteCategory = async (id) => {
    try {
      await deleteKnowledgeCategory(id);
      message.success('分类已删除');
      onRefresh();
    } catch (e) {
      message.error(e.response?.data?.error || '删除失败');
    }
  };

  const handleDeleteNode = async (id) => {
    try {
      await deleteKnowledgeNode(id);
      message.success('节点已删除');
      onRefresh();
    } catch (e) {
      message.error(e.response?.data?.error || '删除失败');
    }
  };

  const openEditCategory = (cat, parentIdForNew = null) => {
    if (cat) {
      setCategoryModal({ open: true, editing: cat, parentId: cat.parentId || null, name: cat.name, order: cat.order ?? 0 });
    } else {
      setCategoryModal({ open: true, editing: null, parentId: parentIdForNew, name: '', order: 0 });
    }
  };

  const openAddNode = (categoryId) => {
    setNodeModal({ open: true, editing: null, categoryId, name: '', order: 0, prerequisiteIds: [] });
  };

  const openEditNode = (row) => {
    setNodeModal({
      open: true,
      editing: row,
      categoryId: row.categoryId,
      name: row.name,
      order: row.order ?? 0,
      prerequisiteIds: row.prerequisiteIds || [],
    });
  };

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => openEditCategory(null)}>新建分类</Button>
      </Space>

      {tree.map((item) => (
        <CategoryCard
          key={item.category?.id}
          item={item}
          allNodes={allNodes}
          categoryOptions={categoryOptions}
          nodeOptions={nodeOptions}
          onRefresh={onRefresh}
          onEditCategory={openEditCategory}
          onAddNode={openAddNode}
          onEditNode={openEditNode}
          onDeleteCategory={handleDeleteCategory}
          onDeleteNode={handleDeleteNode}
        />
      ))}

      {tree.length === 0 && !categoryModal.open && (
        <Card>
          <Text type="secondary">暂无知识分类，请点击「新建分类」添加。</Text>
        </Card>
      )}

      <Modal
        title={categoryModal.editing ? '编辑分类' : '新建分类'}
        open={categoryModal.open}
        onOk={handleSaveCategory}
        onCancel={() => setCategoryModal({ open: false, editing: null, parentId: null, name: '', order: 0 })}
        okText="保存"
      >
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          {!categoryModal.editing && (
            <div>
              <Text type="secondary">父分类（不选则为顶级分类）</Text>
              <Select
                allowClear
                value={categoryModal.parentId || undefined}
                onChange={(v) => setCategoryModal((p) => ({ ...p, parentId: v }))}
                options={categoryOptions}
                style={{ width: '100%', marginTop: 4 }}
                placeholder="选择父分类"
              />
            </div>
          )}
          {categoryModal.editing && (
            <div>
              <Text type="secondary">父分类</Text>
              <Select
                allowClear
                value={categoryModal.parentId || undefined}
                onChange={(v) => setCategoryModal((p) => ({ ...p, parentId: v }))}
                options={categoryOptions.filter((o) => o.value !== categoryModal.editing?.id)}
                style={{ width: '100%', marginTop: 4 }}
                placeholder="无（顶级分类）"
              />
            </div>
          )}
          <div>
            <Text type="secondary">名称</Text>
            <Input
              value={categoryModal.name}
              onChange={(e) => setCategoryModal((p) => ({ ...p, name: e.target.value }))}
              placeholder="分类名称"
              style={{ marginTop: 4 }}
            />
          </div>
          <div>
            <Text type="secondary">排序（数字越小越靠前）</Text>
            <Input
              type="number"
              value={categoryModal.order}
              onChange={(e) => setCategoryModal((p) => ({ ...p, order: Number(e.target.value) || 0 }))}
              style={{ marginTop: 4, width: 120 }}
            />
          </div>
        </Space>
      </Modal>

      <Modal
        title={nodeModal.editing ? '编辑知识节点' : '添加知识节点'}
        open={nodeModal.open}
        onOk={handleSaveNode}
        onCancel={() => setNodeModal({ open: false, editing: null, categoryId: '', name: '', order: 0, prerequisiteIds: [] })}
        okText="保存"
        width={520}
      >
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <div>
            <Text type="secondary">所属分类</Text>
            <Select
              value={nodeModal.categoryId || undefined}
              onChange={(v) => setNodeModal((p) => ({ ...p, categoryId: v }))}
              options={categoryOptions}
              style={{ width: '100%', marginTop: 4 }}
              placeholder="选择分类"
            />
          </div>
          <div>
            <Text type="secondary">节点名称</Text>
            <Input
              value={nodeModal.name}
              onChange={(e) => setNodeModal((p) => ({ ...p, name: e.target.value }))}
              placeholder="知识节点名称"
              style={{ marginTop: 4 }}
            />
          </div>
          <div>
            <Text type="secondary">排序</Text>
            <Input
              type="number"
              value={nodeModal.order}
              onChange={(e) => setNodeModal((p) => ({ ...p, order: Number(e.target.value) || 0 }))}
              style={{ marginTop: 4, width: 120 }}
            />
          </div>
          <div>
            <Text type="secondary">前置依赖（依赖的其它知识节点）</Text>
            <Select
              mode="multiple"
              value={nodeModal.prerequisiteIds || []}
              onChange={(v) => setNodeModal((p) => ({ ...p, prerequisiteIds: v }))}
              options={nodeOptions.filter((o) => o.value !== nodeModal.editing?.id)}
              style={{ width: '100%', marginTop: 4 }}
              placeholder="选择前置依赖节点"
            />
          </div>
        </Space>
      </Modal>
    </div>
  );
}

export default KnowledgeTableView;
