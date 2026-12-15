'use strict';
// ===== BÁO CÁO =====
let range = { from: today().slice(0, 8) + '01', to: today(), preset: 'month' };
function setPreset(p) {
  const t = today(), y = +t.slice(0, 4), m = +t.slice(5, 7) - 1, d = (a, b, c) => iso(new Date(a, b, c, 12));
  const r = { month: [d(y, m, 1), d(y, m + 1, 0)], last: [d(y, m - 1, 1), d(y, m, 0)], year: [d(y, 0, 1), d(y, 11, 31)], all: ['2000-01-01', '2100-01-01'] }[p];
  range = r ? { from: r[0], to: r[1], preset: p } : { ...range, preset: p };
}
const inRange = d => d >= range.from && d <= range.to;
const group = (list, key, val) => {
  const m = new Map();
  list.forEach(x => { const k = key(x) || '(không ghi)'; const v = m.get(k) || [0, 0]; const [a, b] = val(x); v[0] += a; v[1] += b; m.set(k, v); });
  return [...m].sort((a, b) => b[1][1] - a[1][1] || b[1][0] - a[1][0]);
};
const table = (head, rows) => rows.length ? `<div class="scroll"><table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map((c, i) => `<td>${i ? esc(c) : esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>` : '<p class="muted">Không có dữ liệu.</p>';

function reportData() {
  const orders = D.orders.filter(o => inRange(o.date) && o.status !== 'Huỷ');
  const buys = D.purchases.filter(p => inRange(p.date));
  const att = D.attendance.filter(a => inRange(a.date));
  const collected = sum(D.order_payments.filter(p => inRange(p.date)), p => p.amount);
  const wagesPaid = sum(D.wage_payments.filter(p => inRange(p.date)), p => p.amount);
  const revenue = sum(orders, o => o.total), materials = sum(buys.filter(p => isMaterial(p.category)), p => p.amount);
  const others = sum(buys, p => p.amount) - materials, wages = sum(att, earn);
  return { orders, buys, collected, wagesPaid, revenue, materials, others, wages, profit: revenue - materials - others - wages, buyPaid: sum(buys, p => p.paid) };
}

function viewReport(main) {
  const r = reportData();
  const items = r.orders.flatMap(o => o.items);
  const workerDebt = sum(D.workers, w => Math.max(0, sum(D.attendance.filter(a => a.worker_id === w.id), earn) - sum(D.wage_payments.filter(a => a.worker_id === w.id), p => p.amount)));
  const stat = (label, v, cls = '') => `<div><span>${label}</span><b class="${cls}">${money(v)}</b></div>`;
  main.innerHTML = `<div class="tools">${[['month', 'Tháng này'], ['last', 'Tháng trước'], ['year', 'Năm nay'], ['all', 'Tất cả'], ['custom', 'Chọn ngày']].map(([k, t]) => `<button class="btn ${range.preset === k ? 'primary' : ''}" data-p="${k}">${t}</button>`).join('')}</div>
    ${range.preset === 'custom' ? `<div class="cols">${field('Từ ngày', 'from', range.from, 'date')}${field('Đến ngày', 'to', range.to, 'date')}</div>` : ''}
    <h3>Lãi lỗ ước tính</h3><div class="stats">${stat('Doanh thu đơn hàng', r.revenue)}${stat('Vật tư đã mua', r.materials)}${stat('Chi phí khác', r.others)}${stat('Tiền công thợ', r.wages)}${stat('Lãi ước tính', r.profit, r.profit < 0 ? 'bad' : 'ok')}</div>
    <p class="muted">Lãi ước tính = doanh thu − vật tư mua trong kỳ − chi phí − tiền công (chưa trừ vật tư còn tồn kho).</p>
    <h3>Tiền thực thu, thực chi</h3><div class="stats">${stat('Đã thu của khách', r.collected)}${stat('Đã trả mua hàng', r.buyPaid)}${stat('Đã trả thợ', r.wagesPaid)}${stat('Chênh lệch', r.collected - r.buyPaid - r.wagesPaid)}</div>
    <p class="muted">Tiền trả mua hàng được tính theo ngày mua.</p>
    <h3>Công nợ hiện tại</h3><div class="stats">${stat('Khách nợ xưởng', sum(D.orders, o => Math.max(0, debtOf(o))), 'bad')}${stat('Xưởng nợ người bán', sum(D.purchases, owed), 'bad')}${stat('Xưởng nợ thợ', workerDebt, 'bad')}</div>
    <h3>Chi theo mục</h3>${table(['Mục', 'Số tiền'], group(r.buys, p => p.category, p => [0, p.amount]).map(([k, v]) => [k, money(v[1])]))}
    <h3>Khách hàng</h3>${table(['Khách', 'Số đơn', 'Mua', 'Còn nợ'], group(r.orders, o => o.customer_id, o => [1, o.total]).map(([id, v]) => [byId('customers', id).name, v[0], money(v[1]), money(custDebt(id))]))}
    <h3>Sản phẩm</h3>${table(['Loại', 'SL', 'Tiền hàng'], group(items, i => i.product, i => [i.qty, i.qty * i.price]).map(([k, v]) => [k, v[0], money(v[1])]))}
    <h3>Hoạ tiết bán chạy</h3>${table(['Hoạ tiết', 'SL'], group(items, i => i.pattern, i => [0, i.qty]).map(([k, v]) => [k, v[1]]))}
    <h3>Màu bán chạy</h3>${table(['Màu', 'SL'], group(items, i => i.color, i => [0, i.qty]).map(([k, v]) => [k, v[1]]))}
    <button class="btn primary wide" data-csv>⬇ Xuất Excel (CSV) thu chi trong kỳ</button>`;
  $$('[data-p]').forEach(b => b.onclick = () => { setPreset(b.dataset.p); render(); });
  $$('[name=from],[name=to]').forEach(i => i.onchange = () => { range[i.name] = i.value; render(); });
  $('[data-csv]').onclick = exportCSV;
}

function exportCSV() {
  const rows = [['Ngày', 'Loại', 'Mục', 'Đối tượng', 'Thu', 'Chi', 'Ghi chú'],
    ...D.order_payments.filter(p => inRange(p.date)).map(p => [p.date, 'Thu', 'Bán hàng', byId('customers', byId('orders', p.order_id).customer_id).name, p.amount, '', p.note]),
    ...D.purchases.filter(p => inRange(p.date)).map(p => [p.date, 'Chi', p.category, p.supplier, '', p.paid, [p.name, p.note, owed(p) ? 'còn nợ ' + owed(p) : ''].filter(Boolean).join(' - ')]),
    ...D.wage_payments.filter(p => inRange(p.date)).map(p => [p.date, 'Chi', 'Tiền công', byId('workers', p.worker_id).name, '', p.amount, p.note])];
  // chặn công thức độc hại khi mở bằng Excel
  const cell = v => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const [h, ...body] = rows; body.sort((a, b) => a[0].localeCompare(b[0]));
  shareFile(new Blob(['﻿' + [h, ...body].map(r => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }), `thu-chi-${range.from}_${range.to}.csv`, 'Thu chi');
}
