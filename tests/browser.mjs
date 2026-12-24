import { chromium, expect } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const base = process.env.PORTFOLIO_TEST_URL;
const passwordFile = process.env.PORTFOLIO_TEST_PASSWORD_FILE;
if (!base || !passwordFile) throw new Error('Set PORTFOLIO_TEST_URL and PORTFOLIO_TEST_PASSWORD_FILE.');
const password = (await readFile(passwordFile, 'utf8')).trim();
const screenshots = process.env.PORTFOLIO_SCREENSHOT_DIR || 'test-results';
await mkdir(screenshots, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PORTFOLIO_CHROME_CHANNEL || 'chromium', args: ['--no-sandbox'] });
const context = await browser.newContext({ reducedMotion: 'reduce', ignoreHTTPSErrors: base.startsWith('https://') });
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));

async function screenshot(name) {
  await page.locator('img:visible').evaluateAll(images => Promise.all(images.filter(image => image.loading !== 'lazy' || image.complete).map(image => image.decode().catch(() => {}))));
  await page.screenshot({ path: resolve(screenshots, name + '.png'), animations: 'disabled', fullPage: false });
}

function dock(name) { return page.getByRole('navigation', { name: 'Navigasi portofolio' }).getByRole('button', { name, exact: true }); }
function adminNav(name) { return page.getByRole('navigation', { name: 'Navigasi admin' }).getByRole('button', { name, exact: true }); }

