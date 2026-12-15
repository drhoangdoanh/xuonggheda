'use strict';
// ===== NHẬP HÀNG & CHI PHÍ =====
const MATERIALS = ['Xi măng đen', 'Xi măng trắng', 'Cát', 'Đá hạt', 'Bột đá', 'Bột màu', 'Keo', 'Sắt thép cốt'];
const COSTS = ['Vận chuyển', 'Xăng dầu', 'Công bốc dỡ', 'Cơm thợ', 'Nước uống, trà thuốc', 'Tiền điện', 'Tiền nước',
  'Đá mài, lưỡi cắt', 'Khuôn đúc, sửa khuôn', 'Dụng cụ (bay, xô, bàn xoa)', 'Sửa chữa, bảo dưỡng máy', 'Sáp, chất đánh bóng',
  'Đồ bảo hộ (găng, ủng, khẩu trang)', 'Vật liệu chèn lót giao hàng', 'Thuê cẩu, xe nâng', 'Lắp đặt tại nhà khách', 'Bảo hành, làm lại hàng vỡ',
  'Thuê mặt bằng', 'Thuế, phí, giấy tờ', 'Điện thoại, internet', 'Tiếp khách', 'Hoa hồng giới thiệu', 'Thưởng, hiếu hỉ, lễ tết',
  'Thuốc men, tai nạn lao động', 'Lãi vay', 'Đổ phế thải', 'Quảng cáo, biển hiệu', 'Chi khác'];
const allCategories = () => [...new Set([...MATERIALS, ...COSTS, ...D.purchases.map(p => p.category)])];
const isMaterial = c => MATERIALS.includes(c);
const owed = p => Math.max(0, p.amount - p.paid);
const payState = p => owed(p) === 0 ? ['ok', 'Đã trả đủ'] : p.paid > 0 ? ['warn', 'Còn nợ ' + money(owed(p))] : ['bad', 'Chưa trả'];

let buyFilter = { month: today().slice(0, 7), q: '', unpaid: false };
function viewBuy(main) {
  const q = norm(buyFilter.q);
  const rows = D.purchases.filter(p => (buyFilter.unpaid ? owed(p) > 0 : p.date.startsWith(buyFilter.month))
    && (!q || norm([p.category, p.name, p.supplier, p.note].join(' ')).includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date) || String(b.created_at).localeCompare(String(a.created_at)));
  main.innerHTML = `<div class="tools">
      <input type="month" id="m" value="${buyFilter.month}" ${buyFilter.unpaid ? 'disabled' : ''}>
      <input type="search" id="q" placeholder="Tìm..." value="${esc(buyFilter.q)}">
      <label class="chip"><input type="checkbox" id="u" ${buyFilter.unpaid ? 'checked' : ''}> Còn nợ</label></div>
    <div class="stats"><div><span>Tổng chi</span><b>${money(sum(rows, r => r.amount))}</b></div><div><span>Còn nợ</span><b class="bad">${money(sum(rows, owed))}</b></div></div>
    <div class="list">${rows.map(p => `<article data-id="${p.id}">
        <div class="line"><b>${esc(p.category)}${p.name ? ' · ' + esc(p.name) : ''}</b><b>${money(p.amount)}</b></div>
        <div class="line muted"><span>${vn(p.date)}${p.qty ? ` · ${esc(String(p.qty).replace('.', ','))} ${esc(p.unit)} × ${money(p.price)}` : ''}</span><span class="tag ${payState(p)[0]}">${payState(p)[1]}</span></div>
        ${p.supplier || p.note ? `<div class="muted">${esc([p.supplier, p.note].filter(Boolean).join(' · '))}</div>` : ''}
        <div class="row">${tel(p.phone)}${p.photos?.length ? `<button class="btn" data-photos>🧾 Hoá đơn (${p.photos.length})</button>` : ''}</div>
      </article>`).join('') || '<p class="empty">Chưa có khoản nào. Bấm ＋ để thêm.</p>'}</div>
    <button class="fab">＋</button>`;
  $('#m').onchange = e => { buyFilter.month = e.target.value || today().slice(0, 7); render(); };
  $('#u').onchange = e => { buyFilter.unpaid = e.target.checked; render(); };
  $('#q').onchange = e => { buyFilter.q = e.target.value; render(); };
  $('.fab').onclick = () => editPurchase();
  $$('article', main).forEach(a => a.onclick = e => {
    const p = byId('purchases', a.dataset.id);
    if (e.target.closest('a')) return;
    e.target.closest('[data-photos]') ? showPhotos(p.photos) : editPurchase(p);
  });
}

