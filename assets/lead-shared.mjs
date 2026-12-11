export const contactMethods = Object.freeze({ phone: 'Телефон', email: 'Электронная почта' });
export const utmKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id'];
export const leadLimits = Object.freeze({ name: 90, company: 120, city: 80, contact: 254, message: 2500, utm: 150 });

export function contactErrors(phone, email) {
  const errors = {};
  if (!phone && !email) errors.phone = 'Укажите телефон или электронную почту.';
  if (phone && !validContact('phone', phone)) errors.phone = 'Введите телефон с кодом.';
  if (email && !validContact('email', email)) errors.email = 'Введите корректный адрес электронной почты.';
  return errors;
}

export function validContact(method, value) {
  if (typeof value !== 'string' || value.length > leadLimits.contact || /[\r\n\t]/.test(value)) return false;
  const clean = value.trim();
  if (method === 'email') {
    const parts = clean.split('@');
    if (parts.length !== 2) return false;
    const [local, domain] = parts;
    const atom = /^[\p{L}\p{M}\p{N}!#$%&'*+/=?^_{|}~`-]+$/u;
    if (new TextEncoder().encode(local).length > 64 || !local.split('.').every(part => atom.test(part))) return false;
    const labels = domain.split('.');
    return labels.length >= 2 && /^(\p{L}[\p{L}\p{M}]+|xn--[a-z0-9-]+)$/iu.test(labels.at(-1))
      && labels.every(label => label.length <= 63 && /^[\p{L}\p{N}](?:[\p{L}\p{M}\p{N}-]*[\p{L}\p{N}])?$/u.test(label));
  }
  if (method !== 'phone' || !/^\+?[\d ().-]+$/.test(clean)) return false;
  const parentheses = clean.match(/[()]/g)?.length || 0;
  if (parentheses && (parentheses !== 2 || !/\(\d{2,5}\)/.test(clean))) return false;
  const digits = clean.replace(/\D/g, '');
  if (clean.startsWith('+')) {
    if (digits.startsWith('7')) return /^7[346789]\d{9}$/.test(digits);
    if (digits.startsWith('1')) return /^1[2-9]\d{9}$/.test(digits);
    return /^[2-9]\d{7,14}$/.test(digits);
  }
  return /^(?:[78])?[3489]\d{9}$/.test(digits);
}
