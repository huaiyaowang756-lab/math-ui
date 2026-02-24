import { Form, Select, Input } from 'antd';
import { useAllTagOptions } from '../hooks/useTags';
import KnowledgePointSelect from './KnowledgePointSelect';

/**
 * 题目扩展字段表单项组件。
 * 可用于上传预设、题目编辑等场景。
 *
 * @param {boolean} showDescription - 是否显示描述字段（预设不显示）
 * @param {boolean} showKnowledgePoints - 是否显示知识点字段
 * @param {string} prefix - Form.Item name 前缀（如 'presets.'），默认无
 */
export default function QuestionFieldsForm({
  showDescription = false,
  showKnowledgePoints = true,
  prefix = '',
}) {
  const { difficulty, category, region, scenario } = useAllTagOptions();

  const n = (name) => prefix ? `${prefix}${name}` : name;

  return (
    <>
      <Form.Item name={n('difficulty')} label="难度">
        <Select
          allowClear
          placeholder="选择难度"
          options={difficulty.options}
          loading={difficulty.loading}
          showSearch
        />
      </Form.Item>
      <Form.Item name={n('categories')} label="分类">
        <Select
          mode="multiple"
          allowClear
          placeholder="选择分类（可多选）"
          options={category.options}
          loading={category.loading}
          showSearch
        />
      </Form.Item>
      <Form.Item name={n('regions')} label="地区">
        <Select
          mode="multiple"
          allowClear
          placeholder="选择地区（可多选）"
          options={region.options}
          loading={region.loading}
          showSearch
        />
      </Form.Item>
      <Form.Item name={n('scenario')} label="场景">
        <Select
          allowClear
          placeholder="选择场景"
          options={scenario.options}
          loading={scenario.loading}
          showSearch
        />
      </Form.Item>
      {showKnowledgePoints && (
        <Form.Item name={n('knowledgePoints')} label="知识点">
          <KnowledgePointSelect placeholder="搜索并选择知识点（可多选）" />
        </Form.Item>
      )}
      {showDescription && (
        <Form.Item name={n('description')} label="题目描述">
          <Input.TextArea autoSize={{ minRows: 2, maxRows: 10 }} placeholder="题目的文字描述" />
        </Form.Item>
      )}
    </>
  );
}
