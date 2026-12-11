const ApiError = require('../utils/ApiError');
const repo = require('../repositories/books.repository');

async function list(query) {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const category_id = query.category_id !== undefined ? Number(query.category_id) : undefined;
  const { rows, total } = await repo.list({ ...query, page, limit, category_id });
  return { rows, meta: { page, limit, total, total_pages: Math.ceil(total / limit) } };
}

async function get(id) {
  const book = await repo.findById(id);
  if (!book) throw new ApiError(404, `Book ${id} was not found`);
  return book;
}

async function assertIsbnFree(isbn, exceptId) {
  if (!isbn) return;
  const existing = await repo.findByIsbn(isbn);
  if (existing && existing.id !== exceptId) {
    throw new ApiError(409, `A book with ISBN ${isbn} already exists`);
  }
}

// Returns the new available_copies, or throws if copies on loan would not fit.
function recalcAvailable(book, newTotal) {
  const onLoan = book.total_copies - book.available_copies;
  if (newTotal < onLoan) {
    throw new ApiError(422, `total_copies cannot be below the ${onLoan} copies currently on loan`);
  }
  return newTotal - onLoan;
}

async function create(input) {
  await assertIsbnFree(input.isbn);
  return repo.create({ ...input, total_copies: input.total_copies ?? 1 });
}

async function replace(id, input) {
  const book = await get(id);
  await assertIsbnFree(input.isbn, id);
  return repo.replace(id, input, recalcAvailable(book, input.total_copies));
}

async function update(id, patch) {
  const book = await get(id);
  const available = patch.total_copies !== undefined
    ? recalcAvailable(book, patch.total_copies)
    : undefined;
  return repo.update(id, patch, available);
}

async function remove(id) {
  const book = await get(id);
  if (book.available_copies < book.total_copies) {
    throw new ApiError(409, 'Book has copies on loan and cannot be removed');
  }
  await repo.remove(id);
}

module.exports = { list, get, create, replace, update, remove };