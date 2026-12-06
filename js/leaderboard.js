// =========================================================
// 온라인 순위표 — Supabase REST API (SDK 없이 fetch 사용)
// =========================================================
import { SUPABASE } from './config.js';

const endpoint = () => `${SUPABASE.url}/rest/v1/${SUPABASE.table}`;
const headers = (extra = {}) => Object.assign({
  apikey: SUPABASE.key,
  'Content-Type': 'application/json',
}, extra);

async function check(res) {
  if (res.ok) return res;
  let msg = `HTTP ${res.status}`;
  try {
    const body = await res.json();
    if (body && body.message) msg = body.message;
  } catch (e) { /* 무시 */ }
  throw new Error(msg);
}

/** 상위 n명 */
export async function fetchTop(n = 10) {
  const q = `select=name,score,clear_time,cleared,rank,stage&order=score.desc,clear_time.asc&limit=${n}`;
  const res = await check(await fetch(`${endpoint()}?${q}`, { headers: headers() }));
  return res.json();
}

/** 점수 저장 */
export async function submitScore(entry) {
  await check(await fetch(endpoint(), {
    method: 'POST',
    headers: headers({ Prefer: 'return=minimal' }),
    body: JSON.stringify(entry),
  }));
}

/** 사용자 입력(이름)을 HTML 에 넣기 전에 반드시 이스케이프 */
export function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
