import { useState, useEffect, useCallback, useMemo } from "react";

// ================================================================
// CONFIG
// ================================================================
const API_URL =
  "https://script.google.com/macros/s/AKfycbxm6h9IwwTUSwOtomG8jTxe5XmGUOxneBrsmSCJPvMyzAkXVxyGhyJh-s5l_3fw-sc-/exec";
const CLASS_DURATION = 60;

// ================================================================
// SAFE FIELD GETTER
// ================================================================
function g(row, ...keys) {
  for (const k of keys) {
    const found = Object.keys(row).find(
      (rk) => rk.trim().toLowerCase() === k.trim().toLowerCase()
    );
    if (found !== undefined) {
      const val = String(row[found] ?? "").trim();
      if (val !== "") return val;
    }
  }
  return "";
}

// ================================================================
// APPROVAL NORMALIZE
// ================================================================
function getApproval(row) {
  const raw = g(row, "Approval", "approval", "Status", "Leave Status", "status");
  const v = String(raw).trim().toLowerCase();

  if (v.startsWith("approved")) return "Approved";
  if (v.startsWith("rejected")) return "Rejected";
  if (v === "pending" || v === "") return "Pending";

  return raw || "Pending";
}

// ================================================================
// VALID ROW
// ================================================================
function isValid(row) {
  // Ensure full dataset is rendered without dropping empty fields
  return true;
}

// ================================================================
// HELPERS
// ================================================================
function extractTime(batch) {
  const m = String(batch || "").match(/(\d{1,2}):(\d{2})\s?(AM|PM)/i);
  if (!m) return null;
  let h = parseInt(m[1]),
    min = parseInt(m[2]);
  const p = m[3].toUpperCase();
  if (p === "PM" && h !== 12) h += 12;
  if (p === "AM" && h === 12) h = 0;
  return { hour: h, minute: min };
}

function getStatus(row) {
  const apiStatus = g(row, "status", "Status");
  if (apiStatus) {
    const s = apiStatus.toUpperCase();
    if (s === "LIVE") return "LIVE";
    if (s === "UPCOMING") return "UPCOMING";
    if (s === "COMPLETED" || s === "ENDED") return "ENDED";
  }
  const batch = g(row, "BatchTime", "Batch", "batch");
  const t = extractTime(batch);
  if (!t) return "ENDED";
  const now = new Date();
  const s = new Date();
  s.setHours(t.hour, t.minute, 0, 0);
  const d = (now - s) / 60000;
  if (d >= 0 && d <= CLASS_DURATION) return "LIVE";
  if (d < 0) return "UPCOMING";
  return "ENDED";
}

function minsLeft(row) {
  const batch = g(row, "BatchTime", "Batch", "batch");
  const t = extractTime(batch);
  if (!t) return null;
  const s = new Date();
  s.setHours(t.hour, t.minute, 0, 0);
  return Math.round((s - new Date()) / 60000);
}

function fmtDate(v) {
  if (!v) return "—";
  const d = new Date(v);
  return isNaN(d)
    ? String(v)
    : d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
}

function fmtClock(d) {
  return d
    ? new Date(d).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    })
    : "";
}

async function apiCall(method, body = {}) {

  const res = await fetch(API_URL, {
    method,
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { success: true };
  }
}

function exportCSV(rows, toast) {
  if (!rows.length) return toast("Koi data nahi", "er");
  const skip = ["meet", "status", "time"];
  const keys = Object.keys(rows[0]).filter(
    (k) => !skip.includes(k.toLowerCase())
  );
  const csv = [
    keys.join(","),
    ...rows.map((r) =>
      keys.map((k) => `"${String(r[k] ?? "").replace(/"/g, '""')}"`).join(",")
    ),
  ].join("\n");
  const a = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })),
    download: "artho_students.csv",
  });
  a.click();
  toast("CSV download ho gaya!", "ok");
}

// ================================================================
// CSS
// ================================================================
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@500&display=swap');
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
:root{
  --bg:#E8EDFF;--bg2:rgba(255,255,255,0.78);--sf:rgba(255,255,255,0.92);--sf2:#eef1ff;--sf3:#dde3ff;
  --br:rgba(79,110,247,0.12);--br2:rgba(79,110,247,0.22);
  --blue:#4F6EF7;--indigo:#3B5BDB;--green:#059669;--amber:#d97706;
  --red:#dc2626;--red2:#b91c1c;--slate:#475569;--purple:#7c3aed;
  --tx:#0f172a;--tx2:#334155;--tx3:#64748b;
  --glow-blue:rgba(79,110,247,0.35);--glow-green:rgba(5,150,105,0.3);
  --f:'Outfit',sans-serif;--mono:'JetBrains Mono',monospace;
  --r:18px;--r2:22px;
}
*{font-family:var(--f)}
body{
  background:
    radial-gradient(ellipse at 15% 20%, rgba(79,110,247,0.18) 0%, transparent 50%),
    radial-gradient(ellipse at 85% 80%, rgba(59,91,219,0.14) 0%, transparent 50%),
    radial-gradient(ellipse at 50% 50%, rgba(124,58,237,0.06) 0%, transparent 60%),
    #E8EDFF;
  background-attachment:fixed;
  color:var(--tx);min-height:100vh;overflow-x:hidden
}
::-webkit-scrollbar{width:6px;height:6px}
::-webkit-scrollbar-thumb{background:rgba(0,0,0,0.15);border-radius:10px}

.root{display:flex;min-height:100vh;padding:12px;gap:16px;box-sizing:border-box}
.side{width:250px;flex-shrink:0;background:var(--bg2);backdrop-filter:blur(24px);border:1px solid rgba(255,255,255,0.8);border-radius:24px;box-shadow:0 12px 32px -12px rgba(0,0,0,0.06);position:sticky;top:12px;height:calc(100vh - 24px);z-index:200;display:flex;flex-direction:column;overflow:hidden}
.wrap{flex:1;display:flex;flex-direction:column;min-height:100vh;min-width:0;position:relative}

