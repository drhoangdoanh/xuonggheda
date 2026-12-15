'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => Math.round(+n || 0).toLocaleString('vi-VN');
const num = v => +String(v ?? '').replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '') || 0;
const dec = v => +String(v ?? '').replace(',', '.') || 0;          // số lượng: 0,5 = 0.5
const sum = (a, f) => a.reduce((s, x) => s + (+f(x) || 0), 0);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => iso(new Date());
const parseD = s => new Date(s + 'T12:00:00');
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return iso(d); };
const monday = s => addDays(s, -((parseD(s).getDay() + 6) % 7));
const vn = s => s ? s.split('-').reverse().join('/') : '';
const vnShort = s => vn(s).slice(0, 5);
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const byId = (t, id) => D[t].find(r => r.id === id) || {};
const tel = p => p ? `<a class="btn call" href="tel:${esc(String(p).replace(/[^\d+]/g, ''))}">📞 ${esc(p)}</a>` : '';

function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 3000);
}
const fail = e => { console.error(e); toast('Lỗi: ' + (e.message || e)); };

// Bảng trượt từ dưới lên; nút Back của Android đóng bảng
const sheets = [];
function sheet(title, html, onReady) {
  const el = document.createElement('div');
  el.className = 'sheet';
  el.innerHTML = `<div class="panel"><header><b>${esc(title)}</b><button type="button" class="x" aria-label="Đóng">✕</button></header><div class="body">${html}</div></div>`;
  document.body.append(el); sheets.push(el);
  history.pushState({ sheet: sheets.length }, '');
  $('.x', el).onclick = () => history.back();
  el.onclick = e => { if (e.target === el && !$('form', el)) history.back(); };
  onReady?.(el);
  return el;
}
addEventListener('popstate', () => sheets.pop()?.remove());
const closeSheet = () => new Promise(r => { if (!sheets.length) return r(); addEventListener('popstate', () => r(), { once: true }); history.back(); });
const closeAll = () => { while (sheets.length) sheets.pop().remove(); };

// Trường nhập
const field = (label, name, value = '', type = 'text', attrs = '') =>
  `<label>${esc(label)}<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
const moneyField = (label, name, value) => field(label, name, value ? money(value) : '', 'text', 'inputmode="numeric" data-money');
const area = (label, name, value = '', attrs = '') => `<label>${esc(label)}<textarea name="${name}" rows="2" ${attrs}>${esc(value)}</textarea></label>`;
const select = (label, name, options, value) =>
  `<label>${esc(label)}<select name="${name}">${options.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(t)}</option>`; }).join('')}</select></label>`;
const datalist = (id, list) => `<datalist id="${id}">${[...new Set(list.filter(Boolean))].map(v => `<option value="${esc(v)}">`).join('')}</datalist>`;
document.addEventListener('input', e => {
  if (e.target.matches('[data-money]')) { const v = e.target.value.replace(/\D/g, ''); e.target.value = v ? money(v) : ''; }
});

// Chọn/chụp ảnh: trả về đối tượng { commit() } để lưu khi bấm Lưu
function photoBox(el, existing = []) {
  let keep = [...existing], added = [], removed = [];
  const draw = async () => {
    const urls = await photoURLs(keep).catch(() => keep.map(() => ''));
    el.innerHTML = `<div class="thumbs">${urls.map((u, i) => `<figure><img src="${esc(u)}" data-zoom alt="ảnh"><button type="button" data-old="${i}">✕</button></figure>`).join('')}
      ${added.map((a, i) => `<figure><img src="${a.url}" data-zoom alt="ảnh mới"><button type="button" data-new="${i}">✕</button><small>${Math.round(a.blob.size / 1024)} KB</small></figure>`).join('')}</div>
      <div class="row"><label class="btn">📷 Chụp ảnh<input type="file" accept="image/*" capture="environment" hidden></label>
      <label class="btn">🖼 Thư viện<input type="file" accept="image/*" multiple hidden></label></div>`;
    $$('input[type=file]', el).forEach(inp => inp.onchange = async () => {
      try { for (const f of inp.files) { const blob = await compress(f); added.push({ blob, url: URL.createObjectURL(blob) }); } } catch (e) { fail(e); }
      draw();
    });
    $$('[data-old]', el).forEach(b => b.onclick = () => { removed.push(...keep.splice(+b.dataset.old, 1)); draw(); });
    $$('[data-new]', el).forEach(b => b.onclick = () => { added.splice(+b.dataset.new, 1); draw(); });
  };
  draw();
  return {
    async commit(saveRow) {
      const up = [];
      try {
        for (const a of added) up.push(await uploadPhoto(a.blob));
        await saveRow([...keep, ...up]);
      } catch (e) { await dropPhotos(up); throw e; }
      await dropPhotos(removed);
    }
  };
}
document.addEventListener('click', e => {
  if (e.target.matches('img[data-zoom]')) sheet('Xem ảnh', `<img class="full" src="${esc(e.target.src)}" alt="ảnh">`);
});
async function showPhotos(paths) {
  try { const urls = await photoURLs(paths); sheet('Ảnh đã lưu', urls.map(u => `<img class="full" src="${esc(u)}" alt="ảnh">`).join('')); } catch (e) { fail(e); }
}

// Form lưu / xoá dùng chung
function formSheet(title, html, { onReady, onSave, onDelete }) {
  sheet(title, `<form>${html}<div class="actions">${onDelete ? '<button type="button" class="btn danger" data-del>Xoá</button>' : ''}<button class="btn primary">Lưu</button></div></form>`, el => {
    const form = $('form', el); onReady?.(form);
    form.onsubmit = async e => {
      e.preventDefault();
      const btn = $('.primary', form); btn.disabled = true;
      try { if (await onSave(Object.fromEntries(new FormData(form)), form) !== false) { await closeSheet(); render(); toast('Đã lưu'); } }
      catch (err) { fail(err); }
      btn.disabled = false;
    };
    const del = $('[data-del]', form);
    if (del) del.onclick = async () => {
      if (!confirm('Xoá mục này? Không khôi phục được.')) return;
      try { await onDelete(); await closeSheet(); render(); toast('Đã xoá'); }
      catch (err) { fail(err.code === '23503' ? new Error('Mục này đang có dữ liệu liên quan nên không xoá được') : err); }
    };
  });
}

async function shareFile(blob, name, text) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Đã tải về máy');
}
