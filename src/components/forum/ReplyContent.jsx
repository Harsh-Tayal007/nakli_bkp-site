import React from "react";

/**
 * Rich text HTML renderer for Tiptap editor content
 * Colors aligned to Unizuya's dark charcoal theme
 * @param {object} param0
 * @param {string} param0.html
 * @param {string} [param0.className]
 * @returns {React.ReactElement}
 */
export function ReplyContent({ html, className = "" }) {
  if (!html) return null;

  return (
    <div className={`reply-rich-content ${className}`}>
      <style>{`
        .reply-rich-content {
          font-size: 0.875rem;
          line-height: 1.6;
          color: rgba(255,255,255,0.72);
          font-weight: 400;
        }
        .reply-rich-content p { margin: 0.2em 0; }
        .reply-rich-content p:first-child { margin-top: 0; }
        .reply-rich-content p:last-child { margin-bottom: 0; }
        .reply-rich-content h1,
        .reply-rich-content h2,
        .reply-rich-content h3 {
          font-weight: 700;
          color: rgba(255,255,255,0.9);
          margin: 0.5em 0 0.2em;
          line-height: 1.25;
        }
        .reply-rich-content h1 { font-size: 1.2em; }
        .reply-rich-content h2 { font-size: 1.1em; }
        .reply-rich-content h3 { font-size: 1em; }
        .reply-rich-content strong {
          font-weight: 600;
          color: rgba(255,255,255,0.88);
        }
        .reply-rich-content em { font-style: italic; }
        .reply-rich-content s {
          text-decoration: line-through;
          opacity: 0.45;
        }
        .reply-rich-content code {
          font-family: 'DM Mono', ui-monospace, monospace;
          font-size: 0.82em;
          background: rgba(255,255,255,0.05);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 3px;
          padding: 1px 5px;
          color: rgba(255,255,255,0.65);
        }
        .reply-rich-content pre {
          background: rgba(255,255,255,0.03);
          border: 1px solid rgba(255,255,255,0.06);
          border-radius: 6px;
          padding: 10px 12px;
          margin: 6px 0;
          overflow-x: auto;
        }
        .reply-rich-content pre code {
          background: none;
          border: none;
          padding: 0;
          color: rgba(255,255,255,0.6);
          font-size: 0.8em;
        }
        .reply-rich-content blockquote {
          border-left: 2px solid rgba(255,255,255,0.1);
          padding-left: 10px;
          margin: 4px 0;
          color: rgba(255,255,255,0.35);
          font-style: italic;
        }
        .reply-rich-content ul {
          list-style: disc;
          padding-left: 18px;
          margin: 3px 0;
        }
        .reply-rich-content ol {
          list-style: decimal;
          padding-left: 18px;
          margin: 3px 0;
        }
        .reply-rich-content li { margin: 1px 0; }
        .reply-rich-content a {
          color: rgba(255,255,255,0.55);
          text-decoration: underline;
          text-underline-offset: 2px;
          text-decoration-color: rgba(255,255,255,0.15);
          transition: color 0.12s;
        }
        .reply-rich-content a:hover {
          color: rgba(255,255,255,0.85);
          text-decoration-color: rgba(255,255,255,0.4);
        }
      `}</style>
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}

export default ReplyContent;