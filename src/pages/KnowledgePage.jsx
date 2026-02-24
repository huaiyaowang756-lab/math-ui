import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Typography, Spin, message, Button, Space, Input, Empty, Dropdown,
  Modal, Segmented, Card, Tabs, Drawer,
} from 'antd';
import {
  PlusOutlined, EditOutlined, DeleteOutlined, ReloadOutlined,
  MoreOutlined, PlusCircleFilled, MinusCircleFilled, LinkOutlined,
} from '@ant-design/icons';
import {
  getKnowledgeTree, createKnowledgeNode, updateKnowledgeNode, deleteKnowledgeNode,
  getQuestionTypeTree, createQuestionTypeNode, updateQuestionTypeNode, deleteQuestionTypeNode,
  listQuestions,
} from '../api';
import QuestionSelectPanel from '../components/QuestionSelectPanel';
import QuestionCard from '../components/QuestionCard';

const { Title } = Typography;

/**
 * 递归在树中插入新节点到指定父节点下。
 * 返回新树（不可变更新）。
 */
function insertChild(tree, parentId, newNode) {
  return tree.map((node) => {
    if (node.id === parentId) {
      return { ...node, children: [...(node.children || []), newNode] };
    }
    if (node.children?.length) {
      return { ...node, children: insertChild(node.children, parentId, newNode) };
    }
    return node;
  });
}

/** 递归更新树中某个节点。 */
function updateNodeInTree(tree, nodeId, updater) {
  return tree.map((node) => {
    if (node.id === nodeId) return { ...node, ...updater };
    if (node.children?.length) {
      return { ...node, children: updateNodeInTree(node.children, nodeId, updater) };
    }
    return node;
  });
}

/** 递归删除树中某个节点。 */
function removeNodeFromTree(tree, nodeId) {
  return tree
    .filter((node) => node.id !== nodeId)
    .map((node) => {
      if (node.children?.length) {
        return { ...node, children: removeNodeFromTree(node.children, nodeId) };
      }
      return node;
    });
}

