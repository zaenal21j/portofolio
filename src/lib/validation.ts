export function contactMessage(input: { name: string; email: string; need: string; message: string }, language: 'id' | 'en' = 'id') {
  const { name, email, need, message } = input;
  if (language === 'en') return 'Hello, my name is ' + name.trim() + '.\nEmail: ' + email.trim() +
    '\nTopic: ' + need.trim() + '\n\n' + message.trim();
  return 'Halo, saya ' + name.trim() + '.\nEmail: ' + email.trim() +
    '\nKebutuhan: ' + need.trim() + '\n\n' + message.trim();
}

export function validContact(name: string, email: string, need: string, message: string) {
  return name.trim().length >= 2 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) &&
    need.trim().length > 0 && message.trim().length >= 10;
}
