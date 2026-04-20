import katex from 'katex';
import 'katex/dist/katex.min.css';

/**
 * 渲染单个内容块：文本、LaTeX 公式或图片。
 */
function ContentBlock({ block, assetBaseUrl = '' }) {
  if (block.type === 'text') {
    const content = block.content ?? '';
    return (
      <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', tabSize: 8 }}>
        {content}
      </span>
    );
  }

  if (block.type === 'latex' && block.content) {
    try {
      const html = katex.renderToString(block.content, {
        throwOnError: false,
        displayMode: false,
        errorColor: '#cc0000',
        strict: false,
      });
      return (
        <span className="content-latex-wrap">
          <span className="content-latex" dangerouslySetInnerHTML={{ __html: html }} />
        </span>
      );
    } catch (e) {
      console.warn('[KaTeX] 渲染失败:', block.content?.slice(0, 80), e);
      return (
        <span className="content-latex content-latex-error" title={e?.message || ''}>
          {block.content}
        </span>
      );
    }
  }

  if (block.type === 'image' || block.type === 'svg') {
    const rawUrl = (block.url || '').trim();
    const src = rawUrl.startsWith('http://') || rawUrl.startsWith('https://')
      ? rawUrl
      : (assetBaseUrl ? `${assetBaseUrl}${rawUrl.replace(/^\/+/, '')}` : `/${rawUrl.replace(/^\/+/, '')}`);
    const ext = rawUrl.split('.').pop()?.toLowerCase();

    if (ext === 'wmf') {
      return (
        <span className="content-image content-wmf" title="公式图片">
          <span className="wmf-fallback">[公式]</span>
        </span>
      );
    }
    const width = block.width;
    const height = block.height;
    const style = {};
    if (typeof width === 'number' && width > 0) style.width = `${width}px`;
    if (typeof height === 'number' && height > 0) style.height = `${height}px`;
    return (
      <span className="content-image">
        <img src={src} alt="" className="inline-asset" style={Object.keys(style).length ? style : undefined} />
      </span>
    );
  }

  return null;
}

export default ContentBlock;
