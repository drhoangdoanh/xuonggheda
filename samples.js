'use strict';
// ===== MẪU MÀU & HOẠ TIẾT =====
// Các bước gợi ý để tham khảo, thợ chỉnh lại theo tay nghề thực tế của xưởng.
const METHODS = {
  'Trơn / rắc đá hạt': '1. Quét chống dính khuôn.\n2. Trộn khô đá hạt + bột đá + bột màu + xi măng cho đều màu, rồi mới thêm nước.\n3. Đổ lớp mặt, dàn đều và đầm kỹ để hết rỗ.\n4. Đặt cốt thép, đổ lớp vữa lưng.\n5. Tháo khuôn, dưỡng ẩm, mài thô - vá lỗ - mài mịn - đánh bóng.',
  'Khuôn chỉ ngăn màu': '1. Uốn chỉ (nhựa/nhôm/đồng) theo mẫu, đặt lên mặt khuôn.\n2. Đổ từng màu vào từng ô, màu đậm trước, không để tràn.\n3. Đợi se mặt, đổ lớp đá nền.\n4. Đặt cốt thép, đổ lớp lưng.\n5. Mài cho lộ đều đường chỉ, đánh bóng.',
  'Khuôn rời (nhấc ra rồi đổ nền)': '1. Đặt khuôn hoạ tiết (nhựa/cao su/tôn) lên mặt khuôn chính.\n2. Đổ hỗn hợp màu hoạ tiết vào lòng khuôn, gạt phẳng.\n3. Đợi se nhẹ, nhấc khuôn thẳng đứng.\n4. Đổ màu nền xung quanh, đầm nhẹ tay.\n5. Đặt cốt thép, đổ lưng, dưỡng và mài bóng.',
  'Chữ / logo đề can': '1. Cắt chữ đề can, chú ý dán NGƯỢC (đối xứng gương) vì đúc úp mặt.\n2. Đổ màu chữ trước vào phần khoét.\n3. Bóc đề can khi mép đã đứng.\n4. Đổ màu nền, đặt cốt thép, đổ lưng.\n5. Mài nhẹ tay vùng chữ, đánh bóng.',
  'Đắp / vẽ tay': '1. In hoặc vẽ phác mẫu dưới đáy khuôn.\n2. Đắp từng mảng màu bằng bay nhỏ hoặc túi bóp.\n3. Đợi se, đổ nền, đặt cốt thép, đổ lưng.\n4. Tháo khuôn, mài và đánh bóng.',
  'Khác': ''
};
const INGREDIENTS = ['Xi măng đen', 'Xi măng trắng', 'Đá trắng', 'Đá đen', 'Đá đỏ', 'Đá vàng', 'Đá xanh', 'Bột đá', 'Bột màu đỏ', 'Bột màu vàng', 'Bột màu xanh', 'Bột màu đen', 'Cát', 'Keo', 'Nước'];
let sampleTab = 'color';

async function viewSamples(main) {
  const rows = D.samples.filter(s => s.kind === sampleTab).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  main.innerHTML = `<div class="tabs"><button data-t="color" class="${sampleTab === 'color' ? 'on' : ''}">Màu sắc</button><button data-t="pattern" class="${sampleTab === 'pattern' ? 'on' : ''}">Hoạ tiết</button></div>
    <div class="grid">${rows.map(s => `<article data-id="${s.id}"><div class="pic" data-pic="${s.id}">${s.photos?.length ? '' : 'Chưa có ảnh'}</div><b>${esc(s.name)}</b><div class="muted">${esc(sampleTab === 'color' ? s.recipe.map(r => r.name).join(', ') : s.method)}</div></article>`).join('') || '<p class="empty">Chưa có mẫu. Bấm ＋ để thêm.</p>'}</div>
    <button class="fab">＋</button>`;
  $$('[data-t]').forEach(b => b.onclick = () => { sampleTab = b.dataset.t; render(); });
  $('.fab').onclick = () => editSample();
  $$('article[data-id]').forEach(a => a.onclick = () => editSample(byId('samples', a.dataset.id)));
  const withPic = rows.filter(s => s.photos?.length);
  try {
    const urls = await photoURLs(withPic.map(s => s.photos[0]));
    withPic.forEach((s, i) => { const el = $(`[data-pic="${s.id}"]`); if (el) el.style.backgroundImage = `url("${urls[i]}")`; });
  } catch (e) { fail(e); }
}

