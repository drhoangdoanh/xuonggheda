'use strict';
// ===== ĐIỀU HƯỚNG, ĐĂNG NHẬP, KHOÁ, VÂN TAY =====
const PAGES = [['buy', '🧱', 'Nhập chi', viewBuy], ['work', '🗓', 'Chấm công', viewWork], ['sales', '🪑', 'Bán hàng', viewSales], ['samples', '🎨', 'Mẫu', viewSamples], ['report', '📊', 'Báo cáo', viewReport]];
let page = 'buy', ready = false;
const main = () => $('#main');

function render() {
  if (!ready) return;
  const y = scrollY;
  PAGES.find(p => p[0] === page)[3](main());
  $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.page === page));
  $('#title').textContent = D.settings[0]?.shop || 'Xưởng Ghế Đá';
  scrollTo(0, y);
}
async function enter() {
  await loadAll();
  ready = true; hiddenAt = 0;
  $('#gate').hidden = true; $('#app').hidden = false;
  render();
}
function gate(html, onSubmit) {
  ready = false; closeAll();
  $('#app').hidden = true; main().innerHTML = '';
  const g = $('#gate'); g.hidden = false;
  g.innerHTML = `<form><h1>Xưởng Ghế Đá</h1>${html}<p class="bad" data-err></p></form>`;
  const f = $('form', g);
  f.onsubmit = async e => {
    e.preventDefault(); const b = $('button.primary', f); if (b) b.disabled = true;
    $('[data-err]', f).textContent = '';
    try { await onSubmit(Object.fromEntries(new FormData(f))); } catch (err) { $('[data-err]', f).textContent = err.message || String(err); }
    if (b) b.disabled = false;
  };
  return f;
}
const pw = (label, name, ac = 'current-password') => field(label, name, '', 'password', `required autocomplete="${ac}"`);

function loginScreen() {
  const f = gate(`${field('Email', 'email', '', 'email', 'required autocomplete="username"')}${pw('Mật khẩu đăng nhập', 'password')}
    <button class="btn primary wide">Đăng nhập</button><button type="button" class="link" data-forgot>Quên mật khẩu đăng nhập?</button>`,
    async v => { const { error } = await sb.auth.signInWithPassword(v); if (error) throw new Error('Email hoặc mật khẩu không đúng'); await route(); });
  $('[data-forgot]', f).onclick = async () => {
    if (!f.email.value) return toast('Nhập email trước');
    const { error } = await sb.auth.resetPasswordForEmail(f.email.value, { redirectTo: location.origin });
    toast(error ? error.message : 'Đã gửi email đặt lại mật khẩu');
  };
}
const newLoginPassword = () => gate(`<p>Đặt mật khẩu đăng nhập mới</p>${pw('Mật khẩu mới (từ 8 ký tự)', 'p', 'new-password')}<button class="btn primary wide">Lưu</button>`, async v => {
  if (v.p.length < 8) throw new Error('Cần ít nhất 8 ký tự');
  const { error } = await sb.auth.updateUser({ password: v.p }); if (error) throw error;
  history.replaceState(null, '', location.pathname); await route();
});

