import React, { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { createPortal } from "react-dom";
import {
  Bold, Italic, Strikethrough,
  Heading1, Heading2, Heading3,
  Code, List, ListOrdered, Quote, Link as LinkIcon, X,
  Undo, Redo,
} from "lucide-react";

/* ─── Link Modal ─────────────────────────────────────────────── */
function LinkModal({ onInsert, onClose, initialText }) {
  const [text, setText] = useState(initialText || "");
  const [url, setUrl]   = useState("");
  const handleSave = () => {
    if (!url.trim()) return;
    onInsert(text.trim(), url.trim());
    onClose();
  };
  return createPortal(
    <div
      style={{ position:"fixed", inset:0, zIndex:9999, display:"flex", alignItems:"center", justifyContent:"center", backgroundColor:"rgba(0,0,0,0.8)", backdropFilter:"blur(4px)", animation:"ttFadeIn 0.15s ease" }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <style>{`
        @keyframes ttFadeIn{from{opacity:0}to{opacity:1}}
        @keyframes ttSlideUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        @keyframes ttTipIn{from{opacity:0;transform:translateX(-50%) translateY(calc(-100% + 4px))}to{opacity:1;transform:translateX(-50%) translateY(-100%)}}
      `}</style>
      <div style={{ background:"#111113", border:"1px solid rgba(255,255,255,0.08)", borderRadius:14, padding:20, width:320, boxShadow:"0 20px 60px rgba(0,0,0,0.8)", animation:"ttSlideUp 0.18s ease" }}>
        <div style={{ display:"flex", alignItems:"center", justifySpaceBetween: "space-between", marginBottom:16 }} className="flex justify-between items-center">
          <span style={{ fontSize:14, fontWeight:700, color:"#fff" }} className="font-heading uppercase tracking-wide">Add Link</span>
          <button onClick={onClose} style={{ background:"none", border:"none", cursor:"pointer", color:"#52525b", padding:4, borderRadius:6, display:"flex", alignItems:"center" }} className="hover:text-zinc-200"><X size={16} /></button>
        </div>
        <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
          <div>
            <label style={{ fontSize:11, color:"#71717a", display:"block", marginBottom:4 }} className="font-mono uppercase tracking-wider">Text</label>
            <input autoFocus value={text} onChange={e => setText(e.target.value)} placeholder="Link text (optional)" className="gal-input" autoComplete="off" data-form-type="other" />
          </div>
          <div>
            <label style={{ fontSize:11, color:"#71717a", display:"block", marginBottom:4 }} className="font-mono uppercase tracking-wider">URL <span style={{ color:"#ef4444" }}>*</span></label>
            <input value={url} onChange={e => setUrl(e.target.value)} onKeyDown={e => e.key === "Enter" && handleSave()} placeholder="https://..." className="gal-input" autoComplete="off" inputMode="url" data-form-type="other" />
          </div>
        </div>
        <div style={{ display:"flex", gap:8, justifyContent:"flex-end", marginTop:16 }}>
          <button onClick={onClose} style={{ padding:"6px 14px", fontSize:12, borderRadius:8, cursor:"pointer", border:"1px solid rgba(255,255,255,0.1)", background:"none", color:"#a1a1aa" }} className="hover:text-zinc-200">Cancel</button>
          <button onClick={handleSave} disabled={!url.trim()} style={{ padding:"6px 14px", fontSize:12, borderRadius:8, cursor:"pointer", border:"none", background:"#E11D48", color:"#fff", fontWeight:600 }} className="disabled:opacity-40 disabled:cursor-not-allowed">Save</button>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ─── Portal Tooltip ─────────────────────────────────────────── */
function Tooltip({ label, targetRef, visible }) {
  const [pos, setPos] = useState({ x:0, y:0 });
  useEffect(() => {
    if (visible && targetRef.current) {
      const r = targetRef.current.getBoundingClientRect();
      setPos({ x: r.left + r.width / 2, y: r.top - 8 });
    }
  }, [visible, targetRef]);
  if (!visible) return null;
  return createPortal(
    <div style={{ position:"fixed", left:pos.x, top:pos.y, transform:"translateX(-50%) translateY(-100%)", zIndex:99999, pointerEvents:"none", animation:"ttTipIn 0.12s ease forwards" }}>
      <div style={{ background:"rgba(17,17,19,0.96)", backdropFilter:"blur(10px)", border:"1px solid rgba(255,255,255,0.1)", borderRadius:8, padding:"4px 10px", fontSize:10, fontFamily:"'DM Mono', monospace", fontWeight:500, color:"#e4e4e7", letterSpacing:"0.05em", textTransform:"uppercase", boxShadow:"0 6px 20px rgba(0,0,0,0.6)", whiteSpace:"nowrap", marginBottom:6 }}>{label}</div>
      <div style={{ position:"absolute", bottom:2, left:"50%", transform:"translateX(-50%) rotate(45deg)", width:6, height:6, background:"rgba(17,17,19,0.96)", border:"1px solid rgba(255,255,255,0.1)", borderTop:"none", borderLeft:"none" }} />
    </div>,
    document.body
  );
}

/* ─── Toolbar Button ─────────────────────────────────────────── */
function ToolbarBtn({ onClick, title, children, active }) {
  const [hovered, setHovered] = useState(false);
  const btnRef = useRef(null);
  return (
    <>
      <button ref={btnRef} type="button"
        onMouseDown={e => { e.preventDefault(); onClick(); }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{ display:"flex", alignItems:"center", justifyContent:"center", width:28, height:28, borderRadius:6, border:"none", flexShrink:0, background:active?"rgba(225,29,72,0.18)":hovered?"rgba(255,255,255,0.06)":"none", color:active?"#E11D48":hovered?"#e4e4e7":"#71717a", cursor:"pointer", transition:"background 0.1s, color 0.1s" }}
      >{children}</button>
      <Tooltip label={title} targetRef={btnRef} visible={hovered} />
    </>
  );
}

function Divider() {
  return <div style={{ width:1, height:16, background:"rgba(255,255,255,0.06)", margin:"0 3px", flexShrink:0 }} />;
}

/* ─── Toolbar ────────────────────────────────────────────────── */
function Toolbar({ editor, onOpenLink }) {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:2, padding:"5px 8px", borderBottom:"1px solid rgba(255,255,255,0.06)", flexWrap:"wrap", background:"rgba(255,255,255,0.01)" }}>
      <ToolbarBtn title="Bold"          active={editor.isActive("bold")}          onClick={() => editor.chain().focus().toggleBold().run()}><Bold size={13} /></ToolbarBtn>
      <ToolbarBtn title="Italic"        active={editor.isActive("italic")}        onClick={() => editor.chain().focus().toggleItalic().run()}><Italic size={13} /></ToolbarBtn>
      <ToolbarBtn title="Strikethrough" active={editor.isActive("strike")}        onClick={() => editor.chain().focus().toggleStrike().run()}><Strikethrough size={13} /></ToolbarBtn>
      <Divider />
      <ToolbarBtn title="Heading 1"     active={editor.isActive("heading",{level:1})} onClick={() => editor.chain().focus().toggleHeading({level:1}).run()}><Heading1 size={13} /></ToolbarBtn>
      <ToolbarBtn title="Heading 2"     active={editor.isActive("heading",{level:2})} onClick={() => editor.chain().focus().toggleHeading({level:2}).run()}><Heading2 size={13} /></ToolbarBtn>
      <ToolbarBtn title="Heading 3"     active={editor.isActive("heading",{level:3})} onClick={() => editor.chain().focus().toggleHeading({level:3}).run()}><Heading3 size={13} /></ToolbarBtn>
      <Divider />
      <ToolbarBtn title="Code"          active={editor.isActive("code")}          onClick={() => editor.chain().focus().toggleCode().run()}><Code size={13} /></ToolbarBtn>
      <Divider />
      <ToolbarBtn title="Bullet list"   active={editor.isActive("bulletList")}    onClick={() => editor.chain().focus().toggleBulletList().run()}><List size={13} /></ToolbarBtn>
      <ToolbarBtn title="Numbered list" active={editor.isActive("orderedList")}   onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered size={13} /></ToolbarBtn>
      <Divider />
      <ToolbarBtn title="Blockquote"    active={editor.isActive("blockquote")}    onClick={() => editor.chain().focus().toggleBlockquote().run()}><Quote size={13} /></ToolbarBtn>
      <Divider />
      <ToolbarBtn title="Insert link"   active={editor.isActive("link")}          onClick={onOpenLink}><LinkIcon size={13} /></ToolbarBtn>
      <Divider />
      <ToolbarBtn title="Undo" onClick={() => editor.chain().focus().undo().run()}><Undo size={13} /></ToolbarBtn>
      <ToolbarBtn title="Redo" onClick={() => editor.chain().focus().redo().run()}><Redo size={13} /></ToolbarBtn>
    </div>
  );
}

/* ─── Main Editor ────────────────────────────────────────────── */
export default function TiptapEditor({ content, onChange, onSubmit, placeholder, autoFocus, collapsibleToolbar = false, borderless = false }) {
  const [linkModal, setLinkModal]     = useState(false);
  const [selectedText, setSelectedText] = useState("");
  const [toolbarOpen, setToolbarOpen] = useState(!collapsibleToolbar);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading:{levels:[1,2,3]}, code:{}, codeBlock:{}, blockquote:{}, bulletList:{}, orderedList:{}, bold:{}, italic:{}, strike:{} }),
      Link.configure({ openOnClick:false, HTMLAttributes:{ class:"text-rose-400 underline decoration-rose-500/30 underline-offset-2 hover:text-rose-300" } }),
      Placeholder.configure({ placeholder: placeholder || "Write a reply…" }),
    ],
    content: content || "",
    autofocus: autoFocus ? "end" : false,
    onUpdate({ editor }) {
      const html = editor.getHTML();
      onChange(html === "<p></p>" ? "" : html);
    },
    editorProps: {
      handleKeyDown(view, event) {
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
          event.preventDefault(); onSubmit?.(); return true;
        }
        return false;
      },
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (content === "" && editor.getText() !== "") editor.commands.clearContent();
  }, [content, editor]);

  if (!editor) return null;

  const openLinkModal = () => {
    const sel = editor.state.doc.cut(editor.state.selection.from, editor.state.selection.to).textContent;
    setSelectedText(sel);
    setLinkModal(true);
  };

  const insertLink = (text, url) => {
    if (text && text !== selectedText) {
      editor.chain().focus().insertContent(`<a href="${url}">${text}</a>`).run();
    } else {
      editor.chain().focus().setLink({ href: url }).run();
    }
  };

  const hasActiveFormat = editor.isActive("bold") || editor.isActive("italic") ||
    editor.isActive("strike") || editor.isActive("heading", {level:1}) ||
    editor.isActive("heading", {level:2}) || editor.isActive("heading", {level:3}) ||
    editor.isActive("code") || editor.isActive("bulletList") ||
    editor.isActive("orderedList") || editor.isActive("blockquote") || editor.isActive("link");

  return (
    <>
      <style>{`
        @keyframes ttFadeIn  { from{opacity:0} to{opacity:1} }
        @keyframes ttSlideUp { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        @keyframes ttTipIn   { from{opacity:0;transform:translateX(-50%) translateY(calc(-100% + 4px))} to{opacity:1;transform:translateX(-50%) translateY(-100%)} }
        
        .tiptap-editor .ProseMirror { outline:none; min-height:80px; padding:12px 14px; font-size:14px; line-height:1.65; color:#e4e4e7; font-family:'DM Sans', sans-serif; font-weight:300; }
        .tiptap-editor .ProseMirror p { margin:0.2em 0; }
        .tiptap-editor .ProseMirror h1 { font-family:'Barlow Condensed', sans-serif; font-weight:800; font-size:1.35em; margin:0.4em 0 0.2em; text-transform:uppercase; color:#fff; }
        .tiptap-editor .ProseMirror h2 { font-family:'Barlow Condensed', sans-serif; font-weight:800; font-size:1.2em; margin:0.4em 0 0.2em; text-transform:uppercase; color:#fff; }
        .tiptap-editor .ProseMirror h3 { font-family:'Barlow Condensed', sans-serif; font-weight:800; font-size:1.1em; margin:0.4em 0 0.2em; text-transform:uppercase; color:#fff; }
        .tiptap-editor .ProseMirror strong { font-weight:600; color:#fff; }
        .tiptap-editor .ProseMirror em { font-style:italic; }
        .tiptap-editor .ProseMirror s { text-decoration:line-through; opacity:0.6; }
        .tiptap-editor .ProseMirror code { font-family:'DM Mono', monospace; font-size:0.85em; background:rgba(255,255,255,0.06); border-radius:4px; padding:1px 5px; border:1px solid rgba(255,255,255,0.1); color:#f59e0b; }
        .tiptap-editor .ProseMirror pre { background:rgba(255,255,255,0.03); border-radius:8px; padding:10px 14px; margin:6px 0; overflow-x:auto; border:1px solid rgba(255,255,255,0.08); }
        .tiptap-editor .ProseMirror pre code { background:none; border:none; padding:0; color:#e4e4e7; font-size:0.82em; }
        .tiptap-editor .ProseMirror blockquote { border-left:2px solid #E11D48; padding-left:12px; margin:4px 0; color:#a1a1aa; font-style:italic; }
        .tiptap-editor .ProseMirror ul { list-style:disc; padding-left:20px; margin:4px 0; }
        .tiptap-editor .ProseMirror ol { list-style:decimal; padding-left:20px; margin:4px 0; }
        .tiptap-editor .ProseMirror li { margin:2px 0; }
        .tiptap-editor .ProseMirror p.is-editor-empty:first-child::before { content:attr(data-placeholder); color:#52525b; opacity:0.6; pointer-events:none; float:left; height:0; font-weight:300; }
        
        @keyframes toolbar-slide { from{opacity:0;transform:translateY(-4px)} to{opacity:1;transform:translateY(0)} }
        .toolbar-animated { animation: toolbar-slide 0.15s ease; }
      `}</style>
 
      {/* Collapsible toolbar toggle */}
      {collapsibleToolbar && (
        <div style={{ display:"flex", alignItems:"center", padding:"4px 8px", borderBottom: toolbarOpen ? "none" : "1px solid rgba(255,255,255,0.06)" }}>
          <button
            type="button"
            onMouseDown={e => { e.preventDefault(); setToolbarOpen(v => !v); }}
            style={{
              display:"flex", alignItems:"center", gap:5,
              padding:"3px 8px", borderRadius:6, border:"1px solid rgba(255,255,255,0.06)",
              background: toolbarOpen ? "rgba(225,29,72,0.1)" : "none",
              color: toolbarOpen ? "#E11D48" : "#71717a",
              cursor:"pointer", fontSize:11, fontWeight:500,
              transition:"all 0.15s",
              position:"relative",
            }}
          >
            <Bold size={11} />
            <span>Format</span>
            {hasActiveFormat && (
              <span style={{ position:"absolute", top:2, right:2, width:4, height:4, borderRadius:"50%", background:"#E11D48" }} />
            )}
          </button>
        </div>
      )}
 
      {/* TOOLBAR */}
      {toolbarOpen && (
        <div className="toolbar-animated">
          <Toolbar editor={editor} onOpenLink={openLinkModal} />
        </div>
      )}
 
      {/* EDITOR AREA */}
      <div className={`tiptap-editor ${borderless ? "" : "border border-zinc-800/80 rounded-xl bg-zinc-950/40"}`}>
        <EditorContent editor={editor} />
      </div>

      {linkModal && (
        <LinkModal initialText={selectedText} onClose={() => setLinkModal(false)} onInsert={insertLink} />
      )}
    </>
  );
}