/** 单个节点行 */
function TreeNode({
  node,
  depth = 0,
  expanded,
  onToggle,
  editMode,
  editingId,
  onStartEdit,
  onFinishEdit,
  onAddChild,
  onDelete,
  onBindQuestions,
  onNodeClick,
  addingParentId,
  newNodeName,
  onNewNodeNameChange,
  onConfirmAdd,
  onCancelAdd,
  addInputRef,
}) {
  const [editName, setEditName] = useState(node.name);
  const inputRef = useRef(null);
  const hasChildren = (node.children || []).length > 0;
  const isExpanded = expanded.has(node.id);
  const isEditing = editingId === node.id;

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  useEffect(() => {
    setEditName(node.name);
  }, [node.name]);

  const handleDoubleClick = () => {
    if (editMode) {
      onStartEdit(node.id);
    }
  };

  const handleFinishEdit = () => {
    const trimmed = (editName || '').trim();
    if (trimmed && trimmed !== node.name) {
      onFinishEdit(node.id, trimmed);
    } else {
      onFinishEdit(node.id, null); // cancel
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      handleFinishEdit();
    } else if (e.key === 'Escape') {
      setEditName(node.name);
      onFinishEdit(node.id, null);
    }
  };

  const dropdownItems = editMode
    ? [
        {
          key: 'add-child',
          icon: <PlusOutlined />,
          label: '添加子节点',
          onClick: () => onAddChild(node.id),
        },
        {
          key: 'rename',
          icon: <EditOutlined />,
          label: '重命名',
          onClick: () => onStartEdit(node.id),
        },
        ...(onBindQuestions
          ? [{ key: 'bind', icon: <LinkOutlined />, label: '绑定题目', onClick: () => onBindQuestions(node) }]
          : []),
        { type: 'divider' },
        {
          key: 'delete',
          icon: <DeleteOutlined />,
          label: '删除节点',
          danger: true,
          onClick: () => onDelete(node.id, node.name),
        },
      ]
    : [];

  return (
    <>
      <div
        className="knowledge-tree-node"
        style={{
          display: 'flex',
          alignItems: 'center',
          paddingLeft: depth * 24,
          paddingTop: 4,
          paddingBottom: 4,
          paddingRight: 8,
          minHeight: 36,
          borderRadius: 6,
          cursor: 'pointer',
          transition: 'background 0.15s',
          userSelect: 'none',
        }}
        onMouseEnter={(e) => { e.currentTarget.style.background = '#f5f5f5'; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
        onDoubleClick={handleDoubleClick}
        onClick={() => { if (onNodeClick && !isEditing) onNodeClick(node); }}
      >
        {/* 展开/折叠图标 */}
        <span
          style={{
            width: 24,
            height: 24,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            cursor: hasChildren ? 'pointer' : 'default',
            color: hasChildren ? '#4f46e5' : '#d9d9d9',
            fontSize: 16,
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (hasChildren) onToggle(node.id);
          }}
        >
          {hasChildren ? (
            isExpanded ? <MinusCircleFilled /> : <PlusCircleFilled />
          ) : (
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#d9d9d9', display: 'inline-block' }} />
          )}
        </span>

        {/* 名称 (展示/编辑) */}
        <div style={{ flex: 1, minWidth: 0, marginLeft: 8 }}>
          {isEditing ? (
            <Input
              ref={inputRef}
              size="small"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onBlur={handleFinishEdit}
              onKeyDown={handleKeyDown}
              style={{ width: '100%', maxWidth: 400 }}
            />
          ) : (
            <span
              style={{
                fontSize: 14,
                fontWeight: hasChildren ? 500 : 400,
                color: '#1f2937',
                lineHeight: '24px',
              }}
            >
              {node.name}
            </span>
          )}
        </div>

        {/* 操作按钮（编辑模式下） */}
        {editMode && !isEditing && (
          <Space size={2} style={{ flexShrink: 0, opacity: 0.6 }}
            className="knowledge-tree-node-actions"
          >
            <Button
              type="text"
              size="small"
              icon={<PlusOutlined />}
              onClick={(e) => { e.stopPropagation(); onAddChild(node.id); }}
              title="添加子节点"
              style={{ color: '#4f46e5' }}
            />
            <Dropdown menu={{ items: dropdownItems }} trigger={['click']}>
              <Button
                type="text"
                size="small"
                icon={<MoreOutlined />}
                onClick={(e) => e.stopPropagation()}
              />
            </Dropdown>
          </Space>
        )}
      </div>

      {/* 子节点 */}
      {isExpanded && (node.children || []).length > 0 && (
        <div>
          {(node.children || []).map((child) => (
            <TreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              expanded={expanded}
              onToggle={onToggle}
              editMode={editMode}
              editingId={editingId}
              onStartEdit={onStartEdit}
              onFinishEdit={onFinishEdit}
              onAddChild={onAddChild}
              onDelete={onDelete}
              onBindQuestions={onBindQuestions}
              onNodeClick={onNodeClick}
              addingParentId={addingParentId}
              newNodeName={newNodeName}
              onNewNodeNameChange={onNewNodeNameChange}
              onConfirmAdd={onConfirmAdd}
              onCancelAdd={onCancelAdd}
              addInputRef={addInputRef}
            />
          ))}
          {/* 子节点末尾的添加输入框 */}
          {editMode && addingParentId === node.id && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                paddingLeft: (depth + 1) * 24 + 32,
                paddingTop: 4,
                paddingBottom: 4,
                minHeight: 36,
              }}
            >
              <Input
                ref={addInputRef}
                size="small"
                placeholder="输入节点名称，回车确认"
                value={newNodeName}
                onChange={(e) => onNewNodeNameChange(e.target.value)}
                onBlur={onConfirmAdd}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onConfirmAdd();
                  else if (e.key === 'Escape') onCancelAdd();
                }}
                style={{ maxWidth: 400 }}
              />
            </div>
          )}
        </div>
      )}
      {/* 当节点无子节点但正在为其添加第一个子节点 */}
      {(node.children || []).length === 0 && editMode && addingParentId === node.id && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            paddingLeft: (depth + 1) * 24 + 32,
            paddingTop: 4,
            paddingBottom: 4,
            minHeight: 36,
          }}
        >
          <Input
            ref={addInputRef}
            size="small"
            placeholder="输入节点名称，回车确认"
            value={newNodeName}
            onChange={(e) => onNewNodeNameChange(e.target.value)}
            onBlur={onConfirmAdd}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onConfirmAdd();
              else if (e.key === 'Escape') onCancelAdd();
            }}
            style={{ maxWidth: 400 }}
          />
        </div>
      )}
    </>
  );
}

