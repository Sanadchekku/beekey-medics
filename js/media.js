// Photo uploads (partner photos, medicine images). Images are shrunk in the browser before they are
// saved, so they load fast on phones and fit in the database row.
//
// Use imageField('photo', currentUrl) inside a form: it renders a preview, a file picker and a
// hidden input named `photo` that holds the resized image (data URL) when the form is submitted.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function resizeImage(file, maxW = 600, maxH = 600, quality = 0.82) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, maxW / img.width, maxH / img.height);
      const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); // transparent PNGs → white, not black
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      res(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => rej(new Error('Not an image'));
    img.src = URL.createObjectURL(file);
  });
}

/** Preview + picker + hidden value. `label` e.g. "Shop photo". */
export function imageField(name, current = '', label = 'Photo', hint = 'JPG or PNG · shown to customers') {
  return `<div class="img-field">
    <span class="img-prev" data-img-prev="${name}">${current ? `<img src="${esc(current)}" alt="" />` : '📷'}</span>
    <div><b>${esc(label)}</b><p class="muted small">${esc(hint)}</p>
      <label class="btn btn-sm btn-ghost">Choose image<input type="file" accept="image/*" data-img-for="${name}" hidden /></label>
      ${current ? `<label class="check small"><input type="checkbox" name="${name}-remove" /> <span>Remove</span></label>` : ''}</div>
    <input type="hidden" name="${name}" value="" />
  </div>`;
}

document.addEventListener('change', async (e) => {
  const name = e.target.dataset?.imgFor;
  if (!name || !e.target.files[0]) return;
  const form = e.target.closest('form');
  try {
    const url = await resizeImage(e.target.files[0]);
    form.querySelector(`input[type=hidden][name="${name}"]`).value = url;
    form.querySelector(`[data-img-prev="${name}"]`).innerHTML = `<img src="${url}" alt="" />`;
  } catch {
    e.target.value = '';
    alert('Please choose a JPG, PNG or WebP image');
  }
});

/** Resolve the photo after submit: new upload › keep current › removed. */
export function pickedImage(data, name, current = '') {
  if (data[name]) return data[name];
  if (data[`${name}-remove`]) return '';
  return current || '';
}