function showCode(code) {
  const nice = code.match(/.{4}/g).join('-');
  const f = gate(`<p><b>MÃ KHÔI PHỤC</b> — chép ra giấy, cất nơi an toàn. Mã chỉ hiện MỘT lần, dùng khi quên mật khẩu khoá.</p><div class="code">${nice}</div>
    <button type="button" class="btn wide" data-copy>Sao chép</button><button class="btn primary wide">Tôi đã chép lại</button>`, enter);
  $('[data-copy]', f).onclick = () => navigator.clipboard.writeText(nice).then(() => toast('Đã sao chép'));
}
function lockScreen() {
  const f = gate(`${pw('Mật khẩu khoá ứng dụng', 'p', 'off')}<button class="btn primary wide">Mở khoá</button>
    ${bio.get() ? '<button type="button" class="btn wide" data-bio>👆 Mở bằng vân tay</button>' : ''}
    <button type="button" class="link" data-forgot>Quên mật khẩu khoá?</button><button type="button" class="link" data-out>Đăng xuất</button>`,
    async v => { const r = await rpc('unlock', { p_pass: v.p }); if (!r.ok) throw new Error(r.msg); await enter(); });
  const b = $('[data-bio]', f);
  if (b) b.onclick = async () => {
    try {
      const r = await rpc('unlock', { p_pass: await bio.open() });
      if (!r.ok) { bio.clear(); throw new Error('Mật khẩu đã đổi, hãy nhập tay rồi bật lại vân tay. ' + r.msg); }
      await enter();
    } catch (e) { $('[data-err]', f).textContent = e.name === 'NotAllowedError' ? 'Đã huỷ quét vân tay' : e.message; }
  };
  $('[data-forgot]', f).onclick = recoverScreen;
  $('[data-out]', f).onclick = logout;
}
const recoverScreen = () => {
  const f = gate(`${field('Mã khôi phục', 'code', '', 'text', 'required autocomplete="off"')}${pw('Mật khẩu khoá mới', 'p', 'new-password')}
    <button class="btn primary wide">Đặt lại</button><button type="button" class="link" data-back>Quay lại</button>`,
    async v => { const r = await rpc('recover_lock', { p_code: v.code, p_new: v.p }); if (!r.ok) throw new Error(r.msg); bio.clear(); showCode(r.code); });
  $('[data-back]', f).onclick = lockScreen;
};
async function route() {
  if (DEMO) return enter();
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return loginScreen();
  const s = await rpc('lock_status');
  if (!s.owner) { await sb.auth.signOut(); loginScreen(); return toast('Tài khoản này chưa được cấp quyền (xem bước cap-quyen.sql)'); }
  if (!s.has_lock) return gate(`<p>Tạo mật khẩu khoá ứng dụng (lớp bảo vệ thứ 2, nên khác mật khẩu đăng nhập)</p>${pw('Mật khẩu khoá (từ 6 ký tự)', 'p', 'new-password')}${pw('Nhập lại', 'p2', 'new-password')}<button class="btn primary wide">Tạo</button>`,
    async v => { if (v.p !== v.p2) throw new Error('Hai lần nhập không khớp'); showCode(await rpc('setup_lock', { p_pass: v.p })); });
  lockScreen();
}
async function lockApp() {
  if (DEMO) return;
  lockScreen();
  TABLES.forEach(t => D[t] = []);
  try { await rpc('lock_now'); } catch (e) { console.warn(e); }
}
async function logout() { bio.clear(); TABLES.forEach(t => D[t] = []); await sb.auth.signOut(); loginScreen(); }

// Vân tay (WebAuthn PRF): mật khẩu khoá được mã hoá, chỉ vân tay trên chính máy này giải mã được
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const bio = {
  get() { try { return JSON.parse(localStorage.getItem('ghe_bio')); } catch { return null; } },
  clear() { try { localStorage.removeItem('ghe_bio'); } catch {} },
  async prf(id, salt) {
    const a = await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id }], userVerification: 'required', extensions: { prf: { eval: { first: salt } } } } });
    const out = a.getClientExtensionResults().prf?.results?.first;
    if (!out) throw new Error('Máy/trình duyệt này chưa hỗ trợ mở khoá vân tay');
    return crypto.subtle.importKey('raw', out, 'AES-GCM', false, ['encrypt', 'decrypt']);
  },
  async enable(password) {
    if (!window.PublicKeyCredential) throw new Error('Trình duyệt không hỗ trợ vân tay');
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'Xưởng Ghế Đá' },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'chu-xuong', displayName: 'Chủ xưởng' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
      extensions: { prf: {} } } });
    if (!cred.getClientExtensionResults().prf?.enabled) throw new Error('Máy này chưa hỗ trợ mở khoá vân tay, hãy dùng mật khẩu');
    const salt = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await this.prf(cred.rawId, salt);
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(password));
    localStorage.setItem('ghe_bio', JSON.stringify({ id: b64(cred.rawId), salt: b64(salt), iv: b64(iv), data: b64(data) }));
  },
  async open() {
    const s = this.get();
    const key = await this.prf(unb64(s.id), unb64(s.salt));
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(s.iv) }, key, unb64(s.data)));
  }
};