function KnowledgeTreePanel() {
  const [tree, setTree] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const [expanded, setExpanded] = useState(new Set());
  const [editingId, setEditingId] = useState(null);
  const [addingParentId, setAddingParentId] = useState(null);
  const [newNodeName, setNewNodeName] = useState('');
  const addInputRef = useRef(null);

  const fetchTree = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getKnowledgeTree();
      setTree(res.tree || []);
    } catch {
      message.error('加载知识数据失败');
      setTree([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTree();
  }, [fetchTree]);

  useEffect(() => {
    if (addingParentId !== null && addInputRef.current) {
      addInputRef.current.focus();
    }
  }, [addingParentId]);

  const handleToggle = (id) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandTo = (id) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  // ── 添加子节点 ──
  const handleAddChild = (parentId) => {
    setAddingParentId(parentId);
    setNewNodeName('');
    if (parentId) expandTo(parentId);
  };

  const handleAddRootNode = () => {
    setAddingParentId('__root__');
    setNewNodeName('');
  };

  const handleConfirmAdd = async () => {
    const name = newNodeName.trim();
    if (!name) {
      setAddingParentId(null);
      return;
    }
    const parentId = addingParentId === '__root__' ? '' : addingParentId;
    try {
      const newNode = await createKnowledgeNode({
        name,
        parentId: parentId || undefined,
      });
      if (parentId) {
        setTree((prev) => insertChild(prev, parentId, { ...newNode, children: newNode.children || [] }));
        expandTo(parentId);
      } else {
        setTree((prev) => [...prev, { ...newNode, children: newNode.children || [] }]);
      }
      message.success('节点已添加');
    } catch (err) {
      message.error(err.response?.data?.error || '添加失败');
    }
    setAddingParentId(null);
    setNewNodeName('');
  };

  const handleAddKeyDown = (e) => {
    if (e.key === 'Enter') handleConfirmAdd();
    else if (e.key === 'Escape') { setAddingParentId(null); setNewNodeName(''); }
  };

  // ── 重命名 ──
  const handleStartEdit = (id) => {
    setEditingId(id);
  };

  const handleFinishEdit = async (id, newName) => {
    setEditingId(null);
    if (!newName) return; // cancelled
    try {
      await updateKnowledgeNode(id, { name: newName });
      setTree((prev) => updateNodeInTree(prev, id, { name: newName }));
    } catch (err) {
      message.error(err.response?.data?.error || '重命名失败');
    }
  };

  // ── 删除 ──
  const handleDelete = (id, name) => {
    Modal.confirm({
      title: '确定删除？',
      content: `将删除节点「${name}」及其所有子节点，此操作不可恢复。`,
      okText: '删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        try {
          await deleteKnowledgeNode(id);
          setTree((prev) => removeNodeFromTree(prev, id));
          message.success('已删除');
        } catch (err) {
          message.error(err.response?.data?.error || '删除失败');
        }
      },
    });
  };

  // ── 全部展开 / 折叠 ──
  const expandAll = () => {
    const allIds = new Set();
    const walk = (nodes) => {
      nodes.forEach((n) => {
        if (n.children?.length) {
          allIds.add(n.id);
          walk(n.children);
        }
      });
    };
    walk(tree);
    setExpanded(allIds);
  };

  const collapseAll = () => setExpanded(new Set());

  const handleCancelAdd = () => {
    setAddingParentId(null);
    setNewNodeName('');
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0 }}>知识管理</Title>
        <Space>
          <Button size="small" onClick={expandAll}>全部展开</Button>
          <Button size="small" onClick={collapseAll}>全部折叠</Button>
          <Segmented
            options={[
              { label: '预览', value: false },
              { label: '编辑', value: true },
            ]}
            value={editMode}
            onChange={setEditMode}
          />
          <Button icon={<ReloadOutlined />} onClick={fetchTree}>刷新</Button>
        </Space>
      </div>

      <Card
        styles={{ body: { padding: '12px 16px' } }}
      >
        <Spin spinning={loading}>
          {tree.length === 0 && !loading ? (
            <Empty description="暂无知识节点，切换到编辑模式后点击下方添加" />
          ) : (
            <div className="knowledge-tree">
              {tree.map((node) => (
                <TreeNode
                  key={node.id}
                  node={node}
                  depth={0}
                  expanded={expanded}
                  onToggle={handleToggle}
                  editMode={editMode}
                  editingId={editingId}
                  onStartEdit={handleStartEdit}
                  onFinishEdit={handleFinishEdit}
                  onAddChild={handleAddChild}
                  onDelete={handleDelete}
                  addingParentId={addingParentId}
                  newNodeName={newNodeName}
                  onNewNodeNameChange={setNewNodeName}
                  onConfirmAdd={handleConfirmAdd}
                  onCancelAdd={handleCancelAdd}
                  addInputRef={addInputRef}
                />
              ))}
            </div>
          )}

          {/* 根级别的添加输入框 */}
          {editMode && addingParentId === '__root__' && (
            <div style={{ display: 'flex', alignItems: 'center', paddingLeft: 32, paddingTop: 4, paddingBottom: 4, minHeight: 36 }}>
              <Input
                ref={addInputRef}
                size="small"
                placeholder="输入节点名称，回车确认"
                value={newNodeName}
                onChange={(e) => setNewNodeName(e.target.value)}
                onBlur={handleConfirmAdd}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleConfirmAdd();
                  else if (e.key === 'Escape') handleCancelAdd();
                }}
                style={{ maxWidth: 400 }}
              />
            </div>
          )}

          {/* 添加根节点按钮 */}
          {editMode && addingParentId === null && (
            <Button
              type="dashed"
              icon={<PlusOutlined />}
              onClick={handleAddRootNode}
              style={{ marginTop: 8 }}
              block
            >
              添加根节点
            </Button>
          )}
        </Spin>
      </Card>

      <style>{`
        .knowledge-tree-node:hover .knowledge-tree-node-actions {
          opacity: 1 !important;
        }
      `}</style>
    </div>
  );
}

