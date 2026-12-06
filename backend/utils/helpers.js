const crypto = require('crypto');

/** Escape user text before putting it inside a RegExp (prevents regex injection). */
const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const slugify = (text) =>
  String(text)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Human-friendly unique order number, e.g. HT-250131-8F3K2Q */
const generateOrderNumber = (date = new Date()) => {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const random = crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
  return `HT-${yy}${mm}${dd}-${random}`;
};

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

/** Constant-time string comparison. */
const safeEqual = (a, b) => {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

/** Convert rows to CSV; neutralises spreadsheet formula injection (=, +, -, @). */
const toCsv = (headers, rows) => {
  const cell = (value) => {
    let text = value === null || value === undefined ? '' : String(value);
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  return [headers.map(cell).join(','), ...rows.map((row) => row.map(cell).join(','))].join('\r\n');
};

module.exports = { escapeRegex, slugify, generateOrderNumber, sha256, safeEqual, toCsv };