// ===== CÀI ĐẶT =====
function settings() {
  const s = D.settings[0] || {};
  sheet('Cài đặt', `<form data-shop>${field('Tên xưởng (in trên bảng công)', 'shop', s.shop ?? '')}<button class="btn primary">Lưu tên</button></form>
    ${DEMO ? `<p class="box">Đang ở <b>chế độ dùng thử</b>: chưa có khoá bảo mật, dữ liệu chỉ nằm trên máy này.</p>
      <button class="btn wide" data-seed>Nạp dữ liệu mẫu</button><button class="btn danger wide" data-wipe>Xoá dữ liệu dùng thử</button>` : `
      <h3>Đổi mật khẩu khoá</h3><form data-lock>${pw('Mật khẩu khoá hiện tại', 'old', 'off')}${pw('Mật khẩu khoá mới', 'new', 'new-password')}<button class="btn">Đổi mật khẩu khoá</button></form>
      <h3>Vân tay</h3><form data-bioform>${bio.get() ? '<p>Đang bật trên máy này.</p><button type="button" class="btn" data-biooff>Tắt vân tay</button>' : `${pw('Nhập mật khẩu khoá để bật', 'p', 'off')}<button class="btn">👆 Bật mở khoá vân tay</button>`}</form>
      <h3>Đổi mật khẩu đăng nhập</h3><form data-login>${pw('Mật khẩu mới (từ 8 ký tự)', 'p', 'new-password')}<button class="btn">Đổi mật khẩu đăng nhập</button></form>
      <button class="btn wide" data-out>Đăng xuất</button>`}
    <h3>Sao lưu</h3><button class="btn wide" data-backup>⬇ Tải bản sao lưu dữ liệu (chưa gồm ảnh)</button>`, el => {
    const on = (sel, fn) => { const f = $(sel, el); if (f) f.onsubmit = async e => { e.preventDefault(); try { await fn(Object.fromEntries(new FormData(f)), f); } catch (err) { fail(err); } }; };
    on('[data-shop]', async v => { await save('settings', { ...(s.id && { id: s.id }), shop: v.shop.trim() }); await closeSheet(); render(); toast('Đã lưu'); });
    on('[data-lock]', async (v, f) => { const r = await rpc('change_lock', { p_old: v.old, p_new: v.new }); if (!r.ok) return toast(r.msg); bio.clear(); f.reset(); toast('Đã đổi mật khẩu khoá. Bật lại vân tay nếu cần.'); });
    on('[data-bioform]', async v => { const r = await rpc('unlock', { p_pass: v.p }); if (!r.ok) return toast(r.msg); await bio.enable(v.p); await closeSheet(); toast('Đã bật vân tay'); });
    on('[data-login]', async (v, f) => { if (v.p.length < 8) return toast('Cần ít nhất 8 ký tự'); const { error } = await sb.auth.updateUser({ password: v.p }); if (error) throw error; f.reset(); toast('Đã đổi'); });
    const click = (sel, fn) => { const b = $(sel, el); if (b) b.onclick = fn; };
    click('[data-biooff]', async () => { bio.clear(); await closeSheet(); toast('Đã tắt'); });
    click('[data-out]', logout);
    click('[data-backup]', () => shareFile(new Blob([JSON.stringify(D)], { type: 'application/json' }), `sao-luu-${today()}.json`, 'Sao lưu'));
    click('[data-wipe]', async () => { if (!confirm('Xoá toàn bộ dữ liệu dùng thử?')) return; TABLES.forEach(t => D[t] = []); demoStore.write(); await closeSheet(); render(); });
    click('[data-seed]', async () => { if (D.workers.length && !confirm('Thêm dữ liệu mẫu vào dữ liệu đang có?')) return; await seed(); await closeSheet(); render(); });
  });
}
async function seed() {
  const ws = monday(today());
  if (!D.settings.length) await save('settings', { shop: 'Ghế Đá Granito' });
  for (const [name, rate] of [['Anh Hùng', 350000], ['Anh Tuấn', 300000], ['Chị Lan', 250000]]) {
    const w = await save('workers', { name, day_rate: rate, active: true, phone: '' });
    for (let i = 0; i < 6; i++) await save('attendance', { worker_id: w.id, date: addDays(ws, i), units: i === 2 && rate === 300000 ? 0.5 : i === 4 && rate === 250000 ? 0 : 1, rate, extra: 0 });
  }
  const t = today();
  await save('purchases', { date: t, category: 'Xi măng đen', qty: 20, unit: 'bao', price: 85000, amount: 1700000, paid: 1000000, supplier: 'Đại lý vật liệu (mẫu)', phone: '0900000000', photos: [] });
  await save('purchases', { date: t, category: 'Cơm thợ', amount: 120000, paid: 120000, photos: [] });
  const c = await save('customers', { name: 'Khách mẫu', phone: '0900000001', address: 'Địa chỉ mẫu' });
  const o = await save('orders', { customer_id: c.id, date: t, due: addDays(t, 10), status: 'Đang làm', items: [{ product: 'Bộ 2 ghế cong + bàn tròn', size: 'ghế 1m2, bàn phi 70', pattern: 'H01 hoa sen', color: 'M01 xanh rêu', qty: 1, price: 2500000 }], ship: 100000, discount: 0, total: 2600000, photos: [] });
  await save('order_payments', { order_id: o.id, date: t, amount: 1000000, note: 'Đặt cọc' });
  await save('samples', { kind: 'color', name: 'M01 xanh rêu', recipe: [{ name: 'Xi măng trắng', qty: '10', unit: 'kg' }, { name: 'Đá trắng', qty: '15', unit: 'kg' }, { name: 'Bột màu xanh', qty: '200', unit: 'g' }], steps: 'Số liệu minh hoạ, thay bằng công thức thật của xưởng.', photos: [] });
  await save('samples', { kind: 'pattern', name: 'H01 hoa sen', method: 'Khuôn chỉ ngăn màu', mold: 'Mô tả bộ khuôn tại đây', steps: METHODS['Khuôn chỉ ngăn màu'], recipe: [], photos: [] });
}

