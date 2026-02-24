import { useState } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { Layout, Menu, theme, ConfigProvider } from 'antd';
import {
  UploadOutlined, UnorderedListOutlined, BookOutlined, ApartmentOutlined, FileTextOutlined, TagsOutlined,
} from '@ant-design/icons';
import UploadPage from './pages/UploadPage';
import DocumentManagePage from './pages/DocumentManagePage';
import PreviewPage from './pages/PreviewPage';
import QuestionListPage from './pages/QuestionListPage';
import KnowledgePage from './pages/KnowledgePage';
import TagManagePage from './pages/TagManagePage';
import './App.css';

const { Header, Sider, Content } = Layout;

function AppContent() {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  const menuItems = [
    { key: '/questions', icon: <UnorderedListOutlined />, label: <Link to="/questions">题目管理</Link> },
    { key: '/documents', icon: <FileTextOutlined />, label: <Link to="/documents">试卷管理</Link> },
    { key: '/tags', icon: <TagsOutlined />, label: <Link to="/tags">标签管理</Link> },
    { key: '/knowledge', icon: <ApartmentOutlined />, label: <Link to="/knowledge">知识管理</Link> },
    { key: '/upload', icon: <UploadOutlined />, label: <Link to="/upload">导入试题</Link> },
  ];

  // 当前选中的菜单项
  const selectedKey = location.pathname.startsWith('/questions')
    ? '/questions'
    : location.pathname.startsWith('/documents')
    ? '/documents'
    : location.pathname.startsWith('/tags')
    ? '/tags'
    : location.pathname.startsWith('/knowledge')
    ? '/knowledge'
    : location.pathname.startsWith('/upload')
    ? '/upload'
    : location.pathname.startsWith('/preview')
    ? '/upload'
    : location.pathname;

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        theme="light"
        style={{
          borderRight: '1px solid #f0f0f0',
        }}
      >
        <div className="logo">
          <BookOutlined style={{ fontSize: 20, color: '#4f46e5' }} />
          {!collapsed && <span className="logo-text">数学题库</span>}
        </div>
        <Menu
          mode="inline"
          selectedKeys={[selectedKey]}
          items={menuItems}
          style={{ borderRight: 0 }}
        />
      </Sider>
      <Layout>
        <Header className="app-header">
          <span className="header-title">数学题目后台管理系统</span>
        </Header>
        <Content className="app-content">
          <Routes>
            <Route path="/" element={<Navigate to="/questions" replace />} />
            <Route path="/upload" element={<UploadPage />} />
            <Route path="/preview" element={<PreviewPage />} />
            <Route path="/questions" element={<QuestionListPage />} />
            <Route path="/documents" element={<DocumentManagePage />} />
            <Route path="/tags" element={<TagManagePage />} />
            <Route path="/knowledge" element={<KnowledgePage />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
}

function App() {
  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: '#4f46e5',
          borderRadius: 8,
        },
      }}
    >
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </ConfigProvider>
  );
}

export default App;
