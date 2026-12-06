/**
 * Every successful response has the same shape:
 *   { success: true, message?, data, pagination? }
 */
const sendSuccess = (res, data = null, { status = 200, message, pagination } = {}) => {
  const body = { success: true };
  if (message) body.message = message;
  body.data = data;
  if (pagination) body.pagination = pagination;
  return res.status(status).json(body);
};

const buildPagination = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
  hasNext: page * limit < total,
  hasPrev: page > 1,
});

/** Read ?page= and ?limit= safely. */
const parsePagination = (query, { defaultLimit = 12, maxLimit = 60 } = {}) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
};

module.exports = { sendSuccess, buildPagination, parsePagination };