/* SIDEBAR */
.s-top{padding:16px 14px;border-bottom:1px solid var(--br);display:flex;align-items:center;gap:10px}
.s-logo{width:34px;height:34px;border-radius:9px;background:linear-gradient(135deg,var(--blue),var(--indigo));display:flex;align-items:center;justify-content:center;font-weight:800;font-size:16px;flex-shrink:0;color:#fff}
.s-brand{font-size:13px;font-weight:700;line-height:1.2}
.s-brand small{display:block;font-size:10px;color:var(--tx3);font-weight:400}
.s-nav{flex:1;padding:10px 8px;overflow-y:auto}
.s-sec{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.14em;color:var(--tx3);padding:10px 10px 4px}
.s-item{display:flex;align-items:center;gap:9px;padding:9px 10px;border-radius:9px;cursor:pointer;font-size:13px;font-weight:500;color:var(--tx2);transition:all .15s;margin-bottom:2px;user-select:none}
.s-item:hover{background:var(--sf);color:var(--tx)}
.s-item.on{background:rgba(59,130,246,.13);color:var(--blue);border:1px solid rgba(59,130,246,.18)}
.nbadge{margin-left:auto;font-size:10px;font-weight:700;padding:1px 7px;border-radius:20px;background:var(--sf3);color:var(--tx2)}
.nbadge.g{background:rgba(16,185,129,.14);color:var(--green)}
.nbadge.a{background:rgba(245,158,11,.14);color:var(--amber)}
.nbadge.r{background:rgba(239,68,68,.14);color:var(--red)}
.s-foot{padding:10px 8px;border-top:1px solid var(--br)}
.s-info{font-size:11px;color:var(--tx3);padding:7px 10px;line-height:1.85}
.s-info b{color:var(--tx2)}
.cg{color:var(--green)}.ca{color:var(--amber)}.cr{color:var(--red)}

/* BATCH TABLE IN SIDEBAR */
.batch-sec{margin-top:8px;padding:0 10px}
.batch-title{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.14em;color:var(--tx3);margin-bottom:5px}
.batch-table{width:100%;border-collapse:collapse}
.batch-table tr:not(:last-child) td{border-bottom:1px solid var(--br)}
.batch-table td{padding:4px 0;font-size:11px;line-height:1.4}
.bname{color:var(--tx2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:130px}
.bcnt{color:var(--blue);font-family:var(--mono);font-weight:700;text-align:right}

/* TOPBAR */
.topbar{height:68px;background:var(--bg2);backdrop-filter:blur(30px);border:1px solid rgba(255,255,255,0.7);border-radius:20px;margin-bottom:20px;box-shadow:0 8px 30px -10px rgba(0,0,0,0.04);padding:0 24px;display:flex;align-items:center;gap:11px;position:sticky;top:12px;z-index:100;flex-shrink:0}
.t-title{font-size:15px;font-weight:700}
.t-sub{font-size:11px;color:var(--tx3)}
.t-r{margin-left:auto;display:flex;align-items:center;gap:8px}
.pill{display:flex;align-items:center;gap:6px;border-radius:20px;padding:4px 11px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap}
.pill-g{background:rgba(16,185,129,.1);border:1px solid rgba(16,185,129,.22);color:var(--green)}
.pill-a{background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.2);color:var(--amber)}
.pill-r{background:rgba(239,68,68,.1);border:1px solid rgba(239,68,68,.2);color:var(--red)}
.ldot{width:7px;height:7px;border-radius:50%;background:var(--green);animation:lp 1.5s ease-in-out infinite}
@keyframes lp{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(.65)}}
.clk{font-family:var(--mono);font-size:12px;color:var(--tx2);background:var(--sf);border:1px solid var(--br);border-radius:7px;padding:5px 10px}
.tbtn{display:flex;align-items:center;gap:5px;background:var(--sf);border:1px solid var(--br);border-radius:8px;color:var(--tx2);cursor:pointer;font-size:12px;font-weight:500;padding:6px 12px;transition:all .15s}
.tbtn:hover{border-color:var(--blue);color:var(--blue)}
.tbtn.sp svg{animation:spin .7s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}

/* PAGE */
.page{padding:20px;flex:1;animation:fu .22s ease}
@keyframes fu{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
.ph{display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:9px;margin-bottom:17px}
.ptitle{font-size:19px;font-weight:800;letter-spacing:-.02em}
.psub{font-size:12px;color:var(--tx3);margin-top:3px}

/* STAT CARDS */
.sgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:11px;margin-bottom:17px}
.sc{background:var(--sf);backdrop-filter:blur(24px);border:1px solid rgba(255,255,255,0.8);box-shadow:0 8px 24px -10px rgba(0,0,0,0.04);border-radius:var(--r);padding:20px;position:relative;overflow:hidden;transition:all .3s cubic-bezier(0.16,1,0.3,1);cursor:default}
.sc:hover{transform:translateY(-5px) scale(1.015);box-shadow:0 16px 36px -10px rgba(0,0,0,0.08)}
.sc::before{content:'';position:absolute;top:0;left:0;right:0;height:4px;border-radius:var(--r) var(--r) 0 0}
.sc-bl::before{background:linear-gradient(90deg,var(--blue),transparent)}
.sc-gr::before{background:linear-gradient(90deg,var(--green),transparent)}
.sc-am::before{background:linear-gradient(90deg,var(--amber),transparent)}
.sc-re::before{background:linear-gradient(90deg,var(--red),transparent)}
.sc-pu::before{background:linear-gradient(90deg,var(--purple),transparent)}
.scn{font-family:var(--mono);font-size:28px;font-weight:700;line-height:1;margin-bottom:3px}
.sc-bl .scn{color:var(--blue)}.sc-gr .scn{color:var(--green)}.sc-am .scn{color:var(--amber)}.sc-re .scn{color:var(--red)}.sc-pu .scn{color:var(--purple)}
.scl{font-size:11px;color:var(--tx3)}

/* TOOLBAR */
.tbar{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:13px;align-items:center}
.sbox{position:relative;flex:1;min-width:180px}
.sbox svg{position:absolute;left:10px;top:50%;transform:translateY(-50%);color:var(--tx3);pointer-events:none}
.sinp{width:100%;background:var(--sf);border:1px solid var(--br);border-radius:9px;color:var(--tx);font-size:13px;padding:8px 10px 8px 32px;outline:none;transition:border-color .15s}
.sinp::placeholder{color:var(--tx3)}
.sinp:focus{border-color:var(--blue)}
.ftabs{display:flex;gap:3px;background:var(--sf);border:1px solid var(--br);border-radius:9px;padding:3px;flex-wrap:wrap}
.ft{background:transparent;border:none;border-radius:6px;color:var(--tx3);cursor:pointer;font-size:11.5px;font-weight:600;padding:5px 10px;transition:all .15s;white-space:nowrap}
.ft.on{background:var(--sf2);color:var(--tx);box-shadow:0 1px 3px rgba(0,0,0,.1)}
.ft.fg.on{color:var(--green)}.ft.fa.on{color:var(--amber)}.ft.fb.on{color:var(--blue)}.ft.fr.on{color:var(--red)}
.srt{background:var(--sf);border:1px solid var(--br);border-radius:9px;color:var(--tx2);font-size:12px;padding:8px 10px;outline:none;cursor:pointer}
.vg{display:flex;gap:3px;background:var(--sf);border:1px solid var(--br);border-radius:9px;padding:3px}
.vb{background:transparent;border:none;border-radius:6px;color:var(--tx3);cursor:pointer;padding:5px 8px;transition:all .15s;display:flex;align-items:center}
.vb.on{background:var(--sf2);color:var(--tx)}

/* TABLE */
.tw{background:var(--sf);border:1px solid var(--br);border-radius:var(--r);overflow:hidden}
.ts{overflow-x:auto}
table{width:100%;border-collapse:collapse}
thead{background:var(--sf2)}
th{padding:9px 12px;text-align:left;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:var(--tx3);white-space:nowrap;border-bottom:1px solid var(--br)}
td{padding:10px 12px;font-size:12.5px;color:var(--tx2);border-bottom:1px solid var(--br);vertical-align:middle}
tr:last-child td{border-bottom:none}
tr:hover td{background:rgba(0,0,0,.03)}
tr.busy-tr td{opacity:.5;pointer-events:none}
.tdn{color:var(--tx);font-weight:600}
.tdm{font-family:var(--mono);font-size:11px}
.tda{display:flex;gap:4px;align-items:center}

