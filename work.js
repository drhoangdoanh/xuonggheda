'use strict';
// ===== CHẤM CÔNG =====
let week = monday(today()), dayPick = today();
const WD = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const earn = a => a.units * a.rate + +a.extra;

function weekData(ws) {
  const days = WD.map((_, i) => addDays(ws, i));
  const rows = D.workers.map(w => {
    const all = D.attendance.filter(a => a.worker_id === w.id);
    const pays = D.wage_payments.filter(p => p.worker_id === w.id);
    const marks = days.map(d => all.find(a => a.date === d));
    const list = marks.filter(Boolean);
    const units = sum(list, a => a.units), wage = sum(list, a => a.units * a.rate), extra = sum(list, a => a.extra);
    const before = sum(all.filter(a => a.date < ws), earn) - sum(pays.filter(p => p.week_start < ws), p => p.amount);
    const thisPays = pays.filter(p => p.week_start === ws);
    const paid = sum(thisPays, p => p.amount);
    return { w, marks, units, wage, extra, before, paid, left: before + wage + extra - paid, pays: thisPays };
  }).filter(r => r.w.active || r.units || r.extra || r.before || r.paid);
  return { days, rows };
}
const mark = a => !a ? '' : a.units === 1 ? '✓' : a.units === 0 ? '✕' : String(a.units).replace('.', ',');

function viewWork(main) {
  const { days, rows } = weekData(week);
  if (!days.includes(dayPick)) dayPick = days.includes(today()) ? today() : days[0];
  main.innerHTML = `<div class="tools week"><button class="btn" data-w="-7">‹</button><b>Tuần ${vnShort(days[0])} – ${vn(days[6])}</b><button class="btn" data-w="7">›</button></div>
    <div class="days">${days.map((d, i) => `<button data-d="${d}" class="${d === dayPick ? 'on' : ''}">${WD[i]}<small>${vnShort(d)}</small></button>`).join('')}</div>
    <div class="list">${rows.map(r => {
      const a = r.marks[days.indexOf(dayPick)];
      return `<article><div class="line"><b data-worker="${r.w.id}">${esc(r.w.name)} ✎</b><span class="muted">${money(r.w.day_rate)}/công</span></div>
        <div class="seg">${[[1, 'Đủ công'], [0.5, 'Nửa'], [1.5, '1,5'], [0, 'Nghỉ']].map(([u, t]) => `<button data-mark="${u}" data-id="${r.w.id}" class="${a && a.units === u ? 'on' : ''}">${t}</button>`).join('')}
          <button data-more="${r.w.id}" class="${a && (+a.extra || a.note) ? 'on' : ''}">＋Tiền</button></div>
        <div class="line muted"><span>Tuần: ${String(r.units).replace('.', ',')} công · ${money(r.wage + r.extra)}</span><span class="${r.left > 0 ? 'bad' : 'ok'}">Còn ${money(r.left)}</span></div>
        <div class="row">${tel(r.w.phone)}<button class="btn" data-pay="${r.w.id}">💵 Trả / ứng tiền</button></div></article>`;
    }).join('') || '<p class="empty">Chưa có thợ. Bấm ＋ để thêm thợ.</p>'}</div>
    ${rows.length ? '<button class="btn primary wide" data-img>🖼 Tạo ảnh bảng công gửi Zalo</button>' : ''}
    <button class="fab">＋</button>`;
  $$('[data-w]').forEach(b => b.onclick = () => { week = addDays(week, +b.dataset.w); dayPick = week; render(); });
  $$('[data-d]').forEach(b => b.onclick = () => { dayPick = b.dataset.d; render(); });
  $('.fab').onclick = () => editWorker();
  $$('[data-worker]').forEach(b => b.onclick = () => editWorker(byId('workers', b.dataset.worker)));
  $$('[data-mark]').forEach(b => b.onclick = async () => {
    const w = byId('workers', b.dataset.id), a = D.attendance.find(x => x.worker_id === w.id && x.date === dayPick), units = +b.dataset.mark;
    b.disabled = true;
    try {
      if (a && a.units === units && !+a.extra && !a.note) await remove('attendance', a.id);
      else await save('attendance', a ? { id: a.id, units } : { worker_id: w.id, date: dayPick, units, rate: w.day_rate, extra: 0 });
    } catch (e) { fail(e); }
    render();
  });
  $$('[data-more]').forEach(b => b.onclick = () => editDay(byId('workers', b.dataset.more), dayPick));
  $$('[data-pay]').forEach(b => b.onclick = () => payWorker(rows.find(r => r.w.id === b.dataset.pay)));
  const img = $('[data-img]'); if (img) img.onclick = weekImage;
}

