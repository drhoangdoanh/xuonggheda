'use strict';
const DEMO = !(window.CONFIG && CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);
const sb = DEMO ? null : supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
const TABLES = ['purchases','workers','attendance','wage_payments','customers','orders','order_payments','samples','settings'];
const D = {}; TABLES.forEach(t => D[t] = []);
const uid = () => crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2);

const demoStore = {
  read() { try { return JSON.parse(localStorage.getItem('ghe_demo')) || {}; } catch { return {}; } },
  write() { try { localStorage.setItem('ghe_demo', JSON.stringify(D)); } catch { alert('Bộ nhớ dùng thử đã đầy'); } }
};
const must = ({ data, error }) => { if (error) throw error; return data; };

async function loadAll() {
  if (DEMO) { const s = demoStore.read(); TABLES.forEach(t => D[t] = s[t] || []); return; }
  await Promise.all(TABLES.map(async t => {
    let rows = [], from = 0;
    for (;;) {
      const part = must(await sb.from(t).select('*').order('created_at').order('id').range(from, from + 999));
      rows = rows.concat(part);
      if (part.length < 1000) break;
      from += 1000;
    }
    D[t] = rows;
  }));
}
async function save(t, row) {
  const isNew = !row.id;
  let out;
  if (DEMO) out = isNew ? { id: uid(), created_at: new Date().toISOString(), ...row } : { ...D[t].find(r => r.id === row.id), ...row };
  else out = must(isNew ? await sb.from(t).insert(row).select().single() : await sb.from(t).update(row).eq('id', row.id).select().single());
  const i = D[t].findIndex(r => r.id === out.id);
  i < 0 ? D[t].push(out) : D[t][i] = out;
  if (DEMO) demoStore.write();
  return out;
}
async function remove(t, id) {
  const row = D[t].find(r => r.id === id);
  if (!DEMO) {
    must(await sb.from(t).delete().eq('id', id));
    if (row?.photos?.length) await sb.storage.from('anh').remove(row.photos);
  }
  D[t] = D[t].filter(r => r.id !== id);
  if (t === 'orders') D.order_payments = D.order_payments.filter(p => p.order_id !== id);
  if (DEMO) demoStore.write();
}

// ===== ẢNH: thu nhỏ + nén trước khi lưu =====
async function compress(file, maxSide = 1280, target = 160 * 1024) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    let side = maxSide, blob;
    for (let pass = 0; pass < 4; pass++) {
      const k = Math.min(1, side / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      for (const q of [0.72, 0.6, 0.5]) {
        blob = await new Promise(r => c.toBlob(r, 'image/webp', q));
        if (blob.type !== 'image/webp') blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
        if (blob.size <= target) return blob;
      }
      side = Math.round(side * 0.82);
    }
    return blob;
  } finally { URL.revokeObjectURL(url); }
}
async function uploadPhoto(blob) {
  if (DEMO) return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
  const path = `${new Date().getFullYear()}/${uid()}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`;
  must(await sb.storage.from('anh').upload(path, blob, { contentType: blob.type }));
  return path;
}
async function photoURLs(paths) {
  if (!paths?.length) return [];
  if (DEMO) return paths;
  return must(await sb.storage.from('anh').createSignedUrls(paths, 600)).map(x => x.signedUrl);
}
async function dropPhotos(paths) { if (!DEMO && paths.length) await sb.storage.from('anh').remove(paths); }
const rpc = async (fn, args) => must(await sb.rpc(fn, args));