/* CARDS */
.cgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(285px,1fr));gap:18px}
.cgrid > *:nth-child(1){animation-delay:0.04s}.cgrid > *:nth-child(2){animation-delay:0.08s}.cgrid > *:nth-child(3){animation-delay:0.12s}.cgrid > *:nth-child(4){animation-delay:0.16s}
.cc{background:var(--sf);backdrop-filter:blur(24px);border:1px solid rgba(255,255,255,0.8);box-shadow:0 6px 20px -8px rgba(0,0,0,0.04);border-radius:var(--r2);padding:22px;position:relative;overflow:hidden;transition:all .3s cubic-bezier(0.16,1,0.3,1);animation:fua .4s cubic-bezier(0.16,1,0.3,1) both}
.cc:hover{transform:translateY(-6px);box-shadow:0 16px 36px -8px rgba(0,0,0,0.1)}
@keyframes fua{from{opacity:0;transform:translateY(24px) scale(0.96)}to{opacity:1;transform:translateY(0) scale(1)}}
.cc.is-live{border-color:rgba(16,185,129,.28)}
.cc.is-upcoming{border-color:rgba(245,158,11,.2)}
.cc.is-rejected{border-color:rgba(239,68,68,.2);background:rgba(239,68,68,.03)}
.cc.busy-c{opacity:.55;pointer-events:none}
.cst{position:absolute;top:0;left:0;right:0;height:3px;border-radius:16px 16px 0 0}
.is-live .cst{background:linear-gradient(90deg,var(--green),transparent)}
.is-upcoming .cst{background:linear-gradient(90deg,var(--amber),transparent)}
.is-ended .cst{background:linear-gradient(90deg,var(--slate),transparent)}
.is-rejected .cst{background:linear-gradient(90deg,var(--red),transparent)}
.ch{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:11px;gap:7px}
.cname{font-size:15px;font-weight:700;color:var(--tx);line-height:1.2}
.cemail{font-size:11px;color:var(--tx3);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:170px}
.cm{display:flex;flex-direction:column;gap:6px;margin-bottom:12px}
.mr{display:flex;align-items:center;gap:6px;font-size:11.5px;color:var(--tx3)}
.mv{color:#94a3b8}
.cf{border-top:1px solid var(--br);padding-top:11px;display:flex;gap:5px;flex-wrap:wrap}

/* BATCH GROUP */
.bgroup{background:var(--sf2);border-radius:var(--r2);margin-bottom:14px;overflow:hidden}
.bgroup-hd{padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:8px}
.bgroup-hd-live{background:rgba(16,185,129,.07);border-bottom:1px solid rgba(16,185,129,.15)}
.bgroup-hd-upcoming{background:rgba(245,158,11,.06);border-bottom:1px solid rgba(245,158,11,.12)}
.bgroup-name{font-weight:700;font-size:13px;display:flex;align-items:center;gap:8px}
.bgroup-count{font-family:var(--mono);font-size:11px;font-weight:700;border-radius:20px;padding:2px 10px}
.bgroup-count-live{color:var(--green);background:rgba(16,185,129,.1);border:1px solid rgba(16,185,129,.2)}
.bgroup-count-upcoming{color:var(--amber);background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.2)}
.bgroup-body{padding:14px}