function editPurchase(p) {
  const r = p || { date: today(), category: '', photos: [] };
  let box;
  formSheet(p ? 'Sửa khoản chi' : 'Thêm khoản chi', `
    ${field('Ngày mua', 'date', r.date, 'date', 'required')}
    ${field('Mục chi (chọn hoặc gõ mới)', 'category', r.category, 'text', 'list="cats" required autocomplete="off"')}${datalist('cats', allCategories())}
    <div class="chips">${['Xi măng đen', 'Xi măng trắng', 'Cát', 'Đá hạt', 'Bột màu', 'Keo', 'Vận chuyển', 'Xăng dầu', 'Công bốc dỡ', 'Cơm thợ'].map(c => `<button type="button" data-cat="${c}">${c}</button>`).join('')}</div>
    ${field('Chi tiết (loại, hãng...)', 'name', r.name ?? '')}
    <div class="cols">${field('Số lượng', 'qty', String(r.qty ?? '').replace('.', ','), 'text', 'inputmode="decimal"')}
      ${field('Đơn vị', 'unit', r.unit ?? '', 'text', 'list="units"')}${datalist('units', ['bao', 'kg', 'tạ', 'tấn', 'm³', 'thùng', 'lít', 'chuyến', 'suất', 'cái'])}</div>
    <div class="cols">${moneyField('Đơn giá', 'price', r.price)}${moneyField('Thành tiền', 'amount', r.amount)}</div>
    <div class="cols">${moneyField('Đã trả', 'paid', r.paid)}<label>&nbsp;<button type="button" class="btn" data-full>Trả đủ</button></label></div>
    <div class="cols">${field('Người bán', 'supplier', r.supplier ?? '', 'text', 'list="sups"')}${field('SĐT người bán', 'phone', r.phone ?? '', 'tel')}</div>
    ${datalist('sups', D.purchases.map(x => x.supplier))}
    ${area('Ghi chú', 'note', r.note ?? '')}
    <label>Ảnh hoá đơn</label><div data-box></div>`, {
    onReady(f) {
      box = photoBox($('[data-box]', f), r.photos);
      const calc = () => { const t = dec(f.qty.value) * num(f.price.value); if (t) f.amount.value = money(t); };
      f.qty.oninput = calc; f.price.addEventListener('input', calc);
      $$('[data-cat]', f).forEach(b => b.onclick = () => f.category.value = b.dataset.cat);
      $('[data-full]', f).onclick = () => f.paid.value = f.amount.value;
      f.supplier.onchange = () => { const x = D.purchases.find(y => y.supplier === f.supplier.value && y.phone); if (x && !f.phone.value) f.phone.value = x.phone; };
    },
    async onSave(v) {
      const amount = num(v.amount);
      if (amount <= 0) { toast('Nhập số tiền'); return false; }
      await box.commit(photos => save('purchases', {
        ...(p && { id: p.id }), date: v.date, category: v.category.trim(), name: v.name, qty: v.qty ? dec(v.qty) : null, unit: v.unit,
        price: num(v.price), amount, paid: Math.min(num(v.paid), amount), supplier: v.supplier, phone: v.phone, note: v.note, photos
      }));
    },
    onDelete: p && (() => remove('purchases', p.id))
  });
}
