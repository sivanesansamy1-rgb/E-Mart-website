/**
 * Input sanitisation:
 *  1. NoSQL injection - removes keys that start with "$" or contain "." from req.body / query / params,
 *     so {"email": {"$gt": ""}} can never become a MongoDB operator.
 *  2. XSS - strips HTML tags from string values (output is also escaped in the browser).
 *  3. Removes null bytes.
 * Password fields are left untouched because passwords may legitimately contain "<" or ">".
 */
const SKIP_KEYS = new Set(['password', 'currentPassword', 'newPassword', 'confirmPassword']);
const TAG_PATTERN = /<\/?[a-z!][^>]*>/gi;

const cleanString = (value) => value.replace(/\0/g, '').replace(TAG_PATTERN, '');

function sanitizeValue(value, key) {
  if (typeof value === 'string') return SKIP_KEYS.has(key) ? value.replace(/\0/g, '') : cleanString(value);
  if (Array.isArray(value)) return value.map((item) => sanitizeValue(item, key));
  if (value && typeof value === 'object') {
    const result = {};
    for (const [childKey, childValue] of Object.entries(value)) {
      if (childKey.startsWith('$') || childKey.includes('.')) continue; // drop dangerous keys
      result[childKey] = sanitizeValue(childValue, childKey);
    }
    return result;
  }
  return value;
}

function sanitizeRequest(req, res, next) {
  if (req.body && typeof req.body === 'object') req.body = sanitizeValue(req.body);
  if (req.query && typeof req.query === 'object') {
    const cleanQuery = sanitizeValue(req.query);
    for (const key of Object.keys(req.query)) delete req.query[key];
    Object.assign(req.query, cleanQuery);
  }
  if (req.params && typeof req.params === 'object') req.params = sanitizeValue(req.params);
  next();
}

module.exports = { sanitizeRequest, sanitizeValue };