function QuestionTypeTreePanel() {
  const [tree, setTree] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const [expanded, setExpanded] = useState(new Set());
  const [editingId, setEditingId] = useState(null);
  const [addingParentId, setAddingParentId] = useState(null);
  const [newNodeName, setNewNodeName] = useState('');
  const [bindPanelOpen, setBindPanelOpen] = useState(false);
  const [bindNode, setBindNode] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerNode, setDrawerNode] = useState(null);
  const [drawerQuestions, setDrawerQuestions] = useState([]);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const addInputRef = useRef(null);

  const fetchTree = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getQuestionTypeTree();
      setTree(res.tree || []);
    } catch {
      message.error('加载题型数据失败');
      setTree([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTree();
  }, [fetchTree]);

  useEffect(() => {
    if (addingParentId !== null && addInputRef.current) addInputRef.current.focus();
  }, [addingParentId]);

  const handleToggle = (id) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandTo = (id) => {
    setExpanded((prev) => { const next = new Set(prev); next.add(id); return next; });
  };

  const handleAddChild = (parentId) => {
    setAddingParentId(parentId);
    setNewNodeName('');
    if (parentId) expandTo(parentId);
  };

  const handleAddRootNode = () => {
    setAddingParentId('__root__');
    setNewNodeName('');
  };

  const handleConfirmAdd = async () => {
    const name = newNodeName.trim();
    if (!name) { setAddingParentId(null); return; }
    const parentId = addingParentId === '__root__' ? '' : addingParentId;
    try {
      const newNode = await createQuestionTypeNode({ name, parentId: parentId || undefined });
      if (parentId) {
        setTree((prev) => insertChild(prev, parentId, { ...newNode, children: newNode.children || [] }));
        expandTo(parentId);
      } else {
        setTree((prev) => [...prev, { ...newNode, children: newNode.children || [] }]);
      }
      message.success('节点已添加');
    } catch (err) {
      message.error(err.response?.data?.error || '添加失败');
    }
    setAddingParentId(null);
    setNewNodeName('');
  };

  const handleStartEdit = (id) => setEditingId(id);

  const handleFinishEdit = async (id, newName) => {
    setEditingId(null);
    if (!newName) return;
    try {
      await updateQuestionTypeNode(id, { name: newName });
      setTree((prev) => updateNodeInTree(prev, id, { name: newName }));
    } catch (err) {
      message.error(err.response?.data?.error || '重命名失败');
    }
  };

  const handleDelete = (id, name) => {
    Modal.confirm({
      title: '确定删除？',
      content: `将删除节点「${name}」及其所有子节点，此操作不可恢复。`,
      okText: '删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        try {
          await deleteQuestionTypeNode(id);
          setTree((prev) => removeNodeFromTree(prev, id));
          message.success('已删除');
        } catch (err) {
          message.error(err.response?.data?.error || '删除失败');
        }
      },
    });
  };

  const handleBindQuestions = (node) => {
    setBindNode(node);
    setBindPanelOpen(true);
  };

  const handleNodeClick = useCallback((node) => {
    setDrawerNode(node);
    setDrawerOpen(true);
  }, []);

  const fetchDrawerQuestions = useCallback(async () => {
    if (!drawerNode) return;
    setDrawerLoading(true);
    try {
      const res = await listQuestions({ question_type_tag: drawerNode.id, page_size: 100 });
      setDrawerQuestions(res.questions || []);
    } catch {
      message.error('加载题目失败');
      setDrawerQuestions([]);
    } finally {
      setDrawerLoading(false);
    }
  }, [drawerNode]);

  useEffect(() => {
    if (drawerOpen && drawerNode) {
      fetchDrawerQuestions();
    }
  }, [drawerOpen, drawerNode, fetchDrawerQuestions]);

  const expandAll = () => {
    const allIds = new Set();
    const walk = (nodes) => {
      nodes.forEach((n) => {
        if (n.children?.length) { allIds.add(n.id); walk(n.children); }
      });
    };
    walk(tree);
    setExpanded(allIds);
  };

  const collapseAll = () => setExpanded(new Set());

  const handleCancelAdd = () => {
    setAddingParentId(null);
    setNewNodeName('');
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0 }}>题型管理</Title>
        <Space>
          <Button size="small" onClick={expandAll}>全部展开</Button>
          <Button size="small" onClick={collapseAll}>全部折叠</Button>
          <Segmented
            options={[{ label: '预览', value: false }, { label: '编辑', value: true }]}
            value={editMode}
            onChange={setEditMode}
          />
          <Button icon={<ReloadOutlined />} onClick={fetchTree}>刷新</Button>
        </Space>
      </div>

      <Card styles={{ body: { padding: '12px 16px' } }}>
        <Spin spinning={loading}>
          {tree.length === 0 && !loading ? (
            <Empty description="暂无题型节点，切换到编辑模式后点击下方添加" />
          ) : (
            <div className="knowledge-tree">
              {tree.map((node) => (
                <TreeNode
                  key={node.id}
                  node={node}
                  depth={0}
                  expanded={expanded}
                  onToggle={handleToggle}
                  editMode={editMode}
                  editingId={editingId}
                  onStartEdit={handleStartEdit}
                  onFinishEdit={handleFinishEdit}
                  onAddChild={handleAddChild}
                  onDelete={handleDelete}
                  onBindQuestions={handleBindQuestions}
                  onNodeClick={handleNodeClick}
                  addingParentId={addingParentId}
                  newNodeName={newNodeName}
                  onNewNodeNameChange={setNewNodeName}
                  onConfirmAdd={handleConfirmAdd}
                  onCancelAdd={handleCancelAdd}
                  addInputRef={addInputRef}
                />
              ))}
            </div>
          )}

          {editMode && addingParentId === '__root__' && (
            <div style={{ display: 'flex', alignItems: 'center', paddingLeft: 32, paddingTop: 4, paddingBottom: 4, minHeight: 36 }}>
              <Input
                ref={addInputRef}
                size="small"
                placeholder="输入节点名称，回车确认"
                value={newNodeName}
                onChange={(e) => setNewNodeName(e.target.value)}
                onBlur={handleConfirmAdd}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleConfirmAdd();
                  else if (e.key === 'Escape') handleCancelAdd();
                }}
                style={{ maxWidth: 400 }}
              />
            </div>
          )}

          {editMode && addingParentId === null && (
            <Button type="dashed" icon={<PlusOutlined />} onClick={handleAddRootNode} style={{ marginTop: 8 }} block>
              添加根节点
            </Button>
          )}
        </Spin>
      </Card>

      <QuestionSelectPanel
        open={bindPanelOpen}
        onClose={() => { setBindPanelOpen(false); setBindNode(null); }}
        nodeId={bindNode?.id}
        nodeName={bindNode?.name}
        onBound={fetchTree}
      />

      <Drawer
        title={`已绑定题目 - ${drawerNode?.name || ''}`}
        placement="right"
        width={560}
        open={drawerOpen}
        onClose={() => { setDrawerOpen(false); setDrawerNode(null); }}
        extra={
          <Button type="primary" size="small" onClick={() => { if (drawerNode) { handleBindQuestions(drawerNode); setDrawerOpen(false); } }}>绑定更多题目</Button>
        }
      >
        <Spin spinning={drawerLoading}>
          {drawerQuestions.length === 0 && !drawerLoading ? (
            <Empty description="该节点暂无绑定题目" />
          ) : (
            <Space direction="vertical" style={{ width: '100%' }} size={12}>
              {drawerQuestions.map((q) => (
                <QuestionCard key={q.id} question={q} status={q.status} showAnswer={false} showAnalysis={false} showDetailed={false} />
              ))}
            </Space>
          )}
        </Spin>
      </Drawer>
    </div>
  );
}

function KnowledgePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabFromUrl = searchParams.get('tab');
  const activeKey = tabFromUrl === 'questionTypes' ? 'questionTypes' : 'knowledge';

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0 }}>{activeKey === 'questionTypes' ? '题型管理' : '知识管理'}</Title>
      </div>
      <Tabs
        activeKey={activeKey}
        onChange={(key) => setSearchParams(key === 'questionTypes' ? { tab: 'questionTypes' } : {})}
        items={[
          { key: 'knowledge', label: '知识管理', children: <KnowledgeTreePanel /> },
          { key: 'questionTypes', label: '题型管理', children: <QuestionTypeTreePanel /> },
        ]}
      />
    </div>
  );
}

export default KnowledgePage;
