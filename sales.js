'use strict';
// ===== BÁN HÀNG & KHÁCH HÀNG =====
const STATUS = ['Đã đặt', 'Đang làm', 'Đã giao', 'Huỷ'];
const PRODUCTS = ['Ghế thẳng', 'Ghế cong', 'Bộ 2 ghế thẳng + bàn vuông', 'Bộ 2 ghế thẳng + bàn tròn', 'Bộ 2 ghế cong + bàn tròn', 'Bộ 2 ghế cong + bàn vuông',
  'Bộ 3 ghế thẳng + bàn vuông', 'Bộ 3 ghế thẳng + bàn tròn', 'Bộ 3 ghế cong + bàn tròn', 'Bộ 3 ghế cong + bàn vuông', 'Bàn lẻ'];
const paidOf = o => sum(D.order_payments.filter(p => p.order_id === o.id), p => p.amount);
const debtOf = o => o.status === 'Huỷ' ? 0 : o.total - paidOf(o);
const custDebt = id => sum(D.orders.filter(o => o.customer_id === id), debtOf);
const itemText = i => `${i.qty} × ${i.product}${i.size ? ` (${i.size})` : ''}`;

let saleTab = 'orders', saleQ = '', saleDebt = false;
function viewSales(main) {
  const q = norm(saleQ);
  const tabs = `<div class="tabs"><button data-t="orders" class="${saleTab === 'orders' ? 'on' : ''}">Đơn hàng</button><button data-t="customers" class="${saleTab === 'customers' ? 'on' : ''}">Khách hàng</button></div>
    <div class="tools"><input type="search" id="q" placeholder="Tên, SĐT..." value="${esc(saleQ)}"><label class="chip"><input type="checkbox" id="debt" ${saleDebt ? 'checked' : ''}> Còn nợ</label></div>
    <div class="stats"><div><span>Khách còn nợ</span><b class="bad">${money(sum(D.orders, o => Math.max(0, debtOf(o))))}</b></div><div><span>Đơn chưa giao</span><b>${D.orders.filter(o => o.status === 'Đã đặt' || o.status === 'Đang làm').length}</b></div></div>`;
  let list;
  if (saleTab === 'orders') {
    list = D.orders.filter(o => { const c = byId('customers', o.customer_id); return (!saleDebt || debtOf(o) > 0) && (!q || norm([c.name, c.phone, o.note, ...o.items.map(itemText)].join(' ')).includes(q)); })
      .sort((a, b) => b.date.localeCompare(a.date) || String(b.created_at).localeCompare(String(a.created_at)))
      .map(o => { const c = byId('customers', o.customer_id), d = debtOf(o); return `<article data-order="${o.id}">
        <div class="line"><b>${esc(c.name)}</b><b>${money(o.total)}</b></div>
        <div>${o.items.map(i => esc(itemText(i))).join('<br>')}</div>
        <div class="line muted"><span>${vn(o.date)}${o.due && o.status !== 'Đã giao' ? ' · hẹn ' + vnShort(o.due) : ''} · ${esc(o.status)}</span><span class="tag ${o.status === 'Huỷ' ? '' : d > 0 ? 'bad' : 'ok'}">${o.status === 'Huỷ' ? 'Đã huỷ' : d > 0 ? 'Nợ ' + money(d) : d < 0 ? 'Dư ' + money(-d) : 'Đã thu đủ'}</span></div>
        <div class="row">${tel(c.phone)}<button class="btn" data-money-in>💵 Thu tiền</button>${o.photos?.length ? `<button class="btn" data-photos>📷 ${o.photos.length}</button>` : ''}</div></article>`; });
  } else {
    list = D.customers.filter(c => (!saleDebt || custDebt(c.id) > 0) && (!q || norm([c.name, c.phone, c.address].join(' ')).includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
      .map(c => `<article data-cust="${c.id}"><div class="line"><b>${esc(c.name)}</b><span class="${custDebt(c.id) > 0 ? 'bad' : 'muted'}">Nợ ${money(custDebt(c.id))}</span></div>
        <div class="muted">${esc([c.address, c.note].filter(Boolean).join(' · '))}</div><div class="row">${tel(c.phone)}<button class="btn" data-new-order>＋ Đơn mới</button></div></article>`);
  }
  main.innerHTML = tabs + `<div class="list">${list.join('') || '<p class="empty">Chưa có dữ liệu. Bấm ＋ để thêm.</p>'}</div><button class="fab">＋</button>`;
  $$('[data-t]').forEach(b => b.onclick = () => { saleTab = b.dataset.t; render(); });
  $('#q').onchange = e => { saleQ = e.target.value; render(); };
  $('#debt').onchange = e => { saleDebt = e.target.checked; render(); };
  $('.fab').onclick = () => saleTab === 'orders' ? editOrder() : editCustomer();
  $$('[data-order]').forEach(a => a.onclick = e => {
    const o = byId('orders', a.dataset.order);
    if (e.target.closest('a')) return;
    if (e.target.closest('[data-money-in]')) return collect(o);
    if (e.target.closest('[data-photos]')) return showPhotos(o.photos);
    editOrder(o);
  });
  $$('[data-cust]').forEach(a => a.onclick = e => {
    const c = byId('customers', a.dataset.cust);
    if (e.target.closest('a')) return;
    e.target.closest('[data-new-order]') ? editOrder(null, c) : editCustomer(c);
  });
}

function editCustomer(c) {
  const orders = c ? D.orders.filter(o => o.customer_id === c.id) : [];
  formSheet(c ? 'Khách hàng' : 'Thêm khách', `
    ${field('Tên khách', 'name', c?.name ?? '', 'text', 'required')}${field('Số điện thoại', 'phone', c?.phone ?? '', 'tel')}
    ${field('Địa chỉ', 'address', c?.address ?? '')}${area('Ghi chú', 'note', c?.note ?? '')}
    ${orders.length ? '<b>Lịch sử mua</b>' + orders.map(o => `<div class="box">${vn(o.date)} · ${money(o.total)} · nợ ${money(debtOf(o))}<br><small>${o.items.map(i => esc(itemText(i))).join('; ')}</small></div>`).join('') : ''}`, {
    onSave: v => save('customers', { ...(c && { id: c.id }), name: v.name.trim(), phone: v.phone, address: v.address, note: v.note }),
    onDelete: c && (() => { if (orders.length) throw new Error('Khách đã có đơn hàng nên không xoá được'); return remove('customers', c.id); })
  });
}

function editOrder(o, cust) {
  const c0 = o ? byId('customers', o.customer_id) : cust || {};
  let items = o ? o.items.map(i => ({ ...i })) : [{ product: 'Ghế thẳng', qty: 1 }];
  let box;
  const colors = D.samples.filter(s => s.kind === 'color').map(s => s.name), patterns = D.samples.filter(s => s.kind === 'pattern').map(s => s.name);
  formSheet(o ? 'Sửa đơn hàng' : 'Đơn hàng mới', `
    ${field('Tên khách', 'cname', c0.name ?? '', 'text', 'list="custs" required autocomplete="off"')}${datalist('custs', D.customers.map(c => c.name))}
    <div class="cols">${field('Số điện thoại', 'phone', c0.phone ?? '', 'tel')}${field('Địa chỉ', 'address', c0.address ?? '')}</div>
    <div class="cols">${field('Ngày đặt', 'date', o?.date ?? today(), 'date', 'required')}${field('Ngày hẹn giao', 'due', o?.due ?? '', 'date')}</div>
    ${select('Tình trạng', 'status', STATUS, o?.status ?? 'Đã đặt')}
    <div data-items></div><button type="button" class="btn wide" data-add>＋ Thêm sản phẩm</button>
    ${datalist('prods', [...PRODUCTS, ...D.orders.flatMap(x => x.items.map(i => i.product))])}${datalist('pats', patterns)}${datalist('cols', colors)}
    <div class="cols">${moneyField('Phí giao / lắp', 'ship', o?.ship)}${moneyField('Giảm giá', 'discount', o?.discount)}</div>
    <div class="total">Tổng đơn: <b data-total></b></div>
    ${o ? `<p class="muted">Đã thu ${money(paidOf(o))}. Thu thêm bằng nút "Thu tiền" ngoài danh sách.</p>` : moneyField('Khách đặt cọc', 'deposit', 0)}
    ${area('Ghi chú đơn', 'note', o?.note ?? '')}
    <label>Ảnh (mẫu khách chọn, bản vẽ, giao hàng)</label><div data-box></div>`, {
    onReady(f) {
      box = photoBox($('[data-box]', f), o?.photos);
      const total = () => sum(items, i => i.qty * i.price) + num(f.ship.value) - num(f.discount.value);
      const showTotal = () => $('[data-total]', f).textContent = money(total());
      f.total = total;
      const draw = () => {
        $('[data-items]', f).innerHTML = items.map((i, k) => `<fieldset data-k="${k}"><legend>Sản phẩm ${k + 1}</legend>
          <label>Loại<input data-f="product" list="prods" value="${esc(i.product)}" autocomplete="off" placeholder="Chọn hoặc gõ"></label>
          <label>Kích thước (ghi tự do)<input data-f="size" value="${esc(i.size)}" placeholder="VD: dài 1m5; bàn 60x60"></label>
          <div class="cols"><label>Hoạ tiết<input data-f="pattern" list="pats" value="${esc(i.pattern)}"></label><label>Màu<input data-f="color" list="cols" value="${esc(i.color)}"></label></div>
          <label>Chữ trên ghế / ghi chú<input data-f="text" value="${esc(i.text)}" placeholder="VD: Gia đình ông A kính tặng"></label>
          <div class="cols"><label>Số lượng<input data-f="qty" inputmode="numeric" value="${esc(i.qty)}"></label><label>Đơn giá<input data-f="price" data-money inputmode="numeric" value="${i.price ? money(i.price) : ''}"></label></div>
          <div class="line"><span data-sub>Thành tiền: ${money(i.qty * i.price)}</span>${items.length > 1 ? '<button type="button" class="btn danger" data-rm>Bỏ</button>' : ''}</div></fieldset>`).join('');
        $$('fieldset', f).forEach(fs => {
          const i = items[fs.dataset.k];
          $$('[data-f]', fs).forEach(inp => inp.addEventListener('input', () => {
            const k = inp.dataset.f;
            setTimeout(() => { i[k] = k === 'qty' ? dec(inp.value) : k === 'price' ? num(inp.value) : inp.value; $('[data-sub]', fs).textContent = 'Thành tiền: ' + money(i.qty * i.price); showTotal(); });
          }));
          const rm = $('[data-rm]', fs); if (rm) rm.onclick = () => { items.splice(fs.dataset.k, 1); draw(); };
        });
        showTotal();
      };
      draw();
      $('[data-add]', f).onclick = () => { const last = items.at(-1); items.push({ product: '', qty: 1, pattern: last.pattern, color: last.color }); draw(); };
      f.ship.addEventListener('input', () => setTimeout(showTotal)); f.discount.addEventListener('input', () => setTimeout(showTotal));
      f.cname.onchange = () => { const c = D.customers.find(x => x.name === f.cname.value.trim()); if (c) { f.phone.value = c.phone || ''; f.address.value = c.address || ''; } };
    },
    async onSave(v, f) {
      const list = items.filter(i => i.product && i.qty > 0);
      if (!list.length) { toast('Nhập loại và số lượng sản phẩm'); return false; }
      const name = v.cname.trim(), phone = v.phone.trim();
      // trùng tên nhưng khác số điện thoại = khách khác
      let c = D.customers.find(x => norm(x.name) === norm(name) && (!phone || !x.phone || x.phone === phone));
      c = await save('customers', c ? { id: c.id, phone: phone || c.phone, address: v.address || c.address } : { name, phone, address: v.address });
      let order;
      await box.commit(async photos => order = await save('orders', {
        ...(o && { id: o.id }), customer_id: c.id, date: v.date, due: v.due || null, status: v.status, items: list,
        ship: num(v.ship), discount: num(v.discount), total: f.total(), note: v.note, photos
      }));
      if (!o && num(v.deposit)) await save('order_payments', { order_id: order.id, date: v.date, amount: num(v.deposit), note: 'Đặt cọc' });
    },
    onDelete: o && (() => remove('orders', o.id))
  });
}

function collect(o) {
  const c = byId('customers', o.customer_id), pays = D.order_payments.filter(p => p.order_id === o.id);
  formSheet('Thu tiền: ' + c.name, `<p>Tổng ${money(o.total)} · còn nợ <b>${money(debtOf(o))}</b></p>
    ${pays.map(p => `<div class="line box"><span>${vn(p.date)} · ${money(p.amount)} ${esc(p.note || '')}</span><button type="button" class="btn danger" data-delpay="${p.id}">Xoá</button></div>`).join('')}
    ${field('Ngày thu', 'date', today(), 'date', 'required')}${moneyField('Số tiền', 'amount', Math.max(0, debtOf(o)))}${field('Ghi chú', 'note', '', 'text', 'placeholder="Tiền mặt, chuyển khoản..."')}`, {
    onReady: f => $$('[data-delpay]', f).forEach(b => b.onclick = async () => {
      if (!confirm('Xoá lần thu này?')) return;
      try { await remove('order_payments', b.dataset.delpay); await closeSheet(); render(); } catch (e) { fail(e); }
    }),
    async onSave(v) {
      if (!num(v.amount)) { toast('Nhập số tiền'); return false; }
      await save('order_payments', { order_id: o.id, date: v.date, amount: num(v.amount), note: v.note });
    }
  });
}
