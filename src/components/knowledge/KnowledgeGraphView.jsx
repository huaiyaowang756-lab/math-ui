import { useMemo, useEffect } from 'react';
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  MarkerType,
  Panel,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { Button } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';

const NODE_WIDTH = 160;
const NODE_HEIGHT = 40;
const CATEGORY_GAP = 80;
const NODE_GAP = 24;

/** 从树形 tree（含 children）递归收集所有知识节点并生成 ReactFlow 数据 */
function buildFlowData(tree) {
  const nodes = [];
  const edges = [];
  let x = 40;

  function walk(items) {
    (items || []).forEach((item) => {
      const list = item.nodes || [];
      let y = 40;
      list.forEach((n) => {
        const id = n.id;
        nodes.push({
          id,
          type: 'default',
          position: { x, y },
          data: { label: n.name, ...n },
        });
        (n.prerequisiteIds || []).forEach((fromId) => {
          edges.push({
            id: `${fromId}-${id}`,
            source: fromId,
            target: id,
            label: '前置',
            markerEnd: { type: MarkerType.ArrowClosed },
            type: 'smoothstep',
          });
        });
        y += NODE_HEIGHT + NODE_GAP;
      });
      x += NODE_WIDTH + CATEGORY_GAP;
      if (item.children?.length) walk(item.children);
    });
  }
  walk(tree);

  return { nodes, edges };
}

function KnowledgeGraphView({ tree, onRefresh }) {
  const { nodes: initialNodes, edges: initialEdges } = useMemo(() => buildFlowData(tree), [tree]);
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    const { nodes: nextNodes, edges: nextEdges } = buildFlowData(tree);
    setNodes(nextNodes);
    setEdges(nextEdges);
  }, [tree, setNodes, setEdges]);

  return (
    <div style={{ height: 560, border: '1px solid #e5e7eb', borderRadius: 8, overflow: 'hidden' }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        fitView
        attributionPosition="bottom-left"
      >
        <Background />
        <Controls />
        <MiniMap />
        <Panel position="top-right">
          <Button size="small" icon={<ReloadOutlined />} onClick={onRefresh}>
            刷新
          </Button>
        </Panel>
      </ReactFlow>
      <div style={{ padding: 8, background: '#fafafa', fontSize: 12, color: '#6b7280' }}>
        图节点：每个方框为知识节点，箭头表示「前置依赖」（从被依赖节点指向当前节点）。表格中可编辑节点与依赖。
      </div>
    </div>
  );
}

export default KnowledgeGraphView;