function editDay(w, date) {
  const a = D.attendance.find(x => x.worker_id === w.id && x.date === date);
  formSheet(`${w.name} · ${vn(date)}`, `
    <div class="cols">${field('Số công', 'units', String(a?.units ?? 1).replace('.', ','), 'text', 'inputmode="decimal"')}${moneyField('Tiền công 1 ngày', 'rate', a?.rate ?? w.day_rate)}</div>
    ${moneyField('Tiền thêm (tăng ca, phụ cấp)', 'extra', a?.extra)}
    ${area('Ghi chú', 'note', a?.note ?? '')}`, {
    onSave: v => save('attendance', { ...(a ? { id: a.id } : { worker_id: w.id, date }), units: dec(v.units), rate: num(v.rate), extra: num(v.extra), note: v.note }),
    onDelete: a && (() => remove('attendance', a.id))
  });
}

function editWorker(w) {
  formSheet(w ? 'Sửa thợ' : 'Thêm thợ', `
    ${field('Tên thợ', 'name', w?.name ?? '', 'text', 'required')}
    ${field('Số điện thoại', 'phone', w?.phone ?? '', 'tel')}
    ${moneyField('Tiền công 1 ngày', 'day_rate', w?.day_rate)}
    ${select('Trạng thái', 'active', [['1', 'Đang làm'], ['0', 'Đã nghỉ']], w && !w.active ? '0' : '1')}
    <p class="muted">Đổi mức công chỉ áp dụng cho ngày chấm từ nay về sau.</p>`, {
    onSave: v => save('workers', { ...(w && { id: w.id }), name: v.name.trim(), phone: v.phone, day_rate: num(v.day_rate), active: v.active === '1' }),
    onDelete: w && (() => {
      if (D.attendance.some(a => a.worker_id === w.id) || D.wage_payments.some(a => a.worker_id === w.id)) throw new Error('Thợ đã có chấm công. Hãy chuyển sang "Đã nghỉ".');
      return remove('workers', w.id);
    })
  });
}

function payWorker(r) {
  formSheet(`Trả tiền: ${r.w.name}`, `
    <p>Tuần ${vnShort(week)} – ${vn(addDays(week, 6))}. Còn phải trả: <b>${money(r.left)}</b></p>
    ${r.pays.map(p => `<div class="line box"><span>${vn(p.date)} · ${money(p.amount)} ${esc(p.note || '')}</span><button type="button" class="btn danger" data-delpay="${p.id}">Xoá</button></div>`).join('')}
    ${field('Ngày thanh toán', 'date', today(), 'date', 'required')}
    ${moneyField('Số tiền', 'amount', Math.max(0, r.left))}
    ${field('Ghi chú', 'note', '', 'text', 'placeholder="Trả lương, ứng trước..."')}`, {
    onReady: f => $$('[data-delpay]', f).forEach(b => b.onclick = async () => {
      if (!confirm('Xoá lần trả này?')) return;
      try { await remove('wage_payments', b.dataset.delpay); await closeSheet(); render(); } catch (e) { fail(e); }
    }),
    async onSave(v) {
      if (!num(v.amount)) { toast('Nhập số tiền'); return false; }
      await save('wage_payments', { worker_id: r.w.id, week_start: week, date: v.date, amount: num(v.amount), note: v.note });
    }
  });
}

