import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const base = process.env.PORTFOLIO_TEST_URL;
const passwordFile = process.env.PORTFOLIO_TEST_PASSWORD_FILE;
if (!base || !passwordFile) throw new Error('Set PORTFOLIO_TEST_URL and PORTFOLIO_TEST_PASSWORD_FILE.');
const password = (await readFile(passwordFile, 'utf8')).trim();
const png = await readFile(new URL('../public/profile.png', import.meta.url));
const webp = await readFile(new URL('../public/images/kaos.webp', import.meta.url));

let cookie = '';
let token = '';

async function call(path, { method = 'GET', body, status = 200, csrf = true, auth = true } = {}) {
  const headers = { Accept: 'application/json' };
  if (auth && cookie) headers.Cookie = cookie;
  if (csrf && auth && token && method !== 'GET') headers['X-CSRF-Token'] = token;
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const response = await fetch(base + '/api/' + path, {
    method, headers, body: body instanceof FormData || !body ? body : JSON.stringify(body),
  });
  const next = response.headers.getSetCookie().at(-1);
  if (auth && next) cookie = next.split(';')[0];
  const json = await response.json();
  assert.equal(response.status, status, path + ' ' + JSON.stringify(json));
  assert.match(response.headers.get('cache-control'), /\bno-store\b/);
  if (json.data?.csrf) token = json.data.csrf;
  return json.data ?? json.error;
}

function imageForm(bytes, filename, alt) {
  const form = new FormData();
  if (bytes) form.set('file', new Blob([bytes]), filename);
  form.set('alt', alt);
  return form;
}

async function login(credential = password, identifier = 'qaadmin') {
  await call('auth/session');
  const before = cookie;
  const logged = await call('auth/login', { method: 'POST', body: { identifier, password: credential } });
  assert.equal(logged.user.username, 'qaadmin');
  assert.notEqual(cookie, before);
}

const original = await call('public/portfolio', { auth: false });
assert.deepEqual(await call('public/theme', { auth: false }), { tone: original.settings.tone });
assert.equal(original.items.length, 6);
assert.equal(original.featured.length, 4);
assert.equal(original.testimonials.length, 0);
assert.equal((await call('admin/dashboard', { status: 401, auth: false })).code, 'AUTH_REQUIRED');
assert.equal((await call('setup/first-admin', { method: 'POST', status: 404, auth: false })).code, 'NOT_FOUND');
await login();
const dashboard = await call('admin/dashboard');
assert.deepEqual([dashboard.counts.items, dashboard.counts.categories, dashboard.counts.service], [6, 3, 2]);
assert.equal(dashboard.activity.reduce((sum, month) => sum + month.count, 0), 6);
const startSlider = await call('admin/featured');
let media;
let item;
let review;
let sliderChanged = false;
let profileChanged = false;
let settingsChanged = false;
let changedPassword = false;
const newPassword = 'Temporary-' + crypto.randomUUID();