/* BUTTONS */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;border-radius:999px;border:none;cursor:pointer;font-size:12.5px;font-weight:600;padding:9px 18px;text-decoration:none;transition:all .2s cubic-bezier(0.16,1,0.3,1);white-space:nowrap;flex-shrink:0;line-height:1}
.btn:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 6px 14px -4px rgba(0,0,0,0.12)}
.btn:active:not(:disabled){transform:scale(0.95)}
.btn:disabled{opacity:.4;cursor:not-allowed}
.b-live{background:var(--green);color:#052e16;box-shadow:0 2px 10px rgba(16,185,129,.28)}
.b-live:hover:not(:disabled){background:#059669}
.b-gh{background:var(--sf2);color:var(--tx2);border:1px solid var(--br)}
.b-gh:hover:not(:disabled){border-color:var(--blue);color:var(--blue)}
.b-ok{background:rgba(16,185,129,.1);color:var(--green);border:1px solid rgba(16,185,129,.22)}
.b-ok:hover:not(:disabled){background:var(--green);color:#052e16}
.b-no{background:rgba(245,158,11,.09);color:var(--amber);border:1px solid rgba(245,158,11,.2)}
.b-no:hover:not(:disabled){background:var(--amber);color:#1c1100}
.b-del{background:rgba(239,68,68,.08);color:#f87171;border:1px solid rgba(239,68,68,.16)}
.b-del:hover:not(:disabled){background:var(--red2);color:#fff;border-color:var(--red2)}
.b-dis{background:var(--sf2);color:var(--tx3);cursor:not-allowed;flex:1}
.fx{flex:1}.sm{padding:6px 12px;font-size:11.5px;border-radius:999px}.xs{padding:4px 10px;font-size:11px;border-radius:999px}

/* BADGES */
.badge{display:inline-flex;align-items:center;gap:3px;border-radius:20px;font-size:10px;font-weight:700;padding:2px 8px;text-transform:uppercase;letter-spacing:.04em;white-space:nowrap}
.bLIVE{background:rgba(16,185,129,.12);color:var(--green);border:1px solid rgba(16,185,129,.24)}
.bUPCOMING{background:rgba(245,158,11,.1);color:var(--amber);border:1px solid rgba(245,158,11,.2)}
.bENDED{background:rgba(71,85,105,.14);color:var(--slate);border:1px solid rgba(71,85,105,.18)}
.bApproved{background:rgba(59,130,246,.1);color:var(--blue);border:1px solid rgba(59,130,246,.2)}
.bPending{background:rgba(245,158,11,.1);color:var(--amber);border:1px solid rgba(245,158,11,.2)}
.bRejected{background:rgba(239,68,68,.12);color:var(--red);border:1px solid rgba(239,68,68,.25)}
.bd{width:5px;height:5px;border-radius:50%;background:currentColor;flex-shrink:0}
.bLIVE .bd{animation:lp 1.4s ease-in-out infinite}
.cd{font-family:var(--mono);font-size:10.5px;color:var(--amber);background:rgba(245,158,11,.08);border:1px solid rgba(245,158,11,.14);border-radius:5px;padding:1px 6px}

/* MODAL */
.ov{position:fixed;inset:0;background:rgba(0,0,0,.75);backdrop-filter:blur(5px);z-index:1000;display:flex;align-items:center;justify-content:center;padding:16px;animation:fu .15s ease}
.modal{background:var(--sf);border:1px solid var(--br2);border-radius:18px;width:100%;max-width:500px;max-height:90vh;overflow-y:auto;box-shadow:0 24px 80px rgba(0,0,0,.15)}
.mhd{padding:15px 20px;border-bottom:1px solid var(--br);display:flex;align-items:flex-start;justify-content:space-between;position:sticky;top:0;background:var(--sf);z-index:2;border-radius:18px 18px 0 0;gap:9px}
.mt{font-size:15px;font-weight:700}.ms{font-size:11px;color:var(--tx3);margin-top:2px}
.mbody{padding:18px 20px}
.xb{background:var(--sf2);border:1px solid var(--br);border-radius:7px;color:var(--tx2);cursor:pointer;width:28px;height:28px;display:flex;align-items:center;justify-content:center;transition:all .15s;flex-shrink:0}
.xb:hover{border-color:var(--red);color:var(--red)}
.dg{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.di{background:var(--sf2);border-radius:8px;padding:10px}
.dl{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.11em;color:var(--tx3);margin-bottom:3px}
.dv{font-size:12.5px;color:var(--tx);font-weight:500;word-break:break-all}
.mact{display:flex;gap:7px;margin-top:13px;flex-wrap:wrap}

/* CONFIRM */
.cmo{background:var(--sf);border:1px solid rgba(239,68,68,.22);border-radius:14px;padding:22px;max-width:355px;width:100%;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.15)}
.cion{font-size:32px;margin-bottom:9px}.ctitle{font-size:15px;font-weight:700;margin-bottom:5px}
.csub{font-size:12px;color:var(--tx3);margin-bottom:17px;line-height:1.55}
.cbtns{display:flex;gap:8px;justify-content:center}

/* PROGRESS */
.pb{height:5px;background:var(--sf3);border-radius:3px;overflow:hidden;margin-top:4px}
.pf{height:100%;border-radius:3px;transition:width .4s ease}

/* ERROR / DEBUG */
.ebox{background:rgba(239,68,68,.07);border:1px solid rgba(239,68,68,.2);border-radius:9px;padding:12px 15px;color:#f87171;font-size:12.5px;display:flex;align-items:flex-start;gap:8px;margin:13px 20px 0;line-height:1.5}
.dbg{background:rgba(59,130,246,.07);border:1px solid rgba(59,130,246,.2);border-radius:9px;padding:12px 16px;margin:12px 20px 0;font-size:12px;color:var(--tx2);line-height:1.7}
.dbg b{color:var(--blue)}.dbg code{font-family:var(--mono);font-size:10.5px;background:var(--sf2);padding:1px 5px;border-radius:4px;color:var(--amber)}

/* TOAST */
.twrp{position:fixed;bottom:18px;right:18px;z-index:2000;display:flex;flex-direction:column;gap:6px;pointer-events:none}
.tst{background:var(--sf2);border:1px solid var(--br2);border-radius:10px;padding:9px 13px;font-size:12.5px;font-weight:500;color:var(--tx);box-shadow:0 6px 22px rgba(0,0,0,.1);display:flex;align-items:center;gap:8px;animation:si .22s ease;min-width:200px;pointer-events:all}
@keyframes si{from{opacity:0;transform:translateX(20px)}to{opacity:1;transform:translateX(0)}}
.tst.ok{border-color:rgba(16,185,129,.28);background:rgba(16,185,129,.07)}
.tst.er{border-color:rgba(239,68,68,.28);background:rgba(239,68,68,.07)}
.tst.inf{border-color:rgba(59,130,246,.22)}

/* SKELETON */
.sk{background:linear-gradient(90deg,var(--sf2) 25%,var(--sf3) 50%,var(--sf2) 75%);background-size:200%;animation:sk 1.4s ease-in-out infinite;border-radius:6px}
@keyframes sk{0%{background-position:200%}100%{background-position:-200%}}
.skc{background:var(--sf);border:1px solid var(--br);border-radius:var(--r2);padding:16px}

/* EMPTY */
.emp{text-align:center;padding:46px 20px;color:var(--tx3);grid-column:1/-1}
.ei{font-size:38px;margin-bottom:8px;opacity:.45}
.et{font-size:14px;font-weight:700;color:var(--tx2);margin-bottom:4px}

/* PAGINATION */
.pag{display:flex;justify-content:center;align-items:center;gap:9px;margin-top:15px}
.pagi{font-size:11.5px;color:var(--tx3);font-family:var(--mono)}
`;

// ── ICONS ────────────────────────────────────────────────────
const Ic = {
  dash: (<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></svg>),
  stu: (<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>),
  live: (<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><polygon points="10 8 16 12 10 16 10 8" /></svg>),
  rej: (<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>),
  stat: (<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" /></svg>),
  srch: (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>),
  grid: (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></svg>),
  list: (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /></svg>),
  ref: (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" /></svg>),
  eye: (<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>),
  x: (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>),
  chk: (<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12" /></svg>),
  clk2: (<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>),
  vid: (<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="23 7 16 12 23 17 23 7" /><rect x="1" y="5" width="15" height="14" rx="2" /></svg>),
  del: (<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>),
  dl: (<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>),
  cl: (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6" /></svg>),
  cr: (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6" /></svg>),
  al: (<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>),
  wa: (<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" /></svg>),
};

// ── SMALL COMPONENTS ─────────────────────────────────────────
function useToast() {
  const [list, set] = useState([]);
  const add = useCallback((msg, type = "inf") => {
    const id = Date.now() + Math.random();
    set((p) => [...p, { id, msg, type }]);
    setTimeout(() => set((p) => p.filter((x) => x.id !== id)), 3200);
  }, []);
  return { list, add };
}

function Clock() {
  const [t, set] = useState(new Date());
  useEffect(() => {
    const iv = setInterval(() => set(new Date()), 1000);
    return () => clearInterval(iv);
  }, []);
  return (
    <div className="clk">
      {t.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
    </div>
  );
}

function SBadge({ status }) {
  const s = (status || "ENDED").toUpperCase();
  const m = { LIVE: "Live", UPCOMING: "Soon", ENDED: "Ended" };
  return (
    <span className={`badge b${s === "COMPLETED" ? "ENDED" : s}`}>
      <span className="bd" />
      {m[s] || "Ended"}
    </span>
  );
}

function ABadge({ val }) {
  const v = val ? val.trim() : "Pending";
  const normalized = v.charAt(0).toUpperCase() + v.slice(1).toLowerCase();
  const display = ["Approved", "Rejected", "Pending"].includes(normalized) ? normalized : v;
  return <span className={`badge b${display}`}>{display}</span>;
}

function Skeletons() {
  return (
    <div className="cgrid">
      {[...Array(6)].map((_, i) => (
        <div key={i} className="skc">
          <div className="sk" style={{ width: 60, height: 18, borderRadius: 20, marginBottom: 11 }} />
          <div className="sk" style={{ width: "74%", height: 15, marginBottom: 5 }} />
          <div className="sk" style={{ width: "50%", height: 11, marginBottom: 12 }} />
          <div className="sk" style={{ width: "87%", height: 10, marginBottom: 7 }} />
          <div className="sk" style={{ width: "100%", height: 32, borderRadius: 8, marginTop: 10 }} />
        </div>
      ))}
    </div>
  );
}

// ── MODAL ────────────────────────────────────────────────────
function Modal({ s, colNames, onClose, onApprove, onReject, onDelete, onUpdateMeet, busy }) {
  const status = getStatus(s);
  const appr = getApproval(s);
  const email = g(s, "Email", "email");
  const phone = g(s, "WhatsApp Number", "WhatsApp", "Phone", "Mobile", "whatsapp");
  const name = g(s, "Name", "Name2", "Student Name", "name");
  const fields = colNames
    .filter((k) => !["meetLink", "meet", "status", "time", "rowNumber", "row"].includes(k.toLowerCase()))
    .map((k) => [k, String(s[k] ?? "—")]);
  const [meetVal, setMeetVal] = useState(s.meetLink || s.meet || "");

  return (
    <div className="ov" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="mhd">
          <div>
            <div className="mt">{name || "Student"}</div>
            <div className="ms">{email} · Row #{s.rowNumber || s.row}</div>
          </div>
          <div style={{ display: "flex", gap: 7, alignItems: "center" }}>
            <ABadge val={appr} />
            <SBadge status={status} />
            <button className="xb" onClick={onClose}>{Ic.x}</button>
          </div>
        </div>
        <div className="mbody">
          <div style={{ display: "flex", gap: "8px", marginBottom: "12px" }}>
            <input
              type="text"
              className="sinp"
              style={{ flex: 1, padding: "8px 12px" }}
              placeholder="Paste Meet Link here..."
              value={meetVal}
              onChange={(e) => setMeetVal(e.target.value)}
            />
            <button className="btn b-gh" onClick={() => onUpdateMeet(s, meetVal)} disabled={!!busy}>
              {busy === "meet" ? "..." : "Update Link"}
            </button>
          </div>
          {(s.meetLink || s.meet) && status === "LIVE" && (
            <a href={s.meetLink || s.meet} target="_blank" rel="noreferrer" className="btn b-live" style={{ width: "100%", marginBottom: 12 }}>
              {Ic.vid} Join Live Class Now
            </a>
          )}
          {phone && (
            <a href={`https://wa.me/91${phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="btn b-gh"
              style={{ width: "100%", marginBottom: 12, color: "#25d366", borderColor: "rgba(37,211,102,.25)" }}>
              {Ic.wa} WhatsApp: {phone}
            </a>
          )}
          <div className="dg">
            {fields.map(([lbl, val]) => (
              <div key={lbl} className="di">
                <div className="dl">{lbl}</div>
                <div className="dv" style={{
                  color: lbl.toLowerCase().includes("approv")
                    ? val === "Rejected" ? "var(--red)" : val === "Approved" ? "var(--blue)" : "var(--amber)"
                    : "var(--tx)",
                }}>{val}</div>
              </div>
            ))}
          </div>
          <div className="mact">
            {appr !== "Approved" && (
              <button className="btn b-ok fx" onClick={onApprove} disabled={!!busy}>
                {Ic.chk} {busy === "approve" ? "Ho raha hai..." : "Approve"}
              </button>
            )}
            {appr !== "Rejected" && (
              <button className="btn b-no fx" onClick={onReject} disabled={!!busy}>
                {Ic.x} {busy === "reject" ? "Ho raha hai..." : "Reject"}
              </button>
            )}

            <button className="btn b-del" onClick={onDelete} disabled={!!busy}>
              {Ic.del} {busy === "delete" ? "..." : "Delete"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── CONFIRM ───────────────────────────────────────────────────
function Confirm({ name, onYes, onNo, busy }) {
  return (
    <div className="ov" onClick={(e) => e.target === e.currentTarget && onNo()}>
      <div className="cmo">
        <div className="cion" style={{ fontSize: 28, color: "var(--red)", opacity: 0.7 }}>✕</div>
        <div className="ctitle">"{name}" delete karein?</div>
        <div className="csub">Google Sheet se permanently delete hoga. Undo nahi hoga.</div>
        <div className="cbtns">
          <button className="btn b-gh" onClick={onNo} disabled={busy}>Cancel</button>
          <button className="btn b-del" onClick={onYes} disabled={busy}>
            {busy ? "Delete ho raha hai..." : "Haan, Delete Karo"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── CARD ──────────────────────────────────────────────────────
function Card({ item, onView, onApprove, onReject, onDelete, busyRow }) {
  const status = getStatus(item);
  const name = g(item, "Name", "Name2", "Student Name", "name") || "—";
  const email = g(item, "Email", "email") || "—";
  const appr = getApproval(item);
  const batch = g(item, "BatchTime", "Batch", "batch") || "";
  const meet = item.meetLink || item.meet || g(item, "meetLink", "meet", "Meet", "Meet Link", "Link") || "https://meet.google.com";
  const mins = minsLeft(item);
  const busy = busyRow === (item.rowNumber || item.row);
  const reason = g(item, "Reason", "Leave Reason", "reason");

  const cls =
    appr === "Rejected" ? "is-rejected"
      : status === "LIVE" ? "is-live"
        : status === "UPCOMING" ? "is-upcoming"
          : "is-ended";

  return (
    <div className={`cc ${cls} ${busy ? "busy-c" : ""}`}>
      <div className="cst" />
      <div className="ch">
        <div style={{ minWidth: 0 }}>
          <div className="cname">{name}</div>
          <div className="cemail" title={email}>{email}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-end" }}>
          <SBadge status={status} />
          <ABadge val={appr} />
        </div>
      </div>
      <div className="cm">
        {batch && (
          <div className="mr" style={{ fontSize: 11, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {batch}
          </div>
        )}
        {status === "UPCOMING" && mins !== null && mins > 0 && (
          <div className="mr">
            {Ic.clk2}
            <span className="cd">Starts in {mins}m</span>
          </div>
        )}
        {g(item, "Total Day", "Total Days", "totalDays") && (
          <div className="mr">
            {Ic.clk2}
            <span className="mv">{g(item, "Total Day", "Total Days", "totalDays")} day leave</span>
          </div>
        )}
        {reason && reason !== "NA" && (
          <div className="mr" style={{ color: "var(--tx2)", fontStyle: "italic", marginTop: 2 }}>
            <span style={{ opacity: 0.6 }}>Reason:</span> {reason}
          </div>
        )}
      </div>
      <div className="cf">
        {status === "LIVE" ? (
          <a href={meet} target="_blank" rel="noreferrer" className="btn b-live fx">{Ic.vid} Join Live</a>
        ) : status === "UPCOMING" ? (
          <a href={meet} target="_blank" rel="noreferrer" className="btn b-gh fx">{Ic.vid} Room</a>
        ) : (
          <a href={meet} target="_blank" rel="noreferrer" className="btn b-gh fx">{Ic.vid} Join Class</a>
        )}
        <button className="btn b-gh sm" onClick={() => onView(item)}>{Ic.eye}</button>
        {appr !== "Approved" && (
          <button className="btn b-ok sm" onClick={() => onApprove(item)} disabled={busy} title="Approve">{Ic.chk}</button>
        )}
        {appr !== "Rejected" && (
          <button className="btn b-no sm" onClick={() => onReject(item)} disabled={busy} title="Reject">{Ic.x}</button>
        )}

        <button className="btn b-del sm" onClick={() => onDelete(item)} disabled={busy} title="Delete">{Ic.del}</button>
      </div>
    </div>
  );
}

// ── BATCH GROUP ───────────────────────────────────────────────
function BatchGroup({ batch, students, status, busyRow, onView, onApprove, onReject, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const isLive = status === "LIVE";
  return (
    <div className="bgroup" style={{
      border: `1px solid ${isLive ? "rgba(16,185,129,.2)" : "rgba(245,158,11,.15)"}`,
    }}>
      <div
        className={`bgroup-hd ${isLive ? "bgroup-hd-live" : "bgroup-hd-upcoming"}`}
        style={{ cursor: "pointer", userSelect: "none" }}
        onClick={() => setExpanded(!expanded)}
      >
        <div className={`bgroup-name`} style={{ color: isLive ? "var(--green)" : "var(--amber)" }}>
          {isLive && <span className="ldot" />}
          {batch}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span className={`bgroup-count ${isLive ? "bgroup-count-live" : "bgroup-count-upcoming"}`}>
            {students.length} student{students.length > 1 ? "s" : ""}
          </span>
          <span style={{
            color: isLive ? "var(--green)" : "var(--amber)",
            transform: expanded ? "rotate(180deg)" : "none",
            transition: "transform 0.2s",
            display: "flex",
            alignItems: "center"
          }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
          </span>
        </div>
      </div>
      {expanded && (
        <div className="bgroup-body">
          <div className="cgrid">
            {students.map((item, i) => (
              <Card
                key={item.row || i}
                item={item}
                busyRow={busyRow}
                onView={onView}
                onApprove={onApprove}
                onReject={onReject}
                onDelete={onDelete}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── STUDENTS PAGE ─────────────────────────────────────────────
function StudentsPage({ data, loading, busyRow, colNames, onView, onApprove, onReject, onDelete, toastAdd }) {
  const [q, setQ] = useState("");
  const [filter, setF] = useState("ALL");
  const [sort, setSort] = useState("name");
  const [view, setV] = useState("grid");
  const [page, setPage] = useState(1);
  const PER = 12;

  const rows = useMemo(() => {
    let r = [...data];
    const lq = q.toLowerCase();
    if (lq) r = r.filter((d) => Object.values(d).some((v) => String(v).toLowerCase().includes(lq)));
    if (filter === "LIVE") r = r.filter((d) => getStatus(d) === "LIVE");
    if (filter === "UPCOMING") r = r.filter((d) => getStatus(d) === "UPCOMING");
    if (filter === "APPROVED") r = r.filter((d) => getApproval(d) === "Approved");
    if (filter === "PENDING") r = r.filter((d) => getApproval(d) === "Pending");
    if (filter === "REJECTED") r = r.filter((d) => getApproval(d) === "Rejected");
    if (filter === "ONLINE") r = r.filter((d) => g(d, "Will you attend online class?", "onlineClass") === "Yes");
    if (sort === "name") r.sort((a, b) => g(a, "Name", "Name2", "name").localeCompare(g(b, "Name", "Name2", "name")));
    if (sort === "latest") r.sort((a, b) => new Date(g(b, "Timestamp", "leaveStart") || 0) - new Date(g(a, "Timestamp", "leaveStart") || 0));
    if (sort === "batch") r.sort((a, b) => g(a, "BatchTime", "Batch", "batch").localeCompare(g(b, "BatchTime", "Batch", "batch")));
    if (sort === "appr") r.sort((a, b) => getApproval(a).localeCompare(getApproval(b)));
    return r;
  }, [data, q, filter, sort]);

  const pages = Math.ceil(rows.length / PER);
  const paged = rows.slice((page - 1) * PER, page * PER);
  useEffect(() => setPage(1), [q, filter, sort]);

  const rejCount = data.filter((d) => getApproval(d) === "Rejected").length;

  const FILTERS = [
    { k: "ALL", l: "All", c: "" },
    { k: "LIVE", l: "Live", c: "fg" },
    { k: "UPCOMING", l: "Upcoming", c: "fa" },
    { k: "APPROVED", l: "Approved", c: "fb" },
    { k: "PENDING", l: "Pending", c: "fa" },
    { k: "REJECTED", l: `Rejected${rejCount > 0 ? ` (${rejCount})` : ""}`, c: "fr" },
    { k: "ONLINE", l: "Online", c: "" },
  ];

  return (
    <div className="page">
      <div className="ph">
        <div>
          <div className="ptitle">All Students</div>
          <div className="psub">{rows.length} of {data.length} students · blank rows excluded</div>
        </div>
        <button className="btn b-gh sm" onClick={() => exportCSV(rows, toastAdd)}>Export CSV</button>
      </div>

      <div className="tbar">
        <div className="sbox">
          <input className="sinp" placeholder="Search name, email, batch..." value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: 12 }} />
        </div>
        <div className="ftabs">
          {FILTERS.map((f) => (
            <button key={f.k} className={`ft ${f.c} ${filter === f.k ? "on" : ""}`} onClick={() => setF(f.k)}>{f.l}</button>
          ))}
        </div>
        <select className="srt" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="name">Name A-Z</option>
          <option value="batch">Batch</option>
          <option value="latest">Latest First</option>
          <option value="appr">Approval Status</option>
        </select>
        <div className="vg">
          <button className={`vb ${view === "grid" ? "on" : ""}`} onClick={() => setV("grid")}>{Ic.grid}</button>
          <button className={`vb ${view === "list" ? "on" : ""}`} onClick={() => setV("list")}>{Ic.list}</button>
        </div>
      </div>

      {loading ? (
        <Skeletons />
      ) : paged.length === 0 ? (
        <div className="emp">
          <div className="ei">—</div>
          <div className="et">{filter === "REJECTED" ? "No rejected students" : "No students found"}</div>
          <div style={{ fontSize: 12 }}>{filter === "REJECTED" ? "No one rejected yet" : "Try a different filter or search"}</div>
        </div>
      ) : view === "grid" ? (
        <div className="cgrid">
          {paged.map((item, i) => (
            <Card key={item.row || i} item={item} busyRow={busyRow} onView={onView} onApprove={onApprove} onReject={onReject} onDelete={onDelete} />
          ))}
        </div>
      ) : (
        <div className="tw">
          <div className="ts">
            <table>
              <thead>
                <tr>
                  <th>#</th><th>Name</th><th>Email</th><th>Batch</th>
                  <th>Status</th><th>Approval</th><th>Leave</th>
                  <th style={{ minWidth: 210 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((item, i) => {
                  const status = getStatus(item);
                  const appr = getApproval(item);
                  const busy = busyRow === (item.rowNumber || item.row);
                  return (
                    <tr key={item.rowNumber || item.row || i} className={busy ? "busy-tr" : ""}>
                      <td className="tdm">{item.rowNumber || item.row}</td>
                      <td className="tdn">{g(item, "Name", "Name2", "name") || "—"}</td>
                      <td style={{ fontSize: 11, color: "var(--tx3)", maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g(item, "Email", "email")}</td>
                      <td style={{ fontSize: 11, maxWidth: 130, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g(item, "BatchTime", "Batch", "batch") || "—"}</td>
                      <td><SBadge status={status} /></td>
                      <td><ABadge val={appr} /></td>
                      <td style={{ fontSize: 11, whiteSpace: "nowrap" }}>{fmtDate(g(item, "Leave Start Date", "leaveStart"))} → {fmtDate(g(item, "Leave End Date", "leaveEnd"))}</td>
                      <td>
                        <div className="tda">
                          <button className="btn b-gh xs" onClick={() => onView(item)}>{Ic.eye} View</button>
                          {appr !== "Approved" && <button className="btn b-ok xs" onClick={() => onApprove(item)} disabled={busy}>{Ic.chk} Approve</button>}
                          {appr !== "Rejected" && <button className="btn b-no xs" onClick={() => onReject(item)} disabled={busy}>{Ic.x} Reject</button>}
                          {appr === "Rejected" && <button className="btn b-ok xs" onClick={() => onApprove(item)} disabled={busy}>{Ic.chk} Re-Approve</button>}
                          <button className="btn b-del xs" onClick={() => onDelete(item)} disabled={busy}>{Ic.del}</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pages > 1 && (
        <div className="pag">
          <button className="btn b-gh sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>{Ic.cl}</button>
          <span className="pagi">Page {page} / {pages}</span>
          <button className="btn b-gh sm" onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page === pages}>{Ic.cr}</button>
        </div>
      )}
    </div>
  );
}

// ── STATS PAGE ────────────────────────────────────────────────
function StatsPage({ data }) {
  const bMap = {};
  data.forEach((d) => {
    const b = g(d, "BatchTime", "Batch") || "Unknown";
    bMap[b] = (bMap[b] || 0) + 1;
  });
  const batches = Object.entries(bMap).sort((a, b) => b[1] - a[1]);
  const max = batches[0]?.[1] || 1;
  const apprN = data.filter((d) => getApproval(d) === "Approved").length;
  const pendN = data.filter((d) => getApproval(d) === "Pending").length;
  const rejN = data.filter((d) => getApproval(d) === "Rejected").length;

  return (
    <div className="page">
      <div className="ph"><div className="ptitle">Analytics</div></div>
      <div className="sgrid">
        {[
          { l: "Total Students", v: data.length, c: "sc-bl" },
          { l: "Approved", v: apprN, c: "sc-gr" },
          { l: "Pending", v: pendN, c: "sc-am" },
          { l: "Rejected", v: rejN, c: "sc-re" },
          { l: "Online Yes", v: data.filter((d) => g(d, "Will you attend online class?", "onlineClass") === "Yes").length, c: "sc-gr" },
          { l: "Batches", v: batches.length, c: "sc-pu" },
        ].map((s) => (
          <div key={s.l} className={`sc ${s.c}`}>
            <div className="scn">{s.v}</div>
            <div className="scl">{s.l}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 13, marginBottom: 16 }}>
        <div className="tw" style={{ padding: 16 }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 12 }}>Approval Status</div>
          {[["Approved", apprN, "var(--blue)"], ["Pending", pendN, "var(--amber)"], ["Rejected", rejN, "var(--red)"]].map(([l, v, col]) => {
            const pct = data.length ? Math.round((v / data.length) * 100) : 0;
            return (
              <div key={l} style={{ marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, marginBottom: 3 }}>
                  <span style={{ color: col, fontWeight: 600 }}>{l}</span>
                  <span style={{ color: "var(--tx3)", fontFamily: "var(--mono)" }}>{v} ({pct}%)</span>
                </div>
                <div className="pb"><div className="pf" style={{ width: pct + "%", background: col }} /></div>
              </div>
            );
          })}
        </div>
        <div className="tw" style={{ padding: 16 }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 12 }}>Online Class</div>
          {[
            ["Yes", data.filter((d) => g(d, "Will you attend online class?", "onlineClass") === "Yes").length, "var(--green)"],
            ["No", data.filter((d) => g(d, "Will you attend online class?", "onlineClass") !== "Yes").length, "var(--slate)"],
          ].map(([l, v, col]) => {
            const pct = data.length ? Math.round((v / data.length) * 100) : 0;
            return (
              <div key={l} style={{ marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, marginBottom: 3 }}>
                  <span style={{ color: "var(--tx2)" }}>Online: {l}</span>
                  <span style={{ color: "var(--tx3)", fontFamily: "var(--mono)" }}>{v} ({pct}%)</span>
                </div>
                <div className="pb"><div className="pf" style={{ width: pct + "%", background: col }} /></div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="tw" style={{ padding: 18 }}>
        <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 14 }}>Students per Batch</div>
        {batches.length === 0 ? (
          <div style={{ color: "var(--tx3)", fontSize: 13 }}>No data</div>
        ) : (
          batches.map(([b, c]) => (
            <div key={b} style={{ marginBottom: 11 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, marginBottom: 3 }}>
                <span style={{ color: "var(--tx2)", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", paddingRight: 10 }}>{b}</span>
                <span style={{ color: "var(--blue)", fontFamily: "var(--mono)", flexShrink: 0 }}>{c}</span>
              </div>
              <div className="pb"><div className="pf" style={{ width: `${(c / max) * 100}%`, background: "var(--blue)" }} /></div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ================================================================
// MAIN APP
// ================================================================
export default function App() {
  const [rawData, setRaw] = useState([]);
  const [colNames, setCols] = useState([]);
  const [loading, setLoad] = useState(true);
  const [spinning, setSpin] = useState(false);
  const [error, setErr] = useState(null);
  const [pg, setPg] = useState("dashboard");
  const [sel, setSel] = useState(null);
  const [conf, setConf] = useState(null);
  const [busyRow, setBusy] = useState(null);
  const [busyAct, setBusyAct] = useState(null);
  const [updated, setUpd] = useState(null);
  const { list: toasts, add: toast } = useToast();

  const data = useMemo(() => rawData.filter(isValid), [rawData]);

  // Batch map for sidebar
  const bMap = useMemo(() => {
    const m = new Map();
    data.forEach((d) => {
      const b = g(d, "BatchTime", "Batch") || "Unknown";
      m.set(b, (m.get(b) || 0) + 1);
    });
    return m;
  }, [data]);

  const fetchData = useCallback(async (manual = false) => {
    if (manual) setSpin(true);
    setErr(null);
    try {
      const res = await fetch(API_URL);
      if (!res.ok) throw new Error("Network error during fetching");
      const rows = await res.json();

      setRaw(rows);
      console.log("Dashboard Loaded Data:", rows);

      if (rows.length > 0) setCols(Object.keys(rows[0]).filter((k) => !["rowNumber", "row"].includes(k.toLowerCase())));
      setUpd(new Date());
      if (manual) toast(rows.length + " rows loaded!", "ok");

      setSel(prev => prev ? rows.find(d => (d.rowNumber || d.row) === (prev.rowNumber || prev.row)) || prev : null);
    } catch (e) {
      setErr(e.message);
      if (manual) toast("Error: " + e.message, "er");
    } finally {
      setLoad(false);
      if (manual) setTimeout(() => setSpin(false), 700);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const iv = setInterval(fetchData, 30000);
    return () => clearInterval(iv);
  }, [fetchData]);

  const doApprove = useCallback(async (item) => {
    const rId = item.rowNumber || item.row;
    setBusy(rId); setBusyAct("approve");
    try {
      await apiCall("POST", { type: "update", grId: item.grId, status: "Approved" });
      await fetchData();
      toast("Approved!", "ok");
    } catch (e) { toast("Failed: " + e.message, "er"); }
    finally { setBusy(null); setBusyAct(null); }
  }, [fetchData]);

  const doReject = useCallback(async (item) => {
    const rId = item.rowNumber || item.row;
    setBusy(rId); setBusyAct("reject");
    try {
      await apiCall("POST", { type: "update", grId: item.grId, status: "Rejected" });
      await fetchData();
      toast("Rejected", "inf");
    } catch (e) { toast("Failed: " + e.message, "er"); }
    finally { setBusy(null); setBusyAct(null); }
  }, [fetchData]);

  const askDelete = useCallback((item) => setConf(item), []);
  const doDelete = useCallback(async () => {
    const item = conf;
    const rId = item.rowNumber || item.row;
    setConf(null); setBusy(rId); setBusyAct("delete");
    try {
      await apiCall("POST", { type: "delete", rowNumber: rId });
      setSel(null);
      await fetchData();
      toast("Deleted!", "ok");
    } catch (e) { toast("Failed: " + e.message, "er"); }
    finally { setBusy(null); setBusyAct(null); }
  }, [conf, fetchData]);

  const doUpdateMeet = useCallback(async (item, meetLink) => {
    const rId = item.rowNumber || item.row;
    setBusy(rId); setBusyAct("meet");
    try {
      await apiCall("POST", { type: "update", grId: item.grId, meetLink });
      await fetchData();
      toast("Meet Link Updated!", "ok");
    } catch (e) { toast("Failed: " + e.message, "er"); }
    finally { setBusy(null); setBusyAct(null); }
  }, [fetchData]);

  const liveN = data.filter((d) => getStatus(d) === "LIVE").length;
  const upN = data.filter((d) => getStatus(d) === "UPCOMING").length;
  const pendN = data.filter((d) => getApproval(d) === "Pending").length;
  const apprN = data.filter((d) => getApproval(d) === "Approved").length;
  const rejN = data.filter((d) => getApproval(d) === "Rejected").length;

  // Helper: group data by batch
  function groupByBatch(students) {
    const map = {};
    students.forEach((d) => {
      const b = g(d, "BatchTime", "Batch") || "Unknown Batch";
      if (!map[b]) map[b] = [];
      map[b].push(d);
    });
    return Object.entries(map);
  }

  const NAV = [
    { id: "dashboard", l: "Dashboard", ico: Ic.dash, sec: "MAIN" },
    { id: "students", l: "Students", ico: Ic.stu, badge: data.length },
    { id: "live", l: "Live Classes", ico: Ic.live, badge: liveN, bc: "g" },
    { id: "rejected", l: "Rejected", ico: Ic.rej, badge: rejN, bc: "r" },
    { id: "stats", l: "Analytics", ico: Ic.stat, sec: "REPORTS" },
  ];

  const PT = {
    dashboard: "Overview",
    students: "All Students",
    live: "Live Classes",
    rejected: "Rejected Students",
    stats: "Analytics",
  };

  return (
    <>
      <style>{CSS}</style>
      <div className="root">
        <aside className="side">
          <div className="s-top">
            <div className="s-logo">A</div>
            <div className="s-brand">Artho Academy<small>Admin Panel</small></div>
          </div>
          <nav className="s-nav">
            {NAV.map((n) => (
              <div key={n.id}>
                {n.sec && <div className="s-sec">{n.sec}</div>}
                <div className={`s-item ${pg === n.id ? "on" : ""}`} onClick={() => setPg(n.id)}>
                  {n.ico} {n.l}
                  {n.badge > 0 && <span className={`nbadge ${n.bc || ""}`}>{n.badge}</span>}
                </div>
              </div>
            ))}

            {bMap.size > 0 && (
              <div className="batch-sec" style={{ marginTop: 24 }}>
                <div className="batch-title">Batches</div>
                <table className="batch-table">
                  <tbody>
                    {Array.from(bMap.entries()).map(([bName, bCount]) => (
                      <tr key={bName}>
                        <td className="bname" title={bName}>{bName}</td>
                        <td className="bcnt">{bCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </nav>

        </aside>

        <div className="wrap">
          <div className="topbar">
            <div>
              <div className="t-title">{PT[pg]}</div>
              {updated && <div className="t-sub">Updated {fmtClock(updated)} · auto 30s</div>}
            </div>
            <div className="t-r">
              {liveN > 0 && <div className="pill pill-g" onClick={() => setPg("live")}><span className="ldot" /> {liveN} Live</div>}
              {pendN > 0 && <div className="pill pill-a" onClick={() => setPg("students")}>⏳ {pendN} Pending</div>}
              {rejN > 0 && <div className="pill pill-r" onClick={() => setPg("rejected")}>❌ {rejN} Rejected</div>}
              <Clock />
              <button className={`tbtn ${spinning ? "sp" : ""}`} onClick={() => fetchData(true)}>{Ic.ref} Refresh</button>
            </div>
          </div>

          {error && (
            <div className="ebox">
              {Ic.al}
              <div>
                <b>Error:</b> {error}<br />
                <span style={{ fontSize: 11 }}>Apps Script → Deploy → Execute as "Me" → Access "Anyone"</span>
              </div>
            </div>
          )}

          {!loading && rawData.length > 0 && data.length === 0 && (
            <div className="dbg">
              <b>⚠️ 0 valid students</b> — column name mismatch<br />
              Actual columns: {colNames.map((c) => <code key={c}>"{c}"</code>)}
            </div>
          )}

          {/* DASHBOARD */}
          {pg === "dashboard" && (
            <div className="page">
              <div className="ph">
                <div>
                  <div className="ptitle">Overview</div>
                  <div className="psub">Artho Academy — Real-time</div>
                </div>
              </div>
              <div className="sgrid">
                {[
                  { l: "Upcoming", v: upN, c: "sc-am" },
                  { l: "Approved", v: apprN, c: "sc-bl" },
                  { l: "Pending", v: pendN, c: "sc-am" },
                  { l: "Rejected", v: rejN, c: "sc-re" },
                ].map((s) => (
                  <div key={s.l} className={`sc ${s.c}`}>
                    <div className="scn">{loading ? "—" : s.v}</div>
                    <div className="scl">{s.l}</div>
                  </div>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 13, marginBottom: 16 }}>
                {[
                  { title: "Approval", items: [["Approved", apprN, "var(--blue)"], ["Pending", pendN, "var(--amber)"], ["Rejected", rejN, "var(--red)"]] },
                  { title: "Online", items: [["Yes", data.filter((d) => g(d, "Will you attend online class?", "onlineClass") === "Yes").length, "var(--green)"], ["No", data.filter((d) => g(d, "Will you attend online class?", "onlineClass") !== "Yes").length, "var(--slate)"]] },
                ].map((card) => (
                  <div key={card.title} className="tw" style={{ padding: 15 }}>
                    <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 12 }}>{card.title}</div>
                    {card.items.map(([l, v, col]) => {
                      const pct = data.length ? Math.round((v / data.length) * 100) : 0;
                      return (
                        <div key={l} style={{ marginBottom: 10 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, marginBottom: 3 }}>
                            <span style={{ color: col, fontWeight: 600 }}>{l}</span>
                            <span style={{ color: "var(--tx3)", fontFamily: "var(--mono)" }}>{v} ({pct}%)</span>
                          </div>
                          <div className="pb"><div className="pf" style={{ width: pct + "%", background: col }} /></div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
              {liveN > 0 && (
                <>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "var(--green)", marginBottom: 9, display: "flex", alignItems: "center", gap: 7 }}>
                    <span className="ldot" /> {liveN} Live Right Now
                  </div>
                  <div className="cgrid">
                    {data.filter((d) => getStatus(d) === "LIVE").map((item, i) => (
                      <Card key={item.rowNumber || item.row || i} item={item} busyRow={busyRow} onView={setSel} onApprove={doApprove} onReject={doReject} onDelete={askDelete} />
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {pg === "students" && (
            <StudentsPage
              data={data} loading={loading} busyRow={busyRow} colNames={colNames}
              onView={setSel} onApprove={doApprove} onReject={doReject} onDelete={askDelete} toastAdd={toast}
            />
          )}

          {/* REJECTED PAGE */}
          {pg === "rejected" && (
            <div className="page">
              <div className="ph">
                <div>
                  <div className="ptitle" style={{ color: "var(--red)" }}>Rejected Students</div>
                  <div className="psub">{rejN} students rejected</div>
                </div>
              </div>
              {loading ? <Skeletons /> : rejN === 0 ? (
                <div className="emp">
                  <div className="ei">—</div>
                  <div className="et">Koi rejected student nahi</div>
                  <div style={{ fontSize: 12 }}>Abhi tak kisi ko reject nahi kiya gaya</div>
                </div>
              ) : (
                <div className="cgrid">
                  {data.filter((d) => getApproval(d) === "Rejected").map((item, i) => (
                    <Card key={item.rowNumber || item.row || i} item={item} busyRow={busyRow} onView={setSel} onApprove={doApprove} onReject={doReject} onDelete={askDelete} />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* LIVE PAGE — BATCH GROUPED */}
          {pg === "live" && (
            <div className="page">
              <div className="ph">
                <div className="ptitle">Live & Upcoming</div>
                <div className="psub">{liveN} live · {upN} upcoming</div>
              </div>

              {loading && <Skeletons />}

              {!loading && liveN === 0 && upN === 0 && (
                <div className="emp">
                  <div className="ei">—</div>
                  <div className="et">Koi active class nahi</div>
                </div>
              )}

              {/* LIVE — grouped by batch */}
              {liveN > 0 && (
                <>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "var(--green)", marginBottom: 11, display: "flex", gap: 7, alignItems: "center" }}>
                    <span className="ldot" /> LIVE NOW
                  </div>
                  {groupByBatch(data.filter((d) => getStatus(d) === "LIVE")).map(([batch, students]) => (
                    <BatchGroup
                      key={batch} batch={batch} students={students} status="LIVE"
                      busyRow={busyRow} onView={setSel} onApprove={doApprove} onReject={doReject} onDelete={askDelete}
                    />
                  ))}
                </>
              )}

              {/* UPCOMING — grouped by batch */}
              {upN > 0 && (
                <>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "var(--amber)", marginBottom: 11, marginTop: liveN > 0 ? 20 : 0 }}>
                    UPCOMING
                  </div>
                  {groupByBatch(data.filter((d) => getStatus(d) === "UPCOMING")).map(([batch, students]) => (
                    <BatchGroup
                      key={batch} batch={batch} students={students} status="UPCOMING"
                      busyRow={busyRow} onView={setSel} onApprove={doApprove} onReject={doReject} onDelete={askDelete}
                    />
                  ))}
                </>
              )}
            </div>
          )}

          {pg === "stats" && <StatsPage data={data} />}
        </div>
      </div>

      {sel && (
        <Modal
          s={sel} colNames={colNames} onClose={() => setSel(null)}
          onApprove={() => doApprove(sel)} onReject={() => doReject(sel)} onDelete={() => askDelete(sel)}
          onUpdateMeet={doUpdateMeet}
          busy={busyRow === (sel.rowNumber || sel.row) ? busyAct : null}
        />
      )}

      {conf && (
        <Confirm
          name={g(conf, "Name", "Name2", "name") || "Student"}
          busy={busyAct === "delete"}
          onYes={doDelete}
          onNo={() => setConf(null)}
        />
      )}

      <div className="twrp">
        {toasts.map((t) => (
          <div key={t.id} className={`tst ${t.type}`}>{t.msg}</div>
        ))}
      </div>
    </>
  );
}