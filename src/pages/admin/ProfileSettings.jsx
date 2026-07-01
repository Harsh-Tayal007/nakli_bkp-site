import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useAuthStore } from "@/store/useAuthStore";
import { account, databases, ID } from "@/lib/appwrite";
import { getOrFetch, clearCache, cacheKey } from "@/lib/queryCache";
import {
  Loader2, Camera, Share2, Check, AlertTriangle,
  Upload, Award, Clock, X, User, FileText,
  Settings, ArrowLeft, Bell, BellRing, Smartphone,
} from "lucide-react";
import { Permission, Role, Query } from "appwrite";
import { CoverCropModal } from "@/components/profile/CoverCropModal";
import { usePush } from "@/context/PushNotificationContext";

/* ─────────────────────────────────────────────────────────────────
   Fonts + global styles  (same token set as UserProfile)
───────────────────────────────────────────────────────────────── */
const STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;700;800;900&family=DM+Sans:wght@400;500;600&display=swap');

  :root {
    --ps-red:        #D0021B;
    --ps-red-dark:   #a80015;
    --ps-bg:         #0c0c0c;
    --ps-surface:    #151515;
    --ps-surface2:   #1c1c1c;
    --ps-border:     #272727;
    --ps-border-h:   #3a3a3a;
    --ps-text:       #f0f0f0;
    --ps-muted:      #777;
    --ps-dim:        #444;
    --ps-fd:         'Barlow Condensed', sans-serif;
    --ps-fb:         'DM Sans', sans-serif;
    --ps-r:          10px;
    --ps-rs:         6px;
    --ps-trans:      0.18s ease;
  }

  /* ── Reset ── */
  .ps-wrap, .ps-wrap * { box-sizing: border-box; }
  .ps-wrap input,
  .ps-wrap textarea  { font-family: var(--ps-fb); }
  .ps-wrap input::placeholder,
  .ps-wrap textarea::placeholder { color: var(--ps-dim); }

  /* ── Page shell ── */
  .ps-wrap {
    max-width: 1020px;
    margin: 0 auto;
    padding: 14px 14px 100px;
    font-family: var(--ps-fb);
    background: var(--ps-bg);
    min-height: 100vh;
  }

  /* ── Back button ── */
  .ps-back {
    display: inline-flex; align-items: center; gap: 6px;
    font-size: 12px; font-weight: 600; color: var(--ps-muted);
    background: none; border: none; cursor: pointer;
    padding: 5px 8px; border-radius: var(--ps-rs);
    text-decoration: none;
    transition: color var(--ps-trans), background var(--ps-trans);
  }
  .ps-back:hover { color: var(--ps-text); background: #1e1e1e; }

  /* ── Page header ── */
  .ps-page-head {
    position: relative;
    padding: 22px 18px 18px 26px;
    background: var(--ps-surface);
    border: 1px solid var(--ps-border);
    border-radius: var(--ps-r);
    margin: 10px 0 14px;
    overflow: hidden;
  }
  .ps-page-head::before {
    content: '';
    position: absolute; left: 0; top: 0; bottom: 0; width: 3px;
    background: var(--ps-red);
  }
  .ps-page-head .eyebrow {
    font-family: var(--ps-fd); font-size: 10px; font-weight: 700;
    letter-spacing: .3em; color: var(--ps-red);
    text-transform: uppercase; margin-bottom: 4px;
  }
  .ps-page-head h1 {
    font-family: var(--ps-fd); font-weight: 900;
    font-size: clamp(22px, 4vw, 34px);
    letter-spacing: .06em; text-transform: uppercase; line-height: 1;
    color: var(--ps-text);
  }
  .ps-page-head .sub { font-size: 12px; color: var(--ps-muted); margin-top: 4px; }

  /* ── Two-column layout ── */
  .ps-layout {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
    align-items: start;
  }
  @media (min-width: 860px) {
    .ps-layout { grid-template-columns: 1fr 232px; gap: 16px; }
  }

  .ps-main-col { display: flex; flex-direction: column; gap: 12px; min-width: 0; }

  /* ── Sidebar ── */
  .ps-sidebar { display: none; }
  @media (min-width: 860px) {
    .ps-sidebar {
      display: flex; flex-direction: column; gap: 10px;
      position: sticky; top: 14px;
      max-height: calc(100vh - 28px);
      overflow-y: auto;
      scrollbar-width: thin; scrollbar-color: var(--ps-border) transparent;
    }
    .ps-sidebar::-webkit-scrollbar { width: 3px; }
    .ps-sidebar::-webkit-scrollbar-thumb { background: var(--ps-border); border-radius: 4px; }
  }

  /* ── Mobile pill nav (hidden on desktop) ── */
  .ps-mnav {
    display: flex; gap: 4px; overflow-x: auto;
    scrollbar-width: none; padding: 4px;
    background: #0f0f0f; border: 1px solid #1f1f1f;
    border-radius: 10px; margin-bottom: 12px;
  }
  .ps-mnav::-webkit-scrollbar { display: none; }
  @media (min-width: 860px) { .ps-mnav { display: none; } }
  .ps-mnav-btn {
    font-family: var(--ps-fd); font-weight: 700; font-size: 11px;
    letter-spacing: .06em; text-transform: uppercase;
    color: var(--ps-muted); padding: 7px 13px;
    border: none; background: transparent; cursor: pointer;
    border-radius: 7px; transition: all var(--ps-trans); white-space: nowrap;
    flex-shrink: 0;
  }
  .ps-mnav-btn.active {
    color: #fff; background: var(--ps-red);
    box-shadow: 0 3px 10px rgba(208,2,27,.28);
  }

  /* ── Cards ── */
  .ps-card {
    background: var(--ps-surface);
    border: 1px solid var(--ps-border);
    border-radius: var(--ps-r);
    overflow: hidden;
  }
  .ps-card-head {
    display: flex; align-items: center; gap: 10px;
    padding: 13px 18px; border-bottom: 1px solid var(--ps-border);
  }
  .ps-card-icon {
    width: 28px; height: 28px; border-radius: 6px;
    background: var(--ps-red);
    display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  }
  .ps-card-title {
    font-family: var(--ps-fd); font-weight: 800; font-size: 15px;
    letter-spacing: .04em; text-transform: uppercase; color: var(--ps-text);
  }
  .ps-card-sub { font-size: 11px; color: var(--ps-muted); margin-top: 1px; }
  .ps-card-body { padding: 18px; }
  @media (max-width: 480px) {
    .ps-card-body { padding: 14px; }
    .ps-card-head { padding: 11px 14px; }
  }

  /* ── Sidebar nav card ── */
  .ps-nav-item {
    display: flex; align-items: center; gap: 10px;
    padding: 9px 12px; border-radius: var(--ps-rs);
    cursor: pointer; font-size: 13px; color: var(--ps-muted);
    border: none; background: none; width: 100%; text-align: left;
    transition: background var(--ps-trans), color var(--ps-trans);
  }
  .ps-nav-item:hover { background: var(--ps-surface2); color: var(--ps-text); }
  .ps-nav-item.active { background: rgba(208,2,27,.1); color: #ff6670; }
  .ps-nav-item span {
    font-family: var(--ps-fd); font-weight: 700; font-size: 12px;
    letter-spacing: .04em; text-transform: uppercase;
  }

  /* ── Sidebar stat rows ── */
  .ps-ss-row {
    display: flex; justify-content: space-between; align-items: center;
    padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,.03);
  }
  .ps-ss-row:last-child { border-bottom: none; padding-bottom: 0; }
  .ps-ss-lbl { font-size: 10px; font-weight: 600; color: var(--ps-muted); text-transform: uppercase; letter-spacing: .06em; }
  .ps-ss-val { font-family: var(--ps-fd); font-weight: 900; font-size: 17px; color: var(--ps-text); display: flex; align-items: center; gap: 4px; }
  .ps-sec-head {
    font-family: var(--ps-fd); font-size: 10px; font-weight: 800;
    color: var(--ps-dim); text-transform: uppercase; letter-spacing: .1em;
    text-align: center; margin-bottom: 10px;
  }

  /* ── Form elements ── */
  .ps-label {
    display: block; font-size: 11px; font-weight: 600;
    color: var(--ps-muted); margin-bottom: 5px; letter-spacing: .01em;
  }
  .ps-hint { font-size: 11px; color: var(--ps-dim); margin-top: 3px; }
  .ps-char  { text-align: right; font-size: 11px; color: var(--ps-dim); margin-top: 3px; }

  .ps-input {
    width: 100%; background: var(--ps-surface2);
    border: 1px solid var(--ps-border); border-radius: var(--ps-rs);
    color: var(--ps-text); font-family: var(--ps-fb); font-size: 13.5px;
    padding: 10px 13px; outline: none; line-height: 1.4;
    transition: border-color var(--ps-trans), box-shadow var(--ps-trans);
  }
  .ps-input:focus {
    border-color: var(--ps-red);
    box-shadow: 0 0 0 3px rgba(208,2,27,.1);
  }
  .ps-input:disabled { background: #111; color: var(--ps-dim); cursor: not-allowed; }
  .ps-textarea    { resize: vertical; min-height: 88px; }

  .ps-grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; }
  .ps-stack { display: flex; flex-direction: column; gap: 14px; }

  /* ── Social rows ── */
  .ps-social-row {
    display: flex; align-items: center; gap: 12px;
    padding: 11px 14px; background: var(--ps-surface2);
    border: 1px solid var(--ps-border); border-radius: var(--ps-rs);
    transition: border-color var(--ps-trans);
  }
  .ps-social-row:focus-within {
    border-color: var(--ps-red);
    box-shadow: 0 0 0 3px rgba(208,2,27,.07);
  }
  .ps-social-icon {
    width: 32px; height: 32px; border-radius: 6px;
    display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  }
  .ps-social-inner { flex: 1; min-width: 0; }
  .ps-social-lbl {
    font-family: var(--ps-fd); font-size: 9px; font-weight: 700;
    letter-spacing: .08em; text-transform: uppercase; color: var(--ps-muted); margin-bottom: 2px;
  }
  .ps-social-inner input {
    background: transparent; border: none; outline: none; width: 100%;
    font-family: var(--ps-fb); font-size: 13px; color: var(--ps-text);
  }
  .ps-social-inner input::placeholder { color: var(--ps-dim); }

  /* ── Buttons ── */
  .ps-btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 7px;
    font-family: var(--ps-fd); font-weight: 700; font-size: 14px;
    letter-spacing: .06em; text-transform: uppercase;
    padding: 11px 24px; border: none; border-radius: var(--ps-rs);
    cursor: pointer; transition: background var(--ps-trans), opacity var(--ps-trans), transform .1s;
  }
  .ps-btn:active { transform: scale(.98); }
  .ps-btn:disabled { opacity: .42; cursor: not-allowed; pointer-events: none; }
  .ps-btn-primary { background: var(--ps-red); color: #fff; }
  .ps-btn-primary:hover { background: var(--ps-red-dark); }
  .ps-btn-ghost { background: transparent; border: 1px solid var(--ps-border); color: var(--ps-muted); }
  .ps-btn-ghost:hover { border-color: var(--ps-border-h); color: var(--ps-text); }
  .ps-btn-full { width: 100%; }
  .ps-btn-sm { padding: 8px 16px; font-size: 12px; }

  /* ── Upload zone ── */
  .ps-upload-zone {
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    height: 114px; border: 1.5px dashed var(--ps-border);
    border-radius: var(--ps-rs); cursor: pointer;
    background: var(--ps-surface2);
    transition: border-color var(--ps-trans), background var(--ps-trans);
  }
  .ps-upload-zone:hover { border-color: var(--ps-red); background: rgba(208,2,27,.03); }

  /* ── Cover preview ── */
  .ps-cover-wrap {
    width: 100%; height: 110px; border-radius: var(--ps-rs);
    overflow: hidden; border: 1px solid var(--ps-border);
    background: var(--ps-surface2); position: relative;
    display: flex; align-items: center; justify-content: center;
  }
  .ps-cover-wrap img { width: 100%; height: 100%; object-fit: cover; display: block; }

  /* ── Avatar ── */
  .ps-avatar-ring {
    width: 76px; height: 76px; border-radius: 50%;
    border: 2px solid var(--ps-red); background: var(--ps-surface2);
    overflow: hidden; display: flex; align-items: center; justify-content: center;
    flex-shrink: 0; position: relative; cursor: pointer;
  }
  .ps-avatar-ring img { width: 100%; height: 100%; object-fit: cover; }
  .ps-avatar-overlay {
    position: absolute; inset: 0; border-radius: 50%;
    background: rgba(208,2,27,.82);
    display: flex; align-items: center; justify-content: center;
    opacity: 0; transition: opacity var(--ps-trans);
  }
  .ps-avatar-ring:hover .ps-avatar-overlay { opacity: 1; }

  /* ── Range ── */
  .ps-range { width: 100%; accent-color: var(--ps-red); cursor: pointer; }

  /* ── History / Proof ── */
  .ps-proof-pair {
    display: grid; grid-template-columns: 1fr; gap: 20px;
  }
  @media (min-width: 600px) { .ps-proof-pair { grid-template-columns: 1fr 1fr; } }

  .ps-history-item {
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    padding: 10px 13px; background: var(--ps-surface2);
    border: 1px solid var(--ps-border); border-radius: var(--ps-rs);
    transition: border-color var(--ps-trans);
  }
  .ps-history-item:hover { border-color: var(--ps-border-h); }

  .ps-badge {
    font-family: var(--ps-fd); font-size: 10px; font-weight: 700;
    letter-spacing: .06em; text-transform: uppercase;
    padding: 2px 8px; border-radius: 30px; flex-shrink: 0;
  }
  .ps-badge-pending  { background: rgba(255,170,0,.1); color: #ffaa00; border: 1px solid rgba(255,170,0,.22); }
  .ps-badge-approved { background: rgba(0,190,90,.1);  color: #00be5a; border: 1px solid rgba(0,190,90,.22); }
  .ps-badge-rejected { background: rgba(208,2,27,.1);  color: #ff4455; border: 1px solid rgba(208,2,27,.22); }

  /* ── Alert ── */
  .ps-alert {
    display: flex; align-items: flex-start; gap: 9px;
    padding: 12px 15px; border-radius: var(--ps-rs);
    font-family: var(--ps-fb); font-size: 13px; line-height: 1.5;
  }
  .ps-alert-success { background: rgba(0,190,90,.07); border: 1px solid rgba(0,190,90,.2); color: #00be5a; }
  .ps-alert-error   { background: rgba(208,2,27,.07); border: 1px solid rgba(208,2,27,.2); color: #ff4455; }

  /* ── Empty state ── */
  .ps-empty {
    border: 1.5px dashed var(--ps-border); border-radius: var(--ps-rs);
    padding: 28px 16px; text-align: center;
  }
  .ps-empty p { font-size: 12px; color: var(--ps-dim); line-height: 1.6; margin: 0; }

  /* ── History scroll container ── */
  .ps-scroll-list {
    display: flex; flex-direction: column; gap: 7px;
    max-height: 240px; overflow-y: auto;
    scrollbar-width: thin; scrollbar-color: var(--ps-border) transparent;
  }
  .ps-scroll-list::-webkit-scrollbar { width: 3px; }
  .ps-scroll-list::-webkit-scrollbar-thumb { background: var(--ps-border); border-radius: 4px; }

  /* ── Sticky save bar (Desktop Static Card / Mobile iOS Glassmorphic Pill) ── */
  .ps-save-bar {
    position: static;
    background: var(--ps-surface);
    border: 1px solid var(--ps-border);
    border-radius: var(--ps-r);
    padding: 18px 24px;
    display: flex; align-items: center; justify-content: space-between; gap: 16px;
    margin: 20px 0 10px;
    transition: all 0.3s ease;
  }
  .ps-save-status { font-size: 12px; color: var(--ps-muted); }
  .ps-save-status .ps-unsaved { color: #ffaa00; }
  .ps-save-status .ps-saved   { color: #00be5a; }
  .ps-save-btn { min-width: 160px; }

  @media (max-width: 859px) {
    .ps-save-bar {
      position: sticky; bottom: 20px; z-index: 100;
      background: rgba(21, 21, 21, 0.72);
      backdrop-filter: blur(20px) saturate(180%);
      -webkit-backdrop-filter: blur(20px) saturate(180%);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 14px;
      padding: 10px 14px;
      gap: 10px;
      width: 100%;
      margin: 16px 0 8px;
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.1);
    }
    .ps-save-status {
      font-size: 10.5px;
      max-width: 80px;
      line-height: 1.25;
    }
    .ps-save-btn {
      min-width: 105px;
      padding: 9px 16px;
      font-size: 12px;
    }
    .ps-save-bar .ps-btn-ghost {
      padding: 9px 16px;
      font-size: 12px;
    }
  }

  /* ── Crop modal ── */
  .ps-modal-overlay {
    position: fixed; inset: 0; z-index: 9999;
    background: rgba(0,0,0,.88); backdrop-filter: blur(4px);
    display: flex; align-items: center; justify-content: center; padding: 16px;
  }
  .ps-modal {
    background: var(--ps-surface); border: 1px solid var(--ps-border);
    border-radius: var(--ps-r); padding: 26px 22px;
    width: 100%; max-width: 370px; position: relative;
  }
  .ps-modal-accent {
    position: absolute; top: 0; left: 0; right: 0; height: 3px;
    background: var(--ps-red); border-radius: var(--ps-r) var(--ps-r) 0 0;
  }

  /* ── Spin ── */
  @keyframes ps-spin { to { transform: rotate(360deg); } }
  .ps-spin { animation: ps-spin .9s linear infinite; }

  /* ── Section visibility (mobile with smooth transition) ── */
  .ps-section { display: flex; flex-direction: column; gap: 12px; }
  
  @media (max-width: 859px) {
    .ps-section {
      display: none;
      opacity: 0;
      transform: translateY(12px);
    }
    .ps-section.ps-active {
      display: flex;
      animation: psFadeInUp 0.35s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }
  }

  @keyframes psFadeInUp {
    from {
      opacity: 0;
      transform: translateY(12px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
`;

/* ─────────────────────────────────────────────────────────────────
   SVG Social icons (unchanged from original)
───────────────────────────────────────────────────────────────── */
function InstagramIcon({ size = 17, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="20" x="2" y="2" rx="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}
function TwitterIcon({ size = 17, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
    </svg>
  );
}
function DiscordIcon({ size = 17, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 127.14 96.36" fill={color}>
      <path d="M107.7,8.07A105.15,105.15,0,0,0,77.26,0a77.19,77.19,0,0,0-3.3,6.83A96.67,96.67,0,0,0,53.22,6.83,77.19,77.19,0,0,0,49.88,0,105.15,105.15,0,0,0,19.44,8.07C3.66,31.58-1.95,54.65,1,77.53a107.84,107.84,0,0,0,32,16.15,86.39,86.39,0,0,0,6.85-11.11,68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.65-2a75.58,75.58,0,0,0,71,0c.85.68,1.74,1.36,2.65,2a68.28,68.28,0,0,1-10.85,5.18,86.78,86.78,0,0,0,6.85,11.11,107.84,107.84,0,0,0,32-16.15C129.66,48.24,123.63,25.41,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53S36.18,40.36,42.45,40.36,53.83,46,53.83,53,48.72,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.24,60,73.24,53S78.41,40.36,84.69,40.36,96.07,46,96.07,53,91,65.69,84.69,65.69Z" />
    </svg>
  );
}
function RedditIcon({ size = 17, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill={color}>
      <path d="M17.16,8.74a2.21,2.21,0,0,0-3.66-1.57,11.89,11.89,0,0,0-5.18-1.63l1.1-3.46,3,1a1.64,1.64,0,1,0,1.63-1.63,1.62,1.62,0,0,0-1.55,1.15l-3.26-1.07a.4.4,0,0,0-.49.25L7.49,6.07A11.9,11.9,0,0,0,2.5,7.17,2.21,2.21,0,0,0,1,10.74c0,.08,0,.16,0,.24a4.91,4.91,0,0,0,2.15,3.9c-.06.27-.1.55-.1.83C3,18.06,6.15,20,10,20s7-1.94,7-4.29c0-.28,0-.56-.1-.83A4.91,4.91,0,0,0,19,11c0-.08,0-.16,0-.24A2.22,2.22,0,0,0,17.16,8.74ZM6.67,11.39A1.33,1.33,0,1,1,8,12.72,1.33,1.33,0,0,1,6.67,11.39Zm7.19,3.78c-1.12,1.12-3.23,1.21-3.86,1.21s-2.74-.09-3.86-1.21a.34.34,0,1,1,.48-.48c.91.91,2.69,1,3.38,1s2.47-.09,3.38-1a.34.34,0,1,1,.48.48Zm-.52-2.45A1.33,1.33,0,1,1,14.67,11.39,1.33,1.33,0,0,1,13.34,12.72Z" />
    </svg>
  );
}

/* ─────────────────────────────────────────────────────────────────
   Appwrite config
───────────────────────────────────────────────────────────────── */
const DATABASE_ID = "nakli_bkp_db";
const COLLECTION_ID = "users";
const CONCERT_COLL = "concert_proofs";

const getPublicIdFromUrl = (url) => {
  if (!url || !url.includes("cloudinary.com")) return null;
  try {
    const parts = url.split("/");
    const idx = parts.indexOf("upload");
    if (idx === -1) return null;
    return parts.slice(idx + 2).join("/").replace(/\.[^/.]+$/, "");
  } catch { return null; }
};

const deleteFromCloudinary = async (publicId) => {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const apiKey = import.meta.env.VITE_CLOUDINARY_API_KEY;
  const apiSecret = import.meta.env.VITE_CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return;
  const timestamp = Math.round(Date.now() / 1000);
  try {
    const msgBuffer = new TextEncoder().encode(`public_id=${publicId}&timestamp=${timestamp}${apiSecret}`);
    const hashBuffer = await window.crypto.subtle.digest("SHA-1", msgBuffer);
    const signature = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, "0")).join("");
    const fd = new FormData();
    fd.append("public_id", publicId); fd.append("api_key", apiKey);
    fd.append("timestamp", String(timestamp)); fd.append("signature", signature);
    await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, { method: "POST", body: fd });
  } catch { /* silent */ }
};

/* ─────────────────────────────────────────────────────────────────
   Small sub-components
───────────────────────────────────────────────────────────────── */
function SectionCard({ icon: Icon, title, subtitle, children }) {
  return (
    <div className="ps-card">
      <div className="ps-card-head">
        <div className="ps-card-icon">
          <Icon size={14} color="#fff" />
        </div>
        <div>
          <div className="ps-card-title">{title}</div>
          {subtitle && <div className="ps-card-sub">{subtitle}</div>}
        </div>
      </div>
      <div className="ps-card-body">{children}</div>
    </div>
  );
}

function Field({ label, hint, children }) {
  return (
    <div>
      {label && <label className="ps-label">{label}</label>}
      {children}
      {hint && <p className="ps-hint">{hint}</p>}
    </div>
  );
}

function SocialRow({ icon: Icon, iconBg, label, value, onChange, placeholder }) {
  return (
    <div className="ps-social-row">
      <div className="ps-social-icon" style={{ background: iconBg }}>
        <Icon size={16} color="#fff" />
      </div>
      <div className="ps-social-inner">
        <div className="ps-social-lbl">{label}</div>
        <input value={value} onChange={onChange} placeholder={placeholder} aria-label={label} />
      </div>
    </div>
  );
}

function Alert({ type, text }) {
  if (!text) return null;
  const ok = type === "success";
  return (
    <div className={`ps-alert ${ok ? "ps-alert-success" : "ps-alert-error"}`}>
      {ok
        ? <Check size={14} style={{ flexShrink: 0, marginTop: 1 }} />
        : <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />}
      <span>{text}</span>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────
   Mobile section nav
───────────────────────────────────────────────────────────────── */
const SECTIONS = [
  { id: "identity", label: "Identity" },
  { id: "appearance", label: "Appearance" },
  { id: "social", label: "Socials" },
  { id: "badges", label: "Badges" },
  { id: "notifications", label: "Notifications" },
];

function MobileNav({ active, onChange }) {
  return (
    <div className="ps-mnav" role="tablist">
      {SECTIONS.map(s => (
        <button
          key={s.id}
          className={`ps-mnav-btn${active === s.id ? " active" : ""}`}
          role="tab"
          aria-selected={active === s.id}
          onClick={() => onChange(s.id)}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────
   Main export
───────────────────────────────────────────────────────────────── */
export function ProfileSettings() {
  const { user, profile: globalProfile, setProfile: setGlobalProfile } = useAuthStore();
  const push = usePush();

  /* ── Custom confirm modal state ── */
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, title: "", message: "", onConfirm: null });

  const triggerConfirm = (title, message, onConfirm) => {
    setConfirmModal({ isOpen: true, title, message, onConfirm });
  };

  /* ── Profile state ── */
  const [profile, setProfile] = useState(null);
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [instagram, setInstagram] = useState("");
  const [twitter, setTwitter] = useState("");
  const [discord, setDiscord] = useState("");
  const [reddit, setReddit] = useState("");

  // Notification Preferences State
  const [notifyReply, setNotifyReply] = useState(true);
  const [notifyMention, setNotifyMention] = useState(true);
  const [notifyFollow, setNotifyFollow] = useState(true);
  const [notifyStreak, setNotifyStreak] = useState(true);
  const [notifySystem, setNotifySystem] = useState(true);
  const [notifyBroadcast, setNotifyBroadcast] = useState(true);
  const [quietHoursEnabled, setQuietHoursEnabled] = useState(false);
  const [quietHoursStart, setQuietHoursStart] = useState("22:00");
  const [quietHoursEnd, setQuietHoursEnd] = useState("08:00");
  const [quietHoursTimezone, setQuietHoursTimezone] = useState("UTC");

  /* ── UI state ── */
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [activeSection, setActiveSection] = useState("identity");

  /* ── Cover crop ── */
  const [showCoverCropModal, setShowCoverCropModal] = useState(false);
  const [coverCropImageSrc, setCoverCropImageSrc] = useState("");
  const [coverCropFileType, setCoverCropFileType] = useState("image/jpeg");

  /* ── Avatar crop ── */
  const [showCropModal, setShowCropModal] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState("");
  const [cropFileType, setCropFileType] = useState("image/jpeg");
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [croppingAndUploading, setCroppingAndUploading] = useState(false);
  const [touchStartDist, setTouchStartDist] = useState(0);
  const [touchStartZoom, setTouchStartZoom] = useState(1);
  const [imgDims, setImgDims] = useState({ width: 192, height: 192 });
  const viewportRef = useRef(null);

  /* ── Concert proofs ── */
  const [showName, setShowName] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [proofPreview, setProofPreview] = useState("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [savingProof, setSavingProof] = useState(false);
  const [proofsHistory, setProofsHistory] = useState([]);

  /* ── Scroll helper ── */
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    const c = document.querySelector("main") ||
      document.querySelector(".dashboard-content") ||
      document.querySelector(".main-content") ||
      document.documentElement;
    if (c) c.scrollTo({ top: 0, behavior: "smooth" });
  };

  /* ── Inject styles ── */
  useEffect(() => {
    const el = document.createElement("style");
    el.textContent = STYLES;
    document.head.appendChild(el);
    return () => document.head.removeChild(el);
  }, []);

  /* ── Populate form or initialize profile ── */
  useEffect(() => {
    if (!user?.$id) return;
    if (globalProfile) {
      setProfile(globalProfile);
      setUsername(globalProfile.username || "");
      setBio(globalProfile.bio || "");
      setAvatarUrl(globalProfile.avatar_url || "");
      setCoverUrl(globalProfile.cover_url || "");
      setInstagram(globalProfile.instagram_link || "");
      setTwitter(globalProfile.twitter_link || "");
      setDiscord(globalProfile.discord_link || "");
      setReddit(globalProfile.reddit_link || "");
      setLoading(false);
      return;
    }

    (async () => {
      try {
        setLoading(true);
        const doc = await databases.getDocument(DATABASE_ID, COLLECTION_ID, user.$id);
        setProfile(doc);
        setGlobalProfile(doc);
        setUsername(doc.username || "");
        setBio(doc.bio || "");
        setAvatarUrl(doc.avatar_url || "");
        setCoverUrl(doc.cover_url || "");
        setInstagram(doc.instagram_link || "");
        setTwitter(doc.twitter_link || "");
        setDiscord(doc.discord_link || "");
        setReddit(doc.reddit_link || "");
      } catch (error) {
        if (error.code === 404) {
          const defaultUsername = user.name.toLowerCase().replace(/[^a-z0-9]/g, "") + Math.floor(Math.random() * 1000);
          try {
            const listAll = await databases.listDocuments(DATABASE_ID, COLLECTION_ID, [Query.limit(1)]);
            const newDoc = await databases.createDocument(
              DATABASE_ID, COLLECTION_ID, user.$id,
              {
                user_id: user.$id, username: defaultUsername, bio: "",
                avatar_url: "", cover_url: "",
                role: listAll.total === 0 ? "super_admin" : "user",
                join_date: new Date().toISOString(),
                instagram_link: "", twitter_link: "", discord_link: "", reddit_link: "",
              },
              [Permission.read(Role.any()), Permission.update(Role.user(user.$id)), Permission.delete(Role.user(user.$id))]
            );
            setProfile(newDoc); setGlobalProfile(newDoc); setUsername(defaultUsername);
          } catch {
            setMessage({ type: "error", text: "Failed to initialize profile." });
          }
        } else {
          setMessage({ type: "error", text: error.message || "Failed to load profile." });
        }
      } finally { setLoading(false); }
    })();
  }, [user?.$id, globalProfile, setGlobalProfile]);

  /* ── Fetch account preferences ── */
  useEffect(() => {
    if (!user?.$id) return;
    (async () => {
      try {
        const prefs = await getOrFetch(
          cacheKey("user", "prefs", user.$id),
          () => account.getPrefs(),
          1 * 60 * 1000
        );
        setNotifyReply(prefs.notify_reply ?? true);
        setNotifyMention(prefs.notify_mention ?? true);
        setNotifyFollow(prefs.notify_follow ?? true);
        setNotifyStreak(prefs.notify_streak ?? true);
        setNotifySystem(prefs.notify_system ?? true);
        setNotifyBroadcast(prefs.notify_broadcast ?? true);
        setQuietHoursEnabled(prefs.quiet_hours_enabled ?? false);
        setQuietHoursStart(prefs.quiet_hours_start ?? "22:00");
        setQuietHoursEnd(prefs.quiet_hours_end ?? "08:00");
        setQuietHoursTimezone(prefs.quiet_hours_timezone ?? (Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"));
      } catch (prefErr) {
        console.warn("Failed to load notification preferences:", prefErr.message);
      }
    })();
  }, [user?.$id]);

  /* ── Fetch proofs ── */
  useEffect(() => {
    if (!user?.$id) return;
    getOrFetch(
      cacheKey("user", "proofs", user.$id),
      () => databases.listDocuments(DATABASE_ID, CONCERT_COLL, [
        Query.equal("user_id", user.$id),
        Query.orderDesc("created_at"),
        Query.limit(20),
      ]),
      2 * 60 * 1000
    )
      .then(r => setProofsHistory(r.documents || []))
      .catch(console.error);
  }, [user?.$id]);

  /* ── Avatar crop handlers ── */
  const handleAvatarUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setCropFileType(file.type || "image/jpeg");
    const reader = new FileReader();
    reader.onload = () => {
      setCropImageSrc(reader.result);
      setZoom(1); setPosition({ x: 0, y: 0 });
      setShowCropModal(true);
    };
    reader.readAsDataURL(file);
  };

  const handleImageLoad = (e) => {
    const { naturalWidth: nw, naturalHeight: nh } = e.target;
    const s = 192;
    setImgDims(nw > nh ? { width: s * nw / nh, height: s } : { width: s, height: s * nh / nw });
  };

  const handleMouseDown = (e) => {
    e.preventDefault();
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };
  const handleMouseMove = (e) => { if (!isDragging) return; setPosition({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y }); };
  const handleMouseUp = () => setIsDragging(false);

  const handleTouchStart = (e) => {
    if (e.touches.length === 1) {
      setIsDragging(true);
      setDragStart({ x: e.touches[0].clientX - position.x, y: e.touches[0].clientY - position.y });
      setTouchStartDist(0);
    } else if (e.touches.length === 2) {
      setIsDragging(false);
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      setTouchStartDist(Math.sqrt(dx * dx + dy * dy));
      setTouchStartZoom(zoom);
    }
  };
  const handleTouchMove = (e) => {
    if (e.touches.length === 1 && isDragging) {
      setPosition({ x: e.touches[0].clientX - dragStart.x, y: e.touches[0].clientY - dragStart.y });
    } else if (e.touches.length === 2 && touchStartDist > 0) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      setZoom(Math.min(Math.max(touchStartZoom * Math.sqrt(dx * dx + dy * dy) / touchStartDist, 1), 3));
    }
  };
  const handleTouchEnd = () => { setIsDragging(false); setTouchStartDist(0); };

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e) => {
      e.preventDefault();
      setZoom(p => Math.min(Math.max(p + (e.deltaY < 0 ? 0.05 : -0.05), 1), 3));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [showCropModal]);

  const handleCropAndSave = async () => {
    const workerUrl = import.meta.env.VITE_WORKER_UPLOAD_URL;
    if (!workerUrl) { setMessage({ type: "error", text: "Upload URL missing." }); setShowCropModal(false); return; }
    setCroppingAndUploading(true);
    try {
      const img = new Image(); img.src = cropImageSrc;
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
      const { naturalWidth: nw, naturalHeight: nh } = img;
      const s = 192;
      const [dispW, dispH] = nw > nh ? [s * nw / nh, s] : [s, s * nh / nw];
      const cs = 600, canvas = document.createElement("canvas");
      canvas.width = canvas.height = cs;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, cs, cs);
      ctx.translate(cs / 2, cs / 2);
      const sf = cs / 192;
      ctx.translate(position.x * sf, position.y * sf);
      ctx.scale(zoom * sf, zoom * sf);
      ctx.drawImage(img, -dispW / 2, -dispH / 2, dispW, dispH);
      const blob = await new Promise(res => canvas.toBlob(res, cropFileType, 0.95));
      if (!blob) throw new Error("Crop failed");
      const fd = new FormData();
      fd.append("file", new File([blob], "avatar.jpg", { type: cropFileType }));
      setUploading(true);
      const res = await fetch(workerUrl, { method: "POST", body: fd });
      const data = await res.json();
      if (!data.secure_url) throw new Error("Missing URL");
      const oldUrl = avatarUrl;
      await databases.updateDocument(DATABASE_ID, COLLECTION_ID, user.$id, { avatar_url: data.secure_url });
      clearCache("profile");
      setAvatarUrl(data.secure_url);
      const updatedDoc = { ...profile, avatar_url: data.secure_url };
      setProfile(updatedDoc); setGlobalProfile(updatedDoc);
      setMessage({ type: "success", text: "Avatar updated successfully." });
      setShowCropModal(false);
      if (oldUrl) { const pid = getPublicIdFromUrl(oldUrl); if (pid) deleteFromCloudinary(pid); }
    } catch (err) {
      setMessage({ type: "error", text: err.message || "Upload failed." });
    } finally { setCroppingAndUploading(false); setUploading(false); }
  };

  /* ── Cover handlers ── */
  const handleCoverUploadTrigger = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setCoverCropFileType(file.type || "image/jpeg");
    const reader = new FileReader();
    reader.onload = () => { setCoverCropImageSrc(reader.result); setShowCoverCropModal(true); };
    reader.readAsDataURL(file);
  };

  const handleCoverCropConfirm = async (secureUrl) => {
    try {
      setUploading(true);
      const oldUrl = coverUrl;
      await databases.updateDocument(DATABASE_ID, COLLECTION_ID, user.$id, { cover_url: secureUrl });
      clearCache("profile");
      setCoverUrl(secureUrl);
      const updatedDoc = { ...profile, cover_url: secureUrl };
      setProfile(updatedDoc); setGlobalProfile(updatedDoc);
      setMessage({ type: "success", text: "Cover banner updated." });
      setShowCoverCropModal(false);
      scrollToTop();
      if (oldUrl) { const pid = getPublicIdFromUrl(oldUrl); if (pid) deleteFromCloudinary(pid); }
    } catch (err) {
      setMessage({ type: "error", text: err.message || "Failed to save cover." });
      scrollToTop();
    } finally { setUploading(false); }
  };

  const handleRemoveCover = () => {
    triggerConfirm(
      "Remove Cover Banner",
      "Are you sure you want to remove your cover banner? This cannot be undone.",
      async () => {
        try {
          setUploading(true);
          const oldUrl = coverUrl;
          await databases.updateDocument(DATABASE_ID, COLLECTION_ID, user.$id, { cover_url: "" });
          clearCache("profile");
          setCoverUrl("");
          const updatedDoc = { ...profile, cover_url: "" };
          setProfile(updatedDoc); setGlobalProfile(updatedDoc);
          setMessage({ type: "success", text: "Cover banner removed." });
          scrollToTop();
          if (oldUrl) { const pid = getPublicIdFromUrl(oldUrl); if (pid) deleteFromCloudinary(pid); }
        } catch {
          setMessage({ type: "error", text: "Failed to remove cover." });
          scrollToTop();
        } finally { setUploading(false); }
      }
    );
  };

  const handleCancel = (e) => {
    if (e) e.preventDefault();
    if (dirty) {
      triggerConfirm(
        "Discard Changes",
        "You have unsaved changes. Are you sure you want to discard them?",
        () => {
          if (profile) {
            setUsername(profile.username || "");
            setBio(profile.bio || "");
            setAvatarUrl(profile.avatar_url || "");
            setCoverUrl(profile.cover_url || "");
            setInstagram(profile.instagram_link || "");
            setTwitter(profile.twitter_link || "");
            setDiscord(profile.discord_link || "");
            setReddit(profile.reddit_link || "");
          }
          setDirty(false);
          setMessage({ type: "success", text: "Changes discarded." });
          scrollToTop();
        }
      );
    } else {
      window.history.back();
    }
  };

  /* ── Proof upload ── */
  const handleProofUpload = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    const workerUrl = import.meta.env.VITE_WORKER_UPLOAD_URL; if (!workerUrl) return;
    setUploadingProof(true);
    try {
      const fd = new FormData(); fd.append("file", file);
      const res = await fetch(workerUrl, { method: "POST", body: fd });
      const data = await res.json();
      if (data.secure_url) { setProofUrl(data.secure_url); setProofPreview(data.secure_url); }
    } catch (err) { console.error(err); }
    finally { setUploadingProof(false); }
  };

  /* ── Save profile ── */
  const handleSave = async (e) => {
    e.preventDefault();
    if (!user || !profile) return;
    if (!username.trim() || username.length < 3) {
      setMessage({ type: "error", text: "Username must be at least 3 characters." });
      scrollToTop(); return;
    }
    setSaving(true); setMessage({ type: "", text: "" });
    try {
      const clean = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
      const oldUsername = profile.username;
      const updatedDoc = {
        ...profile, username: clean, bio: bio.trim(),
        avatar_url: avatarUrl, cover_url: coverUrl,
        instagram_link: instagram.trim(), twitter_link: twitter.trim(),
        discord_link: discord.trim(), reddit_link: reddit.trim(),
      };
      await databases.updateDocument(DATABASE_ID, COLLECTION_ID, user.$id, {
        username: clean, bio: updatedDoc.bio,
        avatar_url: updatedDoc.avatar_url, cover_url: updatedDoc.cover_url,
        instagram_link: updatedDoc.instagram_link, twitter_link: updatedDoc.twitter_link,
        discord_link: updatedDoc.discord_link, reddit_link: updatedDoc.reddit_link,
      });
      clearCache("profile");
      clearCache("user::prefs");

      // Save notification preferences in Account Preferences
      try {
        const currentPrefs = await account.getPrefs();
        await account.updatePrefs({
          ...currentPrefs,
          notify_reply: Boolean(notifyReply),
          notify_mention: Boolean(notifyMention),
          notify_follow: Boolean(notifyFollow),
          notify_streak: Boolean(notifyStreak),
          notify_system: Boolean(notifySystem),
          notify_broadcast: Boolean(notifyBroadcast),
          quiet_hours_enabled: Boolean(quietHoursEnabled),
          quiet_hours_start: quietHoursStart,
          quiet_hours_end: quietHoursEnd,
          quiet_hours_timezone: quietHoursTimezone,
        });
      } catch (prefErr) {
        console.warn("Failed to save notification preferences:", prefErr.message);
      }

      /* Propagate username change to related collections */
      if (clean !== oldUsername) {
        const propagate = async (collId) => {
          try {
            const docs = await databases.listDocuments(DATABASE_ID, collId, [Query.equal("user_id", user.$id), Query.limit(100)]);
            for (const doc of docs.documents) {
              await databases.updateDocument(DATABASE_ID, collId, doc.$id, { username: clean });
            }
          } catch (err) { console.warn(`Failed to propagate to ${collId}:`, err); }
        };
        await propagate(CONCERT_COLL);
        await propagate("artworks");
        await propagate("fan_wall_posts");
      }

      setProfile(updatedDoc); setGlobalProfile(updatedDoc);
      setDirty(false);
      setMessage({ type: "success", text: "Profile saved successfully!" });
      scrollToTop();
    } catch (err) {
      setMessage({
        type: "error",
        text: err.message?.includes("unique") ? "Username is already taken." : err.message || "Save failed.",
      });
      scrollToTop();
    } finally { setSaving(false); }
  };

  /* ── Submit concert proof ── */
  const handleSaveProofSubmit = async (e) => {
    e.preventDefault();
    if (!showName.trim() || !proofUrl) return;
    setSavingProof(true);
    try {
      const newDoc = await databases.createDocument(DATABASE_ID, CONCERT_COLL, ID.unique(), {
        user_id: user.$id,
        username: profile?.username || user.name,
        ticket_image_url: proofUrl,
        show_name: showName.trim(),
        status: "pending",
        created_at: new Date().toISOString(),
      });
      setProofsHistory(p => [newDoc, ...p]);
      clearCache("user::proofs");
      setShowName(""); setProofUrl(""); setProofPreview("");
      setMessage({ type: "success", text: "Concert memory submitted! Badge will appear once approved." });
    } catch {
      setMessage({ type: "error", text: "Submission failed." });
    } finally { setSavingProof(false); }
  };

  /* ── Loading screen ── */
  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 400, background: "#0c0c0c" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 700, fontSize: 12, letterSpacing: ".2em", color: "#D0021B", marginBottom: 12, textTransform: "uppercase" }}>
          Loading
        </div>
        <Loader2 size={22} color="#D0021B" style={{ animation: "ps-spin .9s linear infinite" }} />
      </div>
    </div>
  );

  /* ─────────────────────────────────────────────────────────────
     Render
  ───────────────────────────────────────────────────────────── */
  return (
    <div className="ps-wrap">

      {/* ── Back ── */}
      <div style={{ marginBottom: 0 }}>
        <button className="ps-back" onClick={handleCancel}>
          <ArrowLeft size={13} /> Back
        </button>
      </div>

      {/* ── Page header ── */}
      <div className="ps-page-head">
        <div className="eyebrow">Account</div>
        <h1>Profile Settings</h1>
        <p className="sub">Manage your public profile, appearance, social links, and concert badges</p>
      </div>

      {/* ── Alert ── */}
      {message.text && (
        <div style={{ marginBottom: 12 }}>
          <Alert type={message.type} text={message.text} />
        </div>
      )}

      {/* ── Mobile nav ── */}
      <MobileNav active={activeSection} onChange={setActiveSection} />

      {/* ── Two-column layout ── */}
      <div className="ps-layout">

        {/* ════════════════ LEFT COLUMN ════════════════ */}
        <form onSubmit={handleSave} style={{ display: "contents" }}>
          <div className="ps-main-col">

            {/* ── IDENTITY ── */}
            <div
              className={`ps-section${activeSection === "identity" ? " ps-active" : ""}`}
              id="ps-sec-identity"
            >
              <SectionCard icon={FileText} title="Identity" subtitle="Your public display name and bio">
                <div className="ps-stack">
                  <div className="ps-grid2">
                    <Field label="Username" hint="Letters, numbers, underscores only">
                      <input
                        className="ps-input"
                        value={username}
                        onChange={e => { setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "")); setDirty(true); }}
                        placeholder="e.g. bantai_fan_01"
                        required
                      />
                    </Field>
                    <Field label="Email" hint="Cannot be changed">
                      <input className="ps-input" value={user?.email || ""} disabled />
                    </Field>
                  </div>
                  <Field label="Biography">
                    <textarea
                      className="ps-input ps-textarea"
                      value={bio}
                      onChange={e => { setBio(e.target.value); setDirty(true); }}
                      maxLength={500}
                      placeholder="Tell the community about yourself…"
                    />
                    <div className="ps-char">{bio.length}/500</div>
                  </Field>
                </div>
              </SectionCard>
            </div>

            {/* ── APPEARANCE ── */}
            <div
              className={`ps-section${activeSection === "appearance" ? " ps-active" : ""}`}
              id="ps-sec-appearance"
            >
              {/* Cover */}
              <SectionCard icon={Camera} title="Profile Cover Banner" subtitle="Displayed at 3:1 ratio on your profile">
                <div className="ps-stack">
                  {coverUrl ? (
                    <div className="ps-cover-wrap">
                      <img src={coverUrl} alt="Cover banner" />
                      <button
                        type="button"
                        onClick={handleRemoveCover}
                        style={{
                          position: "absolute", top: 8, right: 8,
                          background: "rgba(0,0,0,.72)", border: "none", borderRadius: "50%",
                          width: 26, height: 26, display: "flex", alignItems: "center",
                          justifyContent: "center", cursor: "pointer",
                        }}
                        aria-label="Remove cover"
                      >
                        <X size={13} color="#fff" />
                      </button>
                    </div>
                  ) : (
                    <div className="ps-cover-wrap">
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
                        <Camera size={22} color="var(--ps-dim)" />
                        <span style={{ fontSize: 12, color: "var(--ps-muted)" }}>No cover banner uploaded yet</span>
                      </div>
                    </div>
                  )}
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <label className="ps-btn ps-btn-ghost ps-btn-sm" style={{ cursor: "pointer" }}>
                      <Upload size={13} /> Upload Banner
                      <input type="file" style={{ display: "none" }} accept="image/*" onChange={handleCoverUploadTrigger} disabled={uploading} />
                    </label>
                    <span style={{ fontSize: 11, color: "var(--ps-dim)" }}>JPG, PNG, WEBP · Cropped to 3:1</span>
                    {uploading && <Loader2 size={14} color="var(--ps-red)" style={{ animation: "ps-spin .9s linear infinite" }} />}
                  </div>
                </div>
              </SectionCard>

              {/* Avatar */}
              <SectionCard icon={User} title="Profile Avatar" subtitle="Displayed as a circle everywhere on the site">
                <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
                  <div className="ps-avatar-ring">
                    {avatarUrl
                      ? <img src={avatarUrl} alt="Your avatar" />
                      : <User size={26} color="var(--ps-dim)" />}
                    <label className="ps-avatar-overlay" style={{ cursor: "pointer" }} aria-label="Change avatar">
                      <input type="file" style={{ display: "none" }} accept="image/*" onChange={handleAvatarUpload} disabled={uploading} />
                      <Camera size={18} color="#fff" />
                    </label>
                  </div>
                  <div>
                    <p style={{ fontSize: 13, color: "var(--ps-muted)", lineHeight: 1.65 }}>
                      Click the avatar to upload a new photo.<br />
                      Supports JPG, PNG, WEBP (max 2 MB).
                    </p>
                    {uploading && (
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, color: "var(--ps-red)" }}>
                        <Loader2 size={13} style={{ animation: "ps-spin .9s linear infinite" }} />
                        <span style={{ fontFamily: "var(--ps-fd)", fontSize: 11, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase" }}>Uploading…</span>
                      </div>
                    )}
                  </div>
                </div>
              </SectionCard>
            </div>

            {/* ── SOCIAL ── */}
            <div
              className={`ps-section${activeSection === "social" ? " ps-active" : ""}`}
              id="ps-sec-social"
            >
              <SectionCard icon={Share2} title="Social Links" subtitle="Appear as icons on your public profile card">
                <div className="ps-stack">
                  <SocialRow
                    icon={InstagramIcon}
                    iconBg="linear-gradient(135deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)"
                    label="Instagram" value={instagram}
                    onChange={e => { setInstagram(e.target.value); setDirty(true); }}
                    placeholder="https://instagram.com/yourhandle"
                  />
                  <SocialRow
                    icon={TwitterIcon} iconBg="#1da1f2"
                    label="Twitter / X" value={twitter}
                    onChange={e => { setTwitter(e.target.value); setDirty(true); }}
                    placeholder="https://twitter.com/yourhandle"
                  />
                  <SocialRow
                    icon={DiscordIcon} iconBg="#5865f2"
                    label="Discord" value={discord}
                    onChange={e => { setDiscord(e.target.value); setDirty(true); }}
                    placeholder="https://discord.gg/invite or username"
                  />
                  <SocialRow
                    icon={RedditIcon} iconBg="#ff4500"
                    label="Reddit" value={reddit}
                    onChange={e => { setReddit(e.target.value); setDirty(true); }}
                    placeholder="https://reddit.com/user/you"
                  />
                </div>
              </SectionCard>
            </div>

            {/* ── BADGES ── */}
            <div
              className={`ps-section${activeSection === "badges" ? " ps-active" : ""}`}
              id="ps-sec-badges"
            >
              <SectionCard icon={Award} title="Concert Memory Badges" subtitle="Submit proof to earn verified badges on your profile">
                <div className="ps-proof-pair">

                  {/* Submit form */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <Field label="Concert / Show Name *">
                      <input
                        className="ps-input"
                        value={showName}
                        onChange={e => setShowName(e.target.value)}
                        placeholder="e.g. Bantai Live Mumbai 2025"
                        onKeyDown={e => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            if (!savingProof && !uploadingProof && proofUrl && showName.trim()) {
                              handleSaveProofSubmit(e);
                            }
                          }
                        }}
                      />
                    </Field>

                    <Field label="Proof: Ticket or Live Photo *">
                      {proofPreview ? (
                        <div style={{ position: "relative", height: 114, borderRadius: "var(--ps-rs)", overflow: "hidden", border: "1px solid var(--ps-border)" }}>
                          <img src={proofPreview} alt="Proof preview" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                          <button
                            type="button"
                            onClick={() => { setProofUrl(""); setProofPreview(""); }}
                            style={{
                              position: "absolute", top: 8, right: 8,
                              background: "rgba(0,0,0,.72)", border: "none", borderRadius: "50%",
                              width: 26, height: 26, display: "flex", alignItems: "center",
                              justifyContent: "center", cursor: "pointer",
                            }}
                            aria-label="Remove proof"
                          >
                            <X size={13} color="#fff" />
                          </button>
                        </div>
                      ) : (
                        <label className="ps-upload-zone">
                          <input type="file" style={{ display: "none" }} accept="image/*" onChange={handleProofUpload} disabled={uploadingProof} />
                          {uploadingProof ? (
                            <>
                              <Loader2 size={20} color="var(--ps-red)" style={{ marginBottom: 7, animation: "ps-spin .9s linear infinite" }} />
                              <span style={{ fontFamily: "var(--ps-fd)", fontSize: 11, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", color: "var(--ps-muted)" }}>Uploading…</span>
                            </>
                          ) : (
                            <>
                              <Upload size={20} color="var(--ps-dim)" style={{ marginBottom: 7 }} />
                              <span style={{ fontFamily: "var(--ps-fd)", fontSize: 11, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", color: "var(--ps-muted)" }}>Choose File</span>
                              <span style={{ fontSize: 11, color: "var(--ps-dim)", marginTop: 2 }}>JPG, PNG — up to 5 MB</span>
                            </>
                          )}
                        </label>
                      )}
                    </Field>

                    <button
                      type="button"
                      onClick={handleSaveProofSubmit}
                      className="ps-btn ps-btn-primary ps-btn-full"
                      disabled={savingProof || uploadingProof || !proofUrl || !showName.trim()}
                    >
                      {savingProof
                        ? <><Loader2 size={14} style={{ animation: "ps-spin .9s linear infinite" }} /> Submitting…</>
                        : "Submit Concert Memory"}
                    </button>
                  </div>

                  {/* History */}
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 12 }}>
                      <Clock size={12} color="var(--ps-muted)" />
                      <span style={{ fontFamily: "var(--ps-fd)", fontWeight: 800, fontSize: 11, letterSpacing: ".1em", color: "var(--ps-muted)", textTransform: "uppercase" }}>
                        Submission History
                      </span>
                    </div>
                    {proofsHistory.length === 0 ? (
                      <div className="ps-empty">
                        <Award size={22} color="var(--ps-dim)" style={{ margin: "0 auto 8px", display: "block" }} />
                        <p>No submissions yet.<br />Submit your first concert memory!</p>
                      </div>
                    ) : (
                      <div className="ps-scroll-list">
                        {proofsHistory.map(pr => (
                          <div key={pr.$id} className="ps-history-item">
                            <div style={{ minWidth: 0 }}>
                              <p style={{ fontFamily: "var(--ps-fb)", fontWeight: 600, fontSize: 13, color: "var(--ps-text)", margin: "0 0 2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {pr.show_name}
                              </p>
                              <p style={{ fontSize: 10, color: "var(--ps-muted)", margin: 0 }}>
                                {new Date(pr.created_at).toLocaleDateString()}
                              </p>
                            </div>
                            <span className={`ps-badge ps-badge-${pr.status || "pending"}`}>
                              {pr.status || "pending"}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                </div>
              </SectionCard>
            </div>

            {/* ── NOTIFICATIONS ── */}
            <div
              className={`ps-section${activeSection === "notifications" ? " ps-active" : ""}`}
              id="ps-sec-notifications"
            >
              <SectionCard icon={Bell} title="Notification Preferences" subtitle="Configure in-app and push notification alerts">
                <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                  
                  {/* Device Push Notifications Toggle */}
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <Smartphone size={16} style={{ color: "var(--ps-red)" }} />
                      <h3 className="ps-card-title" style={{ fontSize: 13, margin: 0, color: "var(--ps-text)", opacity: 0.9 }}>
                        Push Notifications
                      </h3>
                    </div>
                    
                    {!push.supported ? (
                      <p style={{ margin: 0, fontSize: 12, color: "#ef4444", background: "rgba(239,68,68,0.08)", padding: "8px 12px", borderRadius: "var(--ps-rs)" }}>
                        Push notifications are not supported on this device/browser combination. (Requires HTTPS or Native App).
                      </p>
                    ) : (
                      <div style={{ background: "var(--ps-surface2)", border: "1px solid var(--ps-border)", borderRadius: "var(--ps-rs)", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                          <div style={{ minWidth: 0, paddingRight: 12 }}>
                            <span style={{ fontSize: 12, fontWeight: 700, color: push.subscribed ? "#10b981" : "var(--ps-muted)" }}>
                              {push.subscribed ? "Subscribed to Push Alerts" : "Push Alerts Disabled"}
                            </span>
                            <p style={{ margin: "2px 0 0", fontSize: 11, color: "var(--ps-muted)", lineHeight: 1.3 }}>
                              Receive native/web push notifications directly on this device.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              if (push.subscribed) {
                                await push.unsubscribe();
                              } else {
                                const res = await push.subscribe();
                                if (!res.ok) {
                                  if (res.reason === "denied") {
                                    alert("Notification permissions denied. Please enable them in your device settings.");
                                  } else {
                                    alert(`Push registration failed: ${res.reason || "unknown error"}`);
                                  }
                                }
                              }
                            }}
                            className="ps-btn ps-btn-sm"
                            style={{
                              background: push.subscribed ? "rgba(239,68,68,0.12)" : "var(--ps-red)",
                              color: push.subscribed ? "#ef4444" : "#fff",
                              border: push.subscribed ? "1px solid rgba(239,68,68,0.2)" : "none",
                              padding: "6px 14px",
                              flexShrink: 0,
                            }}
                            disabled={push.loading}
                          >
                            {push.loading ? (
                              <Loader2 size={13} style={{ animation: "ps-spin .9s linear infinite" }} />
                            ) : push.subscribed ? (
                              "Disable"
                            ) : (
                              "Enable"
                            )}
                          </button>
                        </div>
                        {push.permission === "denied" && (
                          <div style={{ display: "flex", alignItems: "center", gap: 6, color: "#f59e0b", fontSize: 11, background: "rgba(245,158,11,0.06)", padding: "6px 10px", borderRadius: 4 }}>
                            <AlertTriangle size={12} />
                            <span>Notifications blocked. Please grant permissions in app settings manually.</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <hr style={{ border: "none", borderTop: "1px solid var(--ps-border)", margin: 0 }} />

                  {/* Granular Preferences Toggles */}
                  <div>
                    <h3 className="ps-card-title" style={{ fontSize: 13, marginBottom: 10, color: "var(--ps-text)", opacity: 0.8 }}>Granular Toggles</h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                      {[
                        { state: notifyReply, set: setNotifyReply, label: "Replies", sub: "Replies to your forum posts and chat messages" },
                        { state: notifyMention, set: setNotifyMention, label: "Mentions & Tags", sub: "When someone @mentions you in forum or chat" },
                        { state: notifyFollow, set: setNotifyFollow, label: "New Follows", sub: "When another BKP member follows your updates" },
                        { state: notifyStreak, set: setNotifyStreak, label: "Streak Reminders", sub: "Duolingo-style alerts before your streak resets" },
                        { state: notifySystem, set: setNotifySystem, label: "System Alerts", sub: "Security updates and database changes" },
                        { state: notifyBroadcast, set: setNotifyBroadcast, label: "Broadcast Announcements", sub: "Platform broadcasts and quiz releases" },
                      ].map((item, idx) => (
                        <label key={idx} style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer" }}>
                          <input
                            type="checkbox"
                            checked={item.state}
                            onChange={(e) => {
                              item.set(e.target.checked);
                              setDirty(true);
                            }}
                            style={{ marginTop: 3, accentColor: "var(--ps-red)" }}
                          />
                          <div style={{ minWidth: 0 }}>
                            <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "var(--ps-text)" }}>{item.label}</p>
                            <p style={{ margin: 0, fontSize: 11, color: "var(--ps-muted)" }}>{item.sub}</p>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>

                  <hr style={{ border: "none", borderTop: "1px solid var(--ps-border)", margin: 0 }} />

                  {/* Quiet Hours Timezone Scheduling */}
                  <div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                      <h3 className="ps-card-title" style={{ fontSize: 13, margin: 0, color: "var(--ps-text)", opacity: 0.8 }}>Quiet Hours</h3>
                      <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          checked={quietHoursEnabled}
                          onChange={(e) => {
                            setQuietHoursEnabled(e.target.checked);
                            setDirty(true);
                          }}
                          style={{ accentColor: "var(--ps-red)" }}
                        />
                        <span style={{ fontSize: 11, fontWeight: 700, color: "var(--ps-muted)" }}>Enable</span>
                      </label>
                    </div>

                    {quietHoursEnabled && (
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                        <Field label="Start Time (Quiet)">
                          <input
                            type="time"
                            className="ps-input"
                            value={quietHoursStart}
                            onChange={(e) => {
                              setQuietHoursStart(e.target.value);
                              setDirty(true);
                            }}
                            required
                          />
                        </Field>
                        <Field label="End Time (Active)">
                          <input
                            type="time"
                            className="ps-input"
                            value={quietHoursEnd}
                            onChange={(e) => {
                              setQuietHoursEnd(e.target.value);
                              setDirty(true);
                            }}
                            required
                          />
                        </Field>
                        <div style={{ gridColumn: "span 2" }}>
                          <Field label="Timezone">
                            <select
                              className="ps-input"
                              value={quietHoursTimezone}
                              onChange={(e) => {
                                setQuietHoursTimezone(e.target.value);
                                setDirty(true);
                              }}
                              style={{ background: "var(--ps-surface2)", color: "var(--ps-text)", border: "1px solid var(--ps-border)", padding: "8px 10px", borderRadius: "var(--ps-rs)", width: "100%", outline: "none" }}
                            >
                              {["UTC", "America/New_York", "Europe/London", "Asia/Kolkata", "Asia/Tokyo", "Australia/Sydney"].map((tz) => (
                                <option key={tz} value={tz}>{tz}</option>
                              ))}
                            </select>
                          </Field>
                        </div>
                      </div>
                    )}
                  </div>

                </div>
              </SectionCard>
            </div>

            {/* ── Sticky save bar — only shown after changes ── */}
            {dirty && <div className="ps-save-bar">
              <div className="ps-save-status">
                {dirty
                  ? <span>Unsaved changes <span className="ps-unsaved">●</span></span>
                  : <span>All changes <span className="ps-saved">saved</span></span>}
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <button
                  type="button"
                  className="ps-btn ps-btn-ghost"
                  onClick={handleCancel}
                  disabled={saving || uploading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="ps-btn ps-btn-primary ps-save-btn"
                  disabled={saving || uploading}
                >
                  {saving
                    ? <><Loader2 size={14} style={{ animation: "ps-spin .9s linear infinite" }} /> Saving…</>
                    : <><Check size={13} /> Save Profile</>}
                </button>
              </div>
            </div>}

          </div>
        </form>

        {/* ════════════════ RIGHT SIDEBAR ════════════════ */}
        <div className="ps-sidebar">

          {/* Nav card */}
          <div className="ps-card" style={{ padding: 14 }}>
            <div className="ps-sec-head" style={{ marginBottom: 8 }}>Navigate</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              {[
                { id: "identity", icon: FileText, label: "Identity" },
                { id: "appearance", icon: Camera, label: "Appearance" },
                { id: "social", icon: Share2, label: "Social Links" },
                { id: "badges", icon: Award, label: "Badges" },
                { id: "notifications", icon: Bell, label: "Notifications" },
              ].map(({ id, icon: Icon, label }) => (
                <button
                  key={id}
                  className={`ps-nav-item${activeSection === id ? " active" : ""}`}
                  onClick={() => {
                    setActiveSection(id);
                    document.getElementById(`ps-sec-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                >
                  <Icon size={14} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Stats card */}
          {profile && (
            <div className="ps-card" style={{ padding: 14 }}>
              <div className="ps-sec-head">Your Stats</div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div className="ps-ss-row">
                  <span className="ps-ss-lbl">Karma</span>
                  <span className="ps-ss-val" style={{ color: "var(--ps-text)", fontSize: 16 }}>
                    {(profile.karma ?? 0).toLocaleString()}
                  </span>
                </div>
                <div className="ps-ss-row">
                  <span className="ps-ss-lbl">Streak</span>
                  <span className="ps-ss-val" style={{ color: "#ff7b00", fontSize: 16 }}>
                    {profile.streak_days ?? 0}d
                  </span>
                </div>
                <div className="ps-ss-row">
                  <span className="ps-ss-lbl">Total XP</span>
                  <span className="ps-ss-val" style={{ color: "#fbbf24", fontSize: 16 }}>
                    {(profile.xp ?? 0).toLocaleString()}
                  </span>
                </div>
                {profile.join_date && (
                  <div className="ps-ss-row">
                    <span className="ps-ss-lbl">Joined</span>
                    <span style={{ fontSize: 11, color: "var(--ps-text)", fontWeight: 600 }}>
                      {new Date(profile.join_date).toLocaleDateString(undefined, { year: "numeric", month: "short" })}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* View profile link */}
          {profile?.username && (
            <div className="ps-card" style={{ padding: 14 }}>
              <a
                href={`/profile/${profile.username}`}
                style={{
                  display: "flex", alignItems: "center", gap: 8,
                  padding: "9px 12px", background: "var(--ps-surface2)",
                  border: "1px solid var(--ps-border)", borderRadius: "var(--ps-rs)",
                  textDecoration: "none", transition: "border-color var(--ps-trans)",
                  minWidth: 0,
                }}
                onMouseEnter={e => e.currentTarget.style.borderColor = "rgba(208,2,27,.4)"}
                onMouseLeave={e => e.currentTarget.style.borderColor = "var(--ps-border)"}
              >
                <User size={13} color="var(--ps-muted)" style={{ flexShrink: 0 }} />
                <span style={{ fontFamily: "var(--ps-fd)", fontSize: 12, fontWeight: 700, letterSpacing: ".05em", textTransform: "uppercase", color: "var(--ps-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>
                  View Public Profile
                </span>
              </a>
            </div>
          )}

        </div>
        {/* end sidebar */}

      </div>
      {/* end layout */}

      {/* ════════ AVATAR CROP MODAL ════════ */}
      {showCropModal && createPortal(
        <div className="ps-modal-overlay">
          <div className="ps-modal">
            <div className="ps-modal-accent" />
            <div style={{ marginBottom: 18, paddingTop: 2 }}>
              <div style={{ fontFamily: "var(--ps-fd)", fontWeight: 700, fontSize: 10, letterSpacing: ".25em", color: "var(--ps-red)", textTransform: "uppercase", marginBottom: 3 }}>
                Photo Editor
              </div>
              <h3 style={{ fontFamily: "var(--ps-fd)", fontWeight: 900, fontSize: 21, letterSpacing: ".05em", color: "var(--ps-text)", textTransform: "uppercase", margin: 0 }}>
                Crop Avatar
              </h3>
              <p style={{ fontFamily: "var(--ps-fb)", fontSize: 11, color: "var(--ps-muted)", marginTop: 3 }}>
                Drag to reposition · Scroll or pinch to zoom
              </p>
            </div>

            {/* Viewport */}
            <div
              ref={viewportRef}
              style={{
                width: "100%", aspectRatio: "1", maxWidth: 290,
                margin: "0 auto 16px", background: "#000",
                border: "1px solid var(--ps-border)", borderRadius: "var(--ps-rs)",
                overflow: "hidden", cursor: isDragging ? "grabbing" : "grab",
                position: "relative", display: "flex", alignItems: "center",
                justifyContent: "center", userSelect: "none",
              }}
              onMouseDown={handleMouseDown} onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp}
              onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd}
            >
              <img
                src={cropImageSrc} alt="Crop preview" onLoad={handleImageLoad}
                style={{
                  width: `${imgDims.width}px`, height: `${imgDims.height}px`,
                  transform: `translate(${position.x}px,${position.y}px) scale(${zoom})`,
                  transformOrigin: "center",
                  transition: isDragging ? "none" : "transform .1s",
                  pointerEvents: "none", userSelect: "none",
                }}
              />
              <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
                <div style={{
                  width: "74%", aspectRatio: "1", borderRadius: "50%",
                  border: "2px solid var(--ps-red)",
                  boxShadow: "0 0 0 9999px rgba(0,0,0,.55)",
                }} />
              </div>
            </div>

            {/* Zoom */}
            <div style={{ marginBottom: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
                <label className="ps-label" style={{ margin: 0 }}>Zoom</label>
                <span style={{ fontSize: 11, color: "var(--ps-muted)" }}>{zoom.toFixed(2)}×</span>
              </div>
              <input type="range" className="ps-range" min="1" max="3" step="0.01" value={zoom} onChange={e => setZoom(parseFloat(e.target.value))} />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <button type="button" className="ps-btn ps-btn-ghost" onClick={() => setShowCropModal(false)} disabled={croppingAndUploading}>
                Cancel
              </button>
              <button type="button" className="ps-btn ps-btn-primary" onClick={handleCropAndSave} disabled={croppingAndUploading}>
                {croppingAndUploading
                  ? <><Loader2 size={14} style={{ animation: "ps-spin .9s linear infinite" }} /> Saving…</>
                  : "Crop & Save"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ════════ COVER CROP MODAL ════════ */}
      <CoverCropModal
        isOpen={showCoverCropModal}
        imageSrc={coverCropImageSrc}
        fileType={coverCropFileType}
        onClose={() => setShowCoverCropModal(false)}
        onConfirm={handleCoverCropConfirm}
        outputWidth={2400}
        outputHeight={800}
      />

      {/* ════════ CUSTOM CONFIRM MODAL ════════ */}
      {confirmModal.isOpen && createPortal(
        <div className="ps-modal-overlay" style={{ zIndex: 10000 }}>
          <div className="ps-modal" style={{ maxWidth: 400 }}>
            <div className="ps-modal-accent" />
            <div style={{ marginBottom: 18, paddingTop: 2 }}>
              <div style={{ fontFamily: "var(--ps-fd)", fontWeight: 700, fontSize: 10, letterSpacing: ".25em", color: "var(--ps-red)", textTransform: "uppercase", marginBottom: 3 }}>
                Confirmation
              </div>
              <h3 style={{ fontFamily: "var(--ps-fd)", fontWeight: 900, fontSize: 21, letterSpacing: ".05em", color: "var(--ps-text)", textTransform: "uppercase", margin: 0 }}>
                {confirmModal.title}
              </h3>
              <p style={{ fontFamily: "var(--ps-fb)", fontSize: 13, color: "var(--ps-muted)", marginTop: 8, lineHeight: "1.5" }}>
                {confirmModal.message}
              </p>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <button
                type="button"
                className="ps-btn ps-btn-ghost"
                onClick={() => setConfirmModal(p => ({ ...p, isOpen: false }))}
              >
                Cancel
              </button>
              <button
                type="button"
                className="ps-btn ps-btn-primary"
                onClick={() => {
                  if (confirmModal.onConfirm) {
                    confirmModal.onConfirm();
                  }
                  setConfirmModal(p => ({ ...p, isOpen: false }));
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}