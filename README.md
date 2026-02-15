# math-ui

数学题目后台管理前端，基于 React + Vite + Ant Design。

## 快速开始

```bash
# 安装依赖
npm install

# 启动开发服务器（自动代理到后端 8000 端口）
npm run dev
```

访问 http://localhost:3000

## 功能

- **上传试卷**：拖拽上传 .docx 文件，自动解析题目
- **预览确认**：解析后预览题目内容，确认后保存到数据库
- **题目管理**：浏览、筛选、删除已保存的题目

## 技术栈

- React 19
- Vite 7
- Ant Design 5
- React Router 7
- Axios
- KaTeX（LaTeX 公式渲染）
