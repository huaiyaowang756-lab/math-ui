import { useState, useEffect, useCallback } from 'react';
import { listTags } from '../api';

/**
 * 加载指定类型的标签列表，返回 { tags, options, loading, refresh }
 * options 格式: [{ value: 'name', label: 'name' }, ...]
 */
export function useTagOptions(tagType) {
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!tagType) return;
    setLoading(true);
    try {
      const res = await listTags(tagType);
      setTags(res.tags || []);
    } catch {
      setTags([]);
    } finally {
      setLoading(false);
    }
  }, [tagType]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const options = tags.map((t) => ({ value: t.name, label: t.name }));

  return { tags, options, loading, refresh };
}

/**
 * 同时加载多种标签类型。
 * 返回 { difficulty, category, region, scenario } 各含 { tags, options, loading }
 */
export function useAllTagOptions() {
  const difficulty = useTagOptions('difficulty');
  const category = useTagOptions('category');
  const region = useTagOptions('region');
  const scenario = useTagOptions('scenario');

  return { difficulty, category, region, scenario };
}
