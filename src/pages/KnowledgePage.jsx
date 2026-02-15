import { useState, useEffect, useCallback } from 'react';
import { Tabs, Spin, message, Segmented } from 'antd';
import { getKnowledgeTree } from '../api';
import KnowledgeTableView from '../components/knowledge/KnowledgeTableView';
import KnowledgeGraphView from '../components/knowledge/KnowledgeGraphView';

function KnowledgePage() {
  const [tree, setTree] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'graph'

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

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>知识管理</h2>
        <Segmented
          options={[
            { label: '表格', value: 'table' },
            { label: '图节点', value: 'graph' },
          ]}
          value={viewMode}
          onChange={setViewMode}
        />
      </div>
      <Spin spinning={loading}>
        {viewMode === 'table' && <KnowledgeTableView tree={tree} onRefresh={fetchTree} />}
        {viewMode === 'graph' && <KnowledgeGraphView tree={tree} onRefresh={fetchTree} />}
      </Spin>
    </div>
  );
}

export default KnowledgePage;
