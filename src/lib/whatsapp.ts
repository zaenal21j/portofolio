export function whatsappUrl(number: string, message: string): string | null {
  const normalized = number.trim();
  if (!/^[1-9][0-9]{7,14}$/.test(normalized)) return null;
  return 'https://wa.me/' + normalized + '?text=' + encodeURIComponent(message);
}

export const rupiah = (amount: number, language: 'id' | 'en' = 'id') => language === 'en'
  ? 'IDR ' + new Intl.NumberFormat('en-US').format(amount)
  : 'Rp ' + new Intl.NumberFormat('id-ID').format(amount);

export function orderMessage(title: string, service: boolean, language: 'id' | 'en' = 'id') {
  if (language === 'en') return service
    ? 'Hello, I would like to discuss ' + title + '.'
    : 'Hello, I would like to order ' + title + '. Is it available?';
  return service
    ? 'Halo, saya ingin berkonsultasi tentang ' + title + '.'
    : 'Halo, saya tertarik memesan ' + title + '. Apakah produk ini tersedia?';
}