try {
  for (const [width, height] of [[1920, 1080], [1440, 900], [1280, 720], [768, 1024], [390, 844], [360, 800]]) {
    await page.setViewportSize({ width, height });
    await page.goto(base);
    await expect(page.getByRole('heading', { name: 'Paket Template Desain Grafis' })).toBeVisible();
    const pageSize = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight,
    }));
    expect(pageSize.width).toBeLessThanOrEqual(width);
    if (width >= 1280) expect(pageSize.height).toBeLessThanOrEqual(height + 1);
    for (const locator of [page.getByRole('navigation', { name: 'Navigasi portofolio' }), page.locator('.slide-current')]) {
      await expect(locator).toBeInViewport();
    }
    const hero = await page.locator('.hero').evaluate(node => node.children.length);
    expect(hero).toBe(2);
    if (width >= 1280) {
      const left = await page.locator('.slider-block').boundingBox();
      const right = await page.locator('.hero-portrait').boundingBox();
      expect(left.x + left.width).toBeLessThan(right.x + 4);
    }
    await screenshot('beranda-' + width);
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(base);
  await page.getByRole('button', { name: 'Produk berikutnya' }).click();
  await expect(page.getByRole('heading', { name: 'Jasa Pembuatan Website' })).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('heading', { name: 'Paket Template Desain Grafis' })).toBeVisible();
  await page.getByRole('button', { name: 'Produk Fisik', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Topi Custom Bordir' })).toBeVisible();
  await expect(page.locator('.slider-dots button')).toHaveCount(2);
  const photo = page.locator('.slide-current .slide-picture');
  const bounds = await photo.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 - 95, bounds.y + bounds.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect(page.getByRole('heading', { name: 'Kaos Premium Custom' })).toBeVisible();

  await dock('Tentang Saya').click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Tentang Saya' })).toBeFocused();
  await expect(page.getByText('Freelance Creative Designer')).toBeVisible();
  const aboutPortrait = page.locator('.about-photo img');
  await expect(aboutPortrait).toHaveCSS('object-fit', 'contain');
  await screenshot('tentang-1440');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(aboutPortrait).toHaveCSS('object-fit', 'contain');
  await page.setViewportSize({ width: 1440, height: 900 });
  await dock('Katalog Karya').click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Katalog Karya', exact: true })).toBeVisible();
  await expect(page.locator('.item-card')).toHaveCount(6);
  await screenshot('katalog-1440');
  await page.getByRole('searchbox').fill('bordir');
  await expect(page.locator('.item-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Detail Topi Custom Bordir' }).click();
  await expect(page.getByRole('heading', { name: 'Detail Karya' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Katalog Karya' })).toBeVisible();
  await expect(page.getByRole('searchbox')).toHaveValue('bordir');
  await expect(page.getByRole('button', { name: 'Detail Topi Custom Bordir' })).toBeFocused();
  await dock('Layanan Jasa').click();
  await expect(page.locator('.service-grid article')).toHaveCount(2);
  await screenshot('layanan-1440');
  await dock('Testimoni').click();
  await expect(page.getByText('Belum ada testimoni yang dipublikasikan.')).toBeVisible();
  await screenshot('testimoni-1440');
  await dock('Kontak').click();
  await expect(page.getByRole('button', { name: 'Buka WhatsApp' })).toBeDisabled();
  await screenshot('kontak-1440');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(dock('Tentang Saya')).toBeFocused();

  await page.goto(base + '/admin/');
  await expect(page).toHaveURL(/\/admin\/login\//);
  const identifier = page.getByLabel('Email atau nama pengguna');
  await identifier.fill('qaadmin');
  const passwordInput = page.getByLabel('Kata sandi', { exact: true });
  await passwordInput.fill(password);
  await page.getByRole('button', { name: 'Tampilkan kata sandi' }).click();
  await expect(passwordInput).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Sembunyikan kata sandi' }).click();
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard Admin' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Statistik Konten' })).toBeVisible();
  await screenshot('admin-1440');

  await page.getByRole('button', { name: 'Tambah Produk', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Tambah produk' });
  await editor.getByLabel('Nama Produk').fill('Produk QA Browser');
  await editor.getByLabel('Kategori').selectOption('physical');
  await editor.getByLabel('Harga (IDR)').fill('22000');
  await editor.getByLabel('Deskripsi', { exact: true }).fill('Produk untuk verifikasi browser.');
  await editor.getByRole('button', { name: 'Pilih gambar' }).click();
  await page.getByRole('dialog', { name: 'Pilih gambar dari galeri' }).getByRole('button', { name: 'Unggah', exact: true }).click();
  const upload = page.getByRole('dialog', { name: 'Unggah gambar' });
  await upload.getByLabel(/Pilih file/).setInputFiles(resolve('public/images/topi.webp'));
  await upload.getByLabel('Teks alternatif').fill('Media QA Browser');
  await upload.getByRole('button', { name: 'Simpan Media' }).click();
  await expect(editor.getByText('Media QA Browser')).toBeVisible();
  await editor.getByRole('button', { name: 'Simpan Perubahan' }).click();
  await expect(page.getByText('Konten ditambahkan.')).toBeVisible();
  await expect(page.getByRole('row', { name: /Produk QA Browser/ }).getByText('Draf')).toBeVisible();
  await page.getByRole('button', { name: 'Edit Produk QA Browser' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit produk' });
  await edit.getByLabel('Status').selectOption('published');
  await edit.getByRole('button', { name: 'Simpan Perubahan' }).click();
  await expect(page.getByRole('row', { name: /Produk QA Browser/ }).getByText('Terbit')).toBeVisible();
  await screenshot('admin-produk-1440');

  await adminNav('Slider Unggulan').click();
  const available = page.getByLabel('Produk untuk ditambahkan');
  await available.selectOption({ label: 'Produk QA Browser' });
  await page.getByRole('button', { name: 'Tambah ke Slider' }).click();
  await page.getByRole('button', { name: 'Naikkan Produk QA Browser' }).click();
  await page.getByRole('button', { name: 'Simpan Perubahan' }).click();
  await expect(page.getByText('Slider disimpan.')).toBeVisible();

  const guest = await context.newPage();
  await guest.goto(base);
  await guest.getByRole('button', { name: 'Katalog Karya', exact: true }).click();
  await expect(guest.getByRole('heading', { name: 'Produk QA Browser' })).toBeVisible();
  await guest.close();

  await adminNav('Produk & Karya').click();
  await page.getByRole('button', { name: 'Hapus Produk QA Browser' }).click();
  await page.getByRole('dialog', { name: 'Konfirmasi hapus' }).getByRole('button', { name: 'Hapus', exact: true }).click();
  await expect(page.getByRole('row', { name: /Produk QA Browser/ })).toHaveCount(0);
  await adminNav('Galeri / Media').click();
  const galleryCard = page.locator('.media-tile').filter({ hasText: 'Media QA Browser' });
  await galleryCard.getByRole('button', { name: 'Hapus topi.webp' }).click();
  await page.getByRole('dialog', { name: 'Konfirmasi hapus' }).getByRole('button', { name: 'Hapus', exact: true }).click();
  await expect(galleryCard).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Buka menu' }).click();
  await adminNav('Dashboard').click();
  await expect(page.getByRole('heading', { name: 'Dashboard Admin' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Statistik Konten' })).toBeVisible();
  await screenshot('admin-390');
  await page.locator('summary[aria-label="Menu akun"]').click();
  await page.getByRole('button', { name: 'Keluar', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/login\//);
  const publicContext = await browser.newContext({ ignoreHTTPSErrors: base.startsWith('https://'), hasTouch: true, reducedMotion: 'no-preference', viewport: { width: 390, height: 844 } });
  const publicPage = await publicContext.newPage();
  publicPage.on('pageerror', error => errors.push(error.message));
  await publicContext.route('**/api/public/portfolio', async route => {
    const response = await route.fetch();
    const result = await response.json();
    result.data.settings.whatsapp = '10101010101';
    result.data.settings.slider_interval = 2500;
    await route.fulfill({ response, json: result });
  });
  await publicContext.route('https://wa.me/**', route => route.fulfill({ status: 200, body: 'WhatsApp test intercept' }));
  await publicPage.goto(base);
  await expect(publicPage.getByRole('heading', { name: 'Paket Template Desain Grafis' })).toBeVisible();
  await expect(publicPage.getByRole('heading', { name: 'Jasa Pembuatan Website' })).toBeVisible({ timeout: 5200 });
  const cdp = await publicContext.newCDPSession(publicPage);
  const swipeTarget = await publicPage.locator('.slide-current .slide-picture').boundingBox();
  const point = { x: Math.round(swipeTarget.x + swipeTarget.width * .72), y: Math.round(swipeTarget.y + swipeTarget.height * .45) };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  for (const step of [22, 50, 79, 108]) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: point.x - step, y: point.y }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(publicPage.getByRole('heading', { name: 'Topi Custom Bordir' })).toBeVisible();
  await publicPage.getByRole('button', { name: 'Kontak', exact: true }).click();
  const form = publicPage.getByRole('dialog').locator('form');
  await form.getByLabel('Nama Lengkap').fill('Dina Uji');
  await form.getByLabel('Email').fill('dina@example.invalid');
  await form.getByLabel('Pilih Kebutuhan').selectOption({ label: 'Jasa Pembuatan Website' });
  await form.getByLabel('Pesan', { exact: true }).fill('Mohon info desain website & katalog.');
  const popupRequest = publicContext.waitForEvent('request', { predicate: request => request.url().startsWith('https://wa.me/') });
  await form.getByRole('button', { name: 'Buka WhatsApp' }).click();
  const whatsapp = new URL((await popupRequest).url());
  expect(whatsapp.pathname).toEqual('/10101010101');
  expect(whatsapp.searchParams.get('text')).toContain('Mohon info desain website & katalog.');
  await expect(form.getByText('Lanjutkan pengiriman pesan di WhatsApp.')).toBeVisible();
  await publicContext.close();

  expect(errors).toEqual([]);
  console.log('Browser passed: 6 viewports, keyboard, drag, touch, autoplay, contact link, panels, login, upload, publication, slider and logout.');
} finally {
  await browser.close();
}
