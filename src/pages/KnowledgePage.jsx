import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Typography, Spin, message, Button, Space, Input, Empty, Dropdown,
  Modal, Segmented, Card, Tabs, Drawer, Checkbox, Upload,
} from 'antd';
import {
  PlusOutlined, EditOutlined, DeleteOutlined, ReloadOutlined,
  MoreOutlined, PlusCircleFilled, MinusCircleFilled, LinkOutlined, DownloadOutlined,
} from '@ant-design/icons';
import {
  getKnowledgeTree, createKnowledgeNode, updateKnowledgeNode, deleteKnowledgeNode,
  sortKnowledgeNodes,
  getQuestionTypeTree, createQuestionTypeNode, updateQuestionTypeNode, deleteQuestionTypeNode,
  listQuestions,
} from '../api';
import QuestionSelectPanel from '../components/QuestionSelectPanel';
import QuestionCard from '../components/QuestionCard';

const { Title } = Typography;
const { TextArea } = Input;

function normalizeImportKnowledgeNodes(input) {
  const source = Array.isArray(input) ? input : [input];
  const walk = (node) => {
    if (!node || typeof node !== 'object') return null;
    const name = String(node.title || node.name || '').trim();
    if (!name) return null;
    const children = Array.isArray(node.children)
      ? node.children.map(walk).filter(Boolean)
      : [];
    return {
      name,
      node_id: node.id === undefined || node.id === null ? '' : String(node.id),
      children,
    };
  };
  return source.map(walk).filter(Boolean);
}