try {
  const content = { title: 'Produk QA & Uji', description: 'Deskripsi pengujian', details: 'Konten uji sementara', category: 'digital', price: 123456, status: 'draft' };
  await call('admin/items', { method: 'POST', body: content, status: 403, csrf: false });
  await call('admin/items', { method: 'POST', body: { ...content, price: -1 }, status: 422 });
  await call('admin/media', { method: 'POST', body: imageForm(png, 'salah.jpg', 'Format keliru'), status: 422 });
  media = await call('admin/media', { method: 'POST', body: imageForm(png, 'potret-qa.png', 'Potret uji'), status: 201 });
  const privateMedia = await fetch(base + media.url);
  assert.equal(privateMedia.status, 404);
  const managedMedia = await fetch(base + media.url, { headers: { Cookie: cookie }, method: 'HEAD' });
  assert.equal(managedMedia.status, 200);
  assert.equal(managedMedia.headers.get('content-type'), 'image/png');

  item = await call('admin/items', { method: 'POST', body: { ...content, media_id: media.id }, status: 201 });
  assert.equal(item.image.url, media.url);
  assert.ok(!(await call('public/portfolio', { auth: false })).items.some(row => row.id === item.id));
  const search = await call('admin/items?q=Produk%20QA&status=draft&category=digital');
  assert.equal(search.rows[0].id, item.id);
  await call('admin/media/' + media.id, { method: 'DELETE', status: 409 });
  await call('admin/items/' + item.id, { method: 'PUT', body: { ...content, media_id: media.id, status: 'published' } });
  assert.equal((await fetch(base + media.url)).status, 200);
  assert.equal((await call('admin/items/' + item.id)).status, 'published');

  await call('admin/profile', { method: 'PUT', body: { ...original.profile, name: 'Profil QA', photo_id: media.id } });
  profileChanged = true;
  await call('admin/media/' + media.id, { method: 'POST', body: imageForm(webp, 'pengganti.webp', 'WebP'), status: 422 });
  const patch = await call('admin/media/' + media.id, { method: 'POST', body: imageForm(null, '', 'Alt baru') });
  assert.equal(patch.alt, 'Alt baru');
  const replacement = await call('admin/media/' + media.id, { method: 'POST', body: imageForm(png, 'pengganti.png', 'Potret baru') });
  assert.notEqual(replacement.url, media.url);
  assert.equal((await fetch(base + media.url)).status, 404);
  assert.equal((await call('public/portfolio', { auth: false })).profile.photo.url, replacement.url);

  const slides = [{ item_id: item.id, active: true }, ...startSlider.slides.slice().reverse()];
  await call('admin/featured', { method: 'PUT', body: { slides: [...slides, slides[0]], interval: 4500 }, status: 422 });
  await call('admin/featured', { method: 'PUT', body: { slides, interval: 4500 } });
  sliderChanged = true;
  assert.equal((await call('public/portfolio', { auth: false })).featured[0], item.id);
  await call('admin/featured', { method: 'PUT', body: { slides: [{ ...slides[0], active: false }, ...slides.slice(1)], interval: 4500 } });
  assert.ok(!(await call('public/portfolio', { auth: false })).featured.includes(item.id));

  const testimonial = { name: 'QA Testimoni', role: 'Penguji', review: 'Ulasan uji yang tidak ditayangkan pada produksi.', rating: 4, status: 'draft' };
  await call('admin/testimonials', { method: 'POST', body: { ...testimonial, rating: 6 }, status: 422 });
  review = await call('admin/testimonials', { method: 'POST', body: testimonial, status: 201 });
  assert.equal((await call('public/portfolio', { auth: false })).testimonials.length, 0);
  await call('admin/testimonials/' + review.id, { method: 'PUT', body: { ...testimonial, status: 'published' }, status: 422 });
  await call('admin/testimonials/' + review.id, { method: 'PUT', body: { ...testimonial, status: 'published', verified: true } });
  assert.equal((await call('public/portfolio', { auth: false })).testimonials[0].rating, 4);

  await call('admin/settings', { method: 'PUT', body: { ...original.settings, whatsapp: '+1 0000000000' }, status: 422 });
  await call('admin/settings', { method: 'PUT', body: { ...original.settings, animation: false, tone: 'sky', seo_title: 'Judul QA' } });
  settingsChanged = true;
  assert.equal((await call('public/portfolio', { auth: false })).settings.seo_title, 'Judul QA');
  assert.deepEqual(await call('public/theme', { auth: false }), { tone: 'sky' });
  assert.ok((await call('admin/audit?q=Produk%20QA')).rows.some(entry => entry.entity === 'items'));

  await call('admin/password', { method: 'POST', body: { current_password: 'keliru', password: newPassword }, status: 422 });
  const previousCookie = cookie;
  const previousToken = token;
  await call('admin/password', { method: 'POST', body: { current_password: password, password: newPassword } });
  changedPassword = true;
  assert.notEqual(cookie, previousCookie);
  assert.notEqual(token, previousToken);
  assert.equal((await fetch(base + '/api/admin/dashboard', { headers: { Cookie: previousCookie } })).status, 401);
  await call('auth/logout', { method: 'POST' });
  assert.equal((await call('auth/session')).user, null);
  await login(newPassword, 'qa@example.invalid');
} finally {
  if (changedPassword) {
    if (!(await call('auth/session')).user) await login(newPassword);
    await call('admin/password', { method: 'POST', body: { current_password: newPassword, password } });
  }
  if (settingsChanged) await call('admin/settings', { method: 'PUT', body: original.settings });
  if (profileChanged) await call('admin/profile', { method: 'PUT', body: original.profile });
  if (sliderChanged) await call('admin/featured', { method: 'PUT', body: startSlider });
  if (review) await call('admin/testimonials/' + review.id, { method: 'DELETE' });
  if (item) await call('admin/items/' + item.id, { method: 'DELETE' });
  if (media) await call('admin/media/' + media.id, { method: 'DELETE' });
  await call('auth/logout', { method: 'POST' });
}

for (let index = 0; index < 8; index++) {
  await call('auth/session');
  const reply = await call('auth/login', { method: 'POST', body: { identifier: 'user-qa-tidak-ada', password: 'salah' }, status: index === 7 ? 429 : 401 });
  assert.equal(reply.code, index === 7 ? 'RATE_LIMIT' : 'LOGIN_FAILED');
}
console.log('API passed: content, discovery, CSRF, slider, media, audit, password, logout, rate limit.');