function editSample(s) {
  const kind = s?.kind ?? sampleTab, isColor = kind === 'color';
  let recipe = s?.recipe?.map(r => ({ ...r })) ?? (isColor ? [{ name: 'Xi măng trắng', qty: '', unit: 'kg' }, { name: 'Đá trắng', qty: '', unit: 'kg' }, { name: '', qty: '', unit: 'g' }] : []);
  let box;
  formSheet(isColor ? 'Mẫu màu' : 'Mẫu hoạ tiết', `
    ${field(isColor ? 'Tên / mã màu' : 'Tên / mã hoạ tiết', 'name', s?.name ?? '', 'text', `required placeholder="${isColor ? 'VD: M01 xanh rêu' : 'VD: H01 hoa sen'}"`)}
    <label>Ảnh thành phẩm / khuôn</label><div data-box></div>
    ${isColor ? `<b>Công thức cho 1 mẻ (ghi rõ mẻ làm được gì ở ghi chú)</b><div data-recipe></div><button type="button" class="btn" data-add>＋ Thêm nguyên liệu</button>${datalist('ings', INGREDIENTS)}
      ${field('Tính nhanh cho số mẻ', 'times', '1', 'text', 'inputmode="decimal"')}<div class="box" data-scaled></div>
      ${area('Cách trộn, ghi chú', 'steps', s?.steps ?? '', 'rows="4"')}`
      : `${select('Phương pháp đúc', 'method', Object.keys(METHODS), s?.method ?? 'Khuôn chỉ ngăn màu')}
      ${area('Bộ khuôn (chất liệu, kích thước, số lượng, cất ở đâu)', 'mold', s?.mold ?? '')}
      ${area('Các bước làm', 'steps', s?.steps ?? '', 'rows="8"')}<button type="button" class="btn" data-hint>💡 Điền các bước gợi ý</button>`}`, {
    onReady(f) {
      box = photoBox($('[data-box]', f), s?.photos);
      if (!isColor) {
        $('[data-hint]', f).onclick = () => { if (!f.steps.value || confirm('Thay nội dung đang có?')) f.steps.value = METHODS[f.method.value]; };
        return;
      }
      const scaled = () => {
        const n = dec(f.times.value) || 1;
        $('[data-scaled]', f).innerHTML = `Cần cho ${esc(String(n).replace('.', ','))} mẻ: ` + (recipe.filter(r => r.name && r.qty).map(r => `<br>• ${esc(r.name)}: <b>${(Math.round(dec(r.qty) * n * 100) / 100).toLocaleString('vi-VN')}</b> ${esc(r.unit)}`).join('') || '<br>(chưa nhập định lượng)');
      };
      const draw = () => {
        $('[data-recipe]', f).innerHTML = recipe.map((r, k) => `<div class="ing" data-k="${k}"><input data-f="name" list="ings" value="${esc(r.name)}" placeholder="Nguyên liệu"><input data-f="qty" inputmode="decimal" value="${esc(r.qty)}" placeholder="Lượng"><input data-f="unit" value="${esc(r.unit)}" placeholder="đv"><button type="button" class="btn" data-rm>✕</button></div>`).join('');
        $$('.ing', f).forEach(row => {
          $$('[data-f]', row).forEach(i => i.oninput = () => { recipe[row.dataset.k][i.dataset.f] = i.value; scaled(); });
          $('[data-rm]', row).onclick = () => { recipe.splice(row.dataset.k, 1); draw(); };
        });
        scaled();
      };
      draw();
      $('[data-add]', f).onclick = () => { recipe.push({ name: '', qty: '', unit: 'kg' }); draw(); };
      f.times.oninput = scaled;
    },
    onSave: v => box.commit(photos => save('samples', {
      ...(s && { id: s.id }), kind, name: v.name.trim(), method: v.method ?? null, mold: v.mold ?? null, steps: v.steps, recipe: recipe.filter(r => r.name), photos
    })),
    onDelete: s && (() => remove('samples', s.id))
  });
}
