import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Select, Spin } from 'antd';
import { searchKnowledgeNodes, batchGetKnowledgeNodes } from '../api';

/**
 * 知识点绑定选择器：绑定知识管理中的叶子节点，支持多选 + 模糊搜索。
 * 只有叶子节点（无子节点）可被选择。
 *
 * value / onChange 传递的是节点 ID 数组。
 * 显示时会展示节点名称（含祖先路径提示）。
 *
 * @param {string[]} value - 已选中的节点 ID 列表
 * @param {function} onChange - (ids: string[]) => void
 * @param {string} placeholder
 * @param {string} size - 'small' | 'middle' | 'large'
 * @param {object} style
 */
export default function KnowledgePointSelect({
  value = [],
  onChange,
  placeholder = '搜索并选择知识点（仅叶子节点）',
  size,
  style,
  ...rest
}) {
  const [options, setOptions] = useState([]);
  const [fetching, setFetching] = useState(false);
  const [resolvedMap, setResolvedMap] = useState({});
  const fetchIdRef = useRef(0);
  const initialResolved = useRef(false);

  // 初始化：将已有 value 中的 ID 解析为 name + path
  useEffect(() => {
    if (initialResolved.current) return;
    if (!value || value.length === 0) {
      initialResolved.current = true;
      return;
    }
    // 过滤出像 MongoDB ObjectId 的值（24位hex）
    const idsToResolve = value.filter((v) => /^[0-9a-f]{24}$/i.test(v));
    if (idsToResolve.length === 0) {
      initialResolved.current = true;
      return;
    }
    initialResolved.current = true;
    batchGetKnowledgeNodes(idsToResolve)
      .then((res) => {
        const map = {};
        (res.nodes || []).forEach((n) => {
          map[n.id] = n;
        });
        setResolvedMap((prev) => ({ ...prev, ...map }));
      })
      .catch(() => {});
  }, [value]);

  // 搜索节点
  const handleSearch = useCallback(async (searchText) => {
    fetchIdRef.current += 1;
    const id = fetchIdRef.current;
    setFetching(true);
    try {
      const res = await searchKnowledgeNodes(searchText, 50);
      if (id !== fetchIdRef.current) return; // 忽略过期请求
      const nodes = res.nodes || [];
      // 更新解析映射
      const newMap = {};
      nodes.forEach((n) => { newMap[n.id] = n; });
      setResolvedMap((prev) => ({ ...prev, ...newMap }));
      setOptions(nodes.map((n) => ({
        value: n.id,
        label: n.path || n.name,
        name: n.name,
      })));
    } catch {
      setOptions([]);
    } finally {
      if (id === fetchIdRef.current) setFetching(false);
    }
  }, []);

  // 初次聚焦时加载默认列表
  const handleFocus = useCallback(() => {
    if (options.length === 0) {
      handleSearch('');
    }
  }, [options.length, handleSearch]);

  // 构建已选项的显示标签
  const selectedOptions = useMemo(() => {
    return (value || []).map((id) => {
      const resolved = resolvedMap[id];
      if (resolved) {
        return { value: id, label: resolved.name };
      }
      return { value: id, label: id };
    });
  }, [value, resolvedMap]);

  return (
    <Select
      mode="multiple"
      allowClear
      showSearch
      filterOption={false}
      placeholder={placeholder}
      value={selectedOptions}
      onChange={(selected) => {
        const ids = (selected || []).map((s) => (typeof s === 'string' ? s : s.value));
        onChange?.(ids);
      }}
      onSearch={handleSearch}
      onFocus={handleFocus}
      notFoundContent={fetching ? <Spin size="small" /> : '无匹配知识点'}
      options={options}
      labelInValue
      optionFilterProp="name"
      size={size}
      style={style}
      {...rest}
    />
  );
}