async function readJsonFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('读取文件失败'));
    reader.readAsText(file, 'utf-8');
  });
}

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
  onImportJson,
  onExportJson,
  onBindQuestions,
  onNodeClick,
  addingParentId,
  newNodeName,
  onNewNodeNameChange,
  onConfirmAdd,
  onCancelAdd,
  addInputRef,
  selectedIds = new Set(),
  onSelectNode = null,
  dragNodeId = null,
  dropHint = null,
  onStartDrag = null,
  onEndDrag = null,
  onDropToNode = null,
  onDragOverNode = null,
  parentId = '',
  siblingIndex = 0,
  activeParentHighlightId = '',
}) {
  const [editName, setEditName] = useState(node.name);
  const inputRef = useRef(null);
  const hasChildren = (node.children || []).length > 0;
  const isExpanded = expanded.has(node.id);
  const isEditing = editingId === node.id;
  const isSelected = selectedIds.has(node.id);
  const isDragSource = dragNodeId === node.id;
  const showBeforeLine = dropHint?.mode === 'before' && dropHint?.targetId === node.id;
  const showAfterLine = dropHint?.mode === 'after' && dropHint?.targetId === node.id;
  const showInsideLine = dropHint?.mode === 'inside' && dropHint?.targetId === node.id;
  const isActiveParent = activeParentHighlightId && activeParentHighlightId === node.id;
  const canDrag = editMode && !isEditing && typeof onStartDrag === 'function';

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
        ...(onImportJson
          ? [{ key: 'import-json', icon: <PlusOutlined />, label: '导入 JSON', onClick: () => onImportJson(node) }]
          : []),
        ...(onExportJson
          ? [{ key: 'export-json', icon: <DownloadOutlined />, label: '导出 JSON', onClick: () => onExportJson(node) }]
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
      {showBeforeLine && (
        <div style={{ marginLeft: depth * 24 + 32, marginRight: 8, height: 2, background: '#312e81', borderRadius: 2 }} />
      )}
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
          cursor: canDrag ? 'grab' : 'pointer',
          transition: 'background 0.15s',
          userSelect: 'none',
          background: isActiveParent ? '#e0e7ff' : (isDragSource ? '#f3f4f6' : 'transparent'),
          border: isActiveParent ? '1px solid #6366f1' : '1px solid transparent',
        }}
        onDoubleClick={handleDoubleClick}
        onClick={() => { if (onNodeClick && !isEditing) onNodeClick(node); }}
        draggable={canDrag}
        onDragStart={(e) => {
          if (!canDrag) return;
          e.stopPropagation();
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', node.id);
          onStartDrag(node.id);
        }}
        onDragEnd={() => {
          if (onEndDrag) onEndDrag();
        }}
        onDragOver={(e) => {
          if (!editMode || !dragNodeId || dragNodeId === node.id) return;
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = 'move';
          if (onDragOverNode) {
            const rect = e.currentTarget.getBoundingClientRect();
            const y = e.clientY - rect.top;
            let mode = 'inside';
            if (y < rect.height * 0.3) mode = 'before';
            else if (y > rect.height * 0.7) mode = 'after';
            onDragOverNode({
              targetId: node.id,
              targetParentId: parentId,
              siblingIndex,
              mode,
            });
          }
        }}
        onDrop={(e) => {
          if (!editMode) return;
          e.preventDefault();
          e.stopPropagation();
          if (onDropToNode) onDropToNode();
        }}
      >
        {editMode && (
          <span style={{ marginRight: 6 }}>
            <Checkbox
              checked={isSelected}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => {
                if (onSelectNode) onSelectNode(node.id, e.target.checked);
              }}
            />
          </span>
        )}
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

      {showInsideLine && (
        <div style={{ marginLeft: (depth + 1) * 24 + 32, marginRight: 8, marginTop: 2, marginBottom: 2, height: 2, background: '#312e81', borderRadius: 2 }} />
      )}
      {/* 子节点 */}
      {isExpanded && (node.children || []).length > 0 && (
        <div>
          {(node.children || []).map((child, index) => (
            <TreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              parentId={node.id}
              siblingIndex={index}
              expanded={expanded}
              onToggle={onToggle}
              editMode={editMode}
              editingId={editingId}
              onStartEdit={onStartEdit}
              onFinishEdit={onFinishEdit}
              onAddChild={onAddChild}
              onDelete={onDelete}
              onImportJson={onImportJson}
              onExportJson={onExportJson}
              onBindQuestions={onBindQuestions}
              onNodeClick={onNodeClick}
              addingParentId={addingParentId}
              newNodeName={newNodeName}
              onNewNodeNameChange={onNewNodeNameChange}
              onConfirmAdd={onConfirmAdd}
              onCancelAdd={onCancelAdd}
              addInputRef={addInputRef}
              selectedIds={selectedIds}
              onSelectNode={onSelectNode}
              dragNodeId={dragNodeId}
              dropHint={dropHint}
              onStartDrag={onStartDrag}
              onEndDrag={onEndDrag}
              onDropToNode={onDropToNode}
              onDragOverNode={onDragOverNode}
              activeParentHighlightId={activeParentHighlightId}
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
      {showAfterLine && (
        <div style={{ marginLeft: depth * 24 + 32, marginRight: 8, height: 2, background: '#312e81', borderRadius: 2 }} />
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
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importing, setImporting] = useState(false);
  const [importTargetNode, setImportTargetNode] = useState(null);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [dragNodeId, setDragNodeId] = useState(null);
  const [dropHint, setDropHint] = useState(null);
  const activeParentHighlightId = useMemo(() => {
    if (!dropHint || dropHint.mode === 'root') return '';
    if (dropHint.mode === 'inside') return dropHint.targetId || '';
    return dropHint.targetParentId || '';
  }, [dropHint]);

  const fetchTree = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getKnowledgeTree();
      setTree(res.tree || []);
      setSelectedIds(new Set());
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
          await fetchTree();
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

  const handleSelectNode = (id, checked) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const collectDeleteTargets = useCallback((nodes, hasSelectedAncestor = false) => {
    const targets = [];
    nodes.forEach((node) => {
      const isSelected = selectedIds.has(node.id);
      if (isSelected && !hasSelectedAncestor) {
        targets.push(node.id);
      }
      if (node.children?.length) {
        targets.push(...collectDeleteTargets(node.children, hasSelectedAncestor || isSelected));
      }
    });
    return targets;
  }, [selectedIds]);

  const handleBatchDelete = () => {
    const ids = collectDeleteTargets(tree, false);
    if (!ids.length) {
      message.warning('请先勾选要删除的节点');
      return;
    }
    Modal.confirm({
      title: '批量删除节点',
      content: `将删除已勾选节点（自动去重父子）共 ${ids.length} 个，且会级联删除其子节点，是否继续？`,
      okText: '批量删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        try {
          for (let i = 0; i < ids.length; i += 1) {
            await deleteKnowledgeNode(ids[i]);
          }
          await fetchTree();
          message.success(`已删除 ${ids.length} 个节点`);
        } catch (err) {
          message.error(err.response?.data?.error || '批量删除失败');
        }
      },
    });
  };

  const findNodeById = useCallback((nodes, id) => {
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      if (node.id === id) return node;
      if (node.children?.length) {
        const found = findNodeById(node.children, id);
        if (found) return found;
      }
    }
    return null;
  }, []);

  const getChildrenByParentId = useCallback((nodes, parentId) => {
    if (!parentId) return nodes;
    const parentNode = findNodeById(nodes, parentId);
    return parentNode?.children || [];
  }, [findNodeById]);

  const collectSubtreeIds = useCallback((node, acc = new Set()) => {
    if (!node) return acc;
    acc.add(node.id);
    (node.children || []).forEach((child) => collectSubtreeIds(child, acc));
    return acc;
  }, []);

  const handleDropToNode = async () => {
    if (!dragNodeId || !dropHint) return;
    const draggedNode = findNodeById(tree, dragNodeId);
    if (!draggedNode) return;
    const oldParentId = draggedNode.parentId || '';
    const oldSiblings = getChildrenByParentId(tree, oldParentId);
    const oldIndex = oldSiblings.findIndex((n) => n.id === dragNodeId);

    let newParentId = '';
    let newIndex = 0;
    if (dropHint.mode === 'inside') {
      const targetNode = findNodeById(tree, dropHint.targetId);
      if (!targetNode) return;
      newParentId = targetNode.id;
      newIndex = (targetNode.children || []).length;
    } else {
      newParentId = dropHint.targetParentId || '';
      newIndex = dropHint.siblingIndex + (dropHint.mode === 'after' ? 1 : 0);
    }

    const subtreeIds = collectSubtreeIds(draggedNode);
    if (newParentId && subtreeIds.has(newParentId)) {
      message.warning('不能拖拽到自身或子孙节点下');
      setDragNodeId(null);
      setDropHint(null);
      return;
    }

    const oldSiblingIds = oldSiblings.map((n) => n.id).filter((id) => id !== dragNodeId);
    let newSiblingIds;
    if (oldParentId === newParentId) {
      const merged = [...oldSiblingIds];
      const adjustedIndex = newIndex > oldIndex ? newIndex - 1 : newIndex;
      const boundedIndex = Math.max(0, Math.min(adjustedIndex, merged.length));
      merged.splice(boundedIndex, 0, dragNodeId);
      newSiblingIds = merged;
    } else {
      newSiblingIds = getChildrenByParentId(tree, newParentId).map((n) => n.id).filter((id) => id !== dragNodeId);
      const boundedIndex = Math.max(0, Math.min(newIndex, newSiblingIds.length));
      newSiblingIds.splice(boundedIndex, 0, dragNodeId);
    }

    try {
      await updateKnowledgeNode(dragNodeId, { parentId: newParentId || '' });
      if (oldParentId !== newParentId && oldSiblingIds.length) {
        await sortKnowledgeNodes(oldSiblingIds);
      }
      if (newSiblingIds.length) {
        await sortKnowledgeNodes(newSiblingIds);
      }
      await fetchTree();
      if (newParentId) expandTo(newParentId);
      message.success('节点已移动');
    } catch (err) {
      message.error(err.response?.data?.error || '拖拽移动失败');
    } finally {
      setDragNodeId(null);
      setDropHint(null);
    }
  };

  const handleDropToRoot = async () => {
    if (!dragNodeId) return;
    try {
      await updateKnowledgeNode(dragNodeId, { parentId: '' });
      await fetchTree();
      message.success('节点已移动到根级');
    } catch (err) {
      message.error(err.response?.data?.error || '拖拽移动失败');
    } finally {
      setDragNodeId(null);
      setDropHint(null);
    }
  };

  const createImportedNodes = useCallback(async (nodes, parentId = '') => {
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      const created = await createKnowledgeNode({
        name: node.name,
        node_id: node.node_id,
        order: i,
        parentId: parentId || undefined,
      });
      if (node.children?.length) {
        await createImportedNodes(node.children, created.id);
      }
    }
  }, []);

  const handleImportJson = async () => {
    let parsed;
    try {
      parsed = JSON.parse(importText);
    } catch {
      message.error('JSON 格式无效');
      return;
    }

    const normalized = normalizeImportKnowledgeNodes(parsed);
    if (!normalized.length) {
      message.error('未找到可导入的知识节点，请确认包含 title 字段');
      return;
    }

    setImporting(true);
    try {
      const targetParentId = importTargetNode?.id || '';
      await createImportedNodes(normalized, targetParentId);
      await fetchTree();
      if (targetParentId) expandTo(targetParentId);
      setImportOpen(false);
      setImportText('');
      setImportTargetNode(null);
      message.success(`导入成功，共导入 ${normalized.length} 个节点`);
    } catch (err) {
      message.error(err.response?.data?.error || '导入失败');
    } finally {
      setImporting(false);
    }
  };

  const handleImportToNode = (node) => {
    setImportTargetNode(node);
    setImportOpen(true);
  };

  const findNodeByIdForExport = useCallback((nodes, id) => {
    for (let i = 0; i < nodes.length; i += 1) {
      const n = nodes[i];
      if (n.id === id) return n;
      if (n.children?.length) {
        const found = findNodeByIdForExport(n.children, id);
        if (found) return found;
      }
    }
    return null;
  }, []);

  const toExportNode = (node) => ({
    id: node.node_id || node.id,
    title: node.name,
    children: (node.children || []).map(toExportNode),
  });

  const handleExportJson = (node) => {
    const source = findNodeByIdForExport(tree, node.id) || node;
    const jsonText = JSON.stringify(toExportNode(source), null, 2);
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${source.name || 'knowledge'}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    message.success('导出成功');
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
          {editMode && (
            <Button onClick={() => { setImportTargetNode(null); setImportOpen(true); }}>
              导入 JSON
            </Button>
          )}
          {editMode && (
            <Button danger onClick={handleBatchDelete}>
              批量删除
            </Button>
          )}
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
            <div
              className="knowledge-tree"
            >
              {editMode && (
                <div
                  style={{
                    border: dropHint?.mode === 'root' ? '1px dashed #6366f1' : '1px dashed #d1d5db',
                    background: dropHint?.mode === 'root' ? '#eef2ff' : '#fafafa',
                    borderRadius: 6,
                    color: '#6b7280',
                    padding: '8px 12px',
                    marginBottom: 8,
                    fontSize: 12,
                  }}
                  onDragOver={(e) => {
                    if (!editMode || !dragNodeId) return;
                    e.preventDefault();
                    e.stopPropagation();
                    setDropHint({ mode: 'root', targetId: '__root__' });
                  }}
                  onDrop={(e) => {
                    if (!editMode) return;
                    e.preventDefault();
                    e.stopPropagation();
                    handleDropToRoot();
                  }}
                >
                  拖拽到这里可变成根节点
                </div>
              )}
              {editMode && dropHint?.mode === 'root' && (
                <div
                  style={{
                    height: 2,
                    background: '#312e81',
                    marginBottom: 8,
                  }}
                />
              )}
              {tree.map((node, index) => (
                <TreeNode
                  key={node.id}
                  node={node}
                  depth={0}
                  parentId=""
                  siblingIndex={index}
                  expanded={expanded}
                  onToggle={handleToggle}
                  editMode={editMode}
                  editingId={editingId}
                  onStartEdit={handleStartEdit}
                  onFinishEdit={handleFinishEdit}
                  onAddChild={handleAddChild}
                  onDelete={handleDelete}
                  onImportJson={handleImportToNode}
                  onExportJson={handleExportJson}
                  addingParentId={addingParentId}
                  newNodeName={newNodeName}
                  onNewNodeNameChange={setNewNodeName}
                  onConfirmAdd={handleConfirmAdd}
                  onCancelAdd={handleCancelAdd}
                  addInputRef={addInputRef}
                  selectedIds={selectedIds}
                  onSelectNode={handleSelectNode}
                  dragNodeId={dragNodeId}
                  dropHint={dropHint}
                  onStartDrag={(id) => {
                    setDragNodeId(id);
                    setDropHint(null);
                  }}
                  onEndDrag={() => {
                    setDragNodeId(null);
                    setDropHint(null);
                  }}
                  onDropToNode={handleDropToNode}
                  onDragOverNode={(hint) => setDropHint(hint)}
                  activeParentHighlightId={activeParentHighlightId}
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

      <Modal
        title={importTargetNode ? `导入 JSON 到「${importTargetNode.name}」` : '导入知识树 JSON'}
        open={importOpen}
        confirmLoading={importing}
        onOk={handleImportJson}
        onCancel={() => { if (!importing) { setImportOpen(false); setImportTargetNode(null); } }}
        okText="开始导入"
        cancelText="取消"
        width={760}
      >
        <Space direction="vertical" style={{ width: '100%' }} size={8}>
          <div style={{ color: '#4b5563' }}>
            支持直接粘贴 JSON。映射规则：节点 `title` 作为名称，节点 `id` 写入 `node_id`。
            {importTargetNode ? ` 当前将导入到节点「${importTargetNode.name}」下。` : ' 当前将导入为根节点。'}
          </div>
          <TextArea
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="请粘贴知识树 JSON"
            autoSize={{ minRows: 12, maxRows: 20 }}
          />
          <Upload
            accept=".json,application/json"
            beforeUpload={async (file) => {
              try {
                const text = await readJsonFileAsText(file);
                JSON.parse(text);
                setImportText(text);
                message.success(`已读取文件：${file.name}`);
              } catch {
                message.error('文件不是有效 JSON');
              }
              return false;
            }}
            showUploadList={false}
            maxCount={1}
          >
            <Button>选择 JSON 文件</Button>
          </Upload>
        </Space>
      </Modal>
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