// ===== ẢNH BẢNG CÔNG =====
function drawWeek(ws, payDate) {
  const { days, rows } = weekData(ws);
  const cols = [['Thợ', 210], ...days.map((d, i) => [WD[i], 72, vnShort(d)]), ['Công', 80], ['Tiền công', 130], ['Thêm', 110], ['Nợ cũ', 120], ['Đã trả/ứng', 130], ['Còn lại', 140]];
  const W = sum(cols, c => c[1]) + 40, rh = 56, top = 130, H = top + rh * (rows.length + 2) + 90;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const F = (s, b) => g.font = `${b ? 'bold ' : ''}${s}px Roboto, system-ui, sans-serif`;
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  g.textBaseline = 'middle'; g.textAlign = 'center';
  g.fillStyle = '#111'; F(34, true); g.fillText(`BẢNG CHẤM CÔNG ${(D.settings[0]?.shop || '').toUpperCase()}`, W / 2, 42);
  F(24); g.fillText(`Tuần từ ${vn(days[0])} đến ${vn(days[6])}   •   Ngày thanh toán: ${vn(payDate)}`, W / 2, 90);
  const line = (y, cells, { head, total } = {}) => {
    let x = 20;
    cols.forEach(([, w], i) => {
      g.fillStyle = head ? '#1f4e46' : total ? '#f1ead8' : i === 7 ? '#fdf0ee' : '#fff';
      g.fillRect(x, y, w, rh); g.strokeStyle = '#9aa5a1'; g.strokeRect(x + .5, y + .5, w, rh);
      const t = String(cells[i] ?? '');
      g.fillStyle = head ? '#fff' : t === '✕' ? '#b3261e' : '#111';
      F(head ? 20 : 22, head || total || i === 0 || i === cols.length - 1);
      g.textAlign = i === 0 ? 'left' : i > 8 ? 'right' : 'center';
      const tx = i === 0 ? x + 10 : i > 8 ? x + w - 10 : x + w / 2;
      if (head && cols[i][2]) { g.fillText(t, tx, y + 18); F(16); g.fillText(cols[i][2], tx, y + 41); }
      else g.fillText(t, tx, y + rh / 2, w - 12);
      x += w;
    });
  };
  const n = x => String(x).replace('.', ',');
  line(top, cols.map(x => x[0]), { head: true });
  rows.forEach((r, k) => line(top + rh * (k + 1), [r.w.name, ...r.marks.map(mark), n(r.units), money(r.wage), money(r.extra), money(r.before), money(r.paid), money(r.left)]));
  line(top + rh * (rows.length + 1), ['TỔNG', ...days.map((_, i) => n(sum(rows, r => r.marks[i]?.units || 0))), n(sum(rows, r => r.units)),
    money(sum(rows, r => r.wage)), money(sum(rows, r => r.extra)), money(sum(rows, r => r.before)), money(sum(rows, r => r.paid)), money(sum(rows, r => r.left))], { total: true });
  g.textAlign = 'left'; g.fillStyle = '#444'; F(19);
  g.fillText('✓ = 1 công    0,5 = nửa ngày    ✕ = nghỉ    ô trống = chưa chấm. Anh em kiểm tra, sai báo lại.', 20, H - 55);
  g.fillText('Lập ngày ' + vn(today()), 20, H - 24);
  return c;
}

function weekImage() {
  sheet('Ảnh bảng công', `${field('Tuần bắt đầu từ thứ Hai', 'ws', week, 'date')}${field('Ngày thanh toán công', 'pd', addDays(week, 6), 'date')}
    <img class="full" data-zoom alt="Bảng công"><button class="btn primary wide">📤 Gửi Zalo / Lưu ảnh</button>`, el => {
    const ws = $('[name=ws]', el), pd = $('[name=pd]', el); let canvas;
    const draw = () => {
      ws.value = monday(ws.value || week); canvas = drawWeek(ws.value, pd.value || today());
      $('img', el).src = canvas.toDataURL('image/png');
    };
    ws.onchange = () => { pd.value = addDays(monday(ws.value), 6); draw(); };
    pd.onchange = draw; draw();
    // Tạo sẵn blob để lệnh chia sẻ chạy ngay trong thao tác bấm
    $('.primary', el).onclick = () => {
      const bin = atob(canvas.toDataURL('image/png').split(',')[1]);
      shareFile(new Blob([Uint8Array.from(bin, x => x.charCodeAt(0))], { type: 'image/png' }), `bang-cong-${ws.value}.png`, 'Bảng chấm công');
    };
  });
}
