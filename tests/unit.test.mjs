import { test } from 'node:test';
import assert from 'node:assert/strict';
import { whatsappUrl, orderMessage, rupiah } from '../src/lib/whatsapp.ts';
import { contactMessage, validContact } from '../src/lib/validation.ts';

test('WhatsApp accepts an international number and preserves message text', () => {
  const message = 'Halo, saya tertarik memesan Kaos & Topi.\nTerima kasih!';
  const url = new URL(whatsappUrl('6281234567890', message));
  assert.equal(url.origin, 'https://wa.me');
  assert.equal(url.pathname, '/6281234567890');
  assert.equal(url.searchParams.get('text'), message);
  for (const number of ['+6281234567890', '081234567890', '6281-2345-6789', '', '6281234567890123']) {
    assert.equal(whatsappUrl(number, message), null);
  }
  assert.match(orderMessage('Desain', true), /berkonsultasi tentang Desain/);
  assert.equal(rupiah(149000), 'Rp 149.000');
});

test('contact validates names, emails, needs and message length', () => {
  assert.equal(validContact(' Nama ', 'email@example.invalid', 'Website', 'Butuh sebuah website.'), true);
  assert.equal(validContact(' N ', 'email@example.invalid', 'Website', 'Butuh sebuah website.'), false);
  assert.equal(validContact(' Nama ', 'email@', 'Website', 'Butuh sebuah website.'), false);
  assert.equal(validContact(' Nama ', 'email@example.invalid', '', 'Butuh sebuah website.'), false);
  assert.equal(validContact(' Nama ', 'email@example.invalid', 'Website', ' Tiga '), false);
  assert.equal(contactMessage({ name: ' Dina ', email: 'dina@example.invalid', need: ' Katalog ', message: ' Info produk. ' }),
    'Halo, saya Dina.\nEmail: dina@example.invalid\nKebutuhan: Katalog\n\nInfo produk.');
});