// ===== KHỞI ĐỘNG + TỰ KHOÁ =====
let hiddenAt = 0;
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (!ready || DEMO) return;
  // Rời app quá 5 phút (lâu hơn một lần chụp ảnh / gửi Zalo) thì khoá lại
  if (hiddenAt && Date.now() - hiddenAt > 5 * 60000) return lockApp();
  try { if (!await rpc('touch_unlock')) lockApp(); } catch (e) { console.warn(e); }
});
let lastTouch = Date.now();
document.addEventListener('pointerdown', () => {
  if (!ready || DEMO || Date.now() - lastTouch < 60000) return;
  lastTouch = Date.now();
  rpc('touch_unlock').then(ok => { if (!ok) lockApp(); }).catch(console.warn);
});

addEventListener('DOMContentLoaded', () => {
  $('#nav').innerHTML = PAGES.map(([k, i, t]) => `<button data-page="${k}"><span>${i}</span>${t}</button>`).join('');
  $$('#nav button').forEach(b => b.onclick = () => { page = b.dataset.page; render(); scrollTo(0, 0); });
  $('#settings').onclick = settings;
  $('#lock').onclick = lockApp;
  $('#lock').hidden = DEMO;
  $('#demo').hidden = !DEMO;
  if (sb) sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') setTimeout(newLoginPassword); });
  const recovering = location.hash.includes('type=recovery');
  if (!recovering) route().catch(e => { gate(`<p>Không kết nối được máy chủ.</p><button class="btn primary wide">Thử lại</button>`, async () => location.reload()); fail(e); });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(console.warn);
});
