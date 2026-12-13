const ApiError = require('../utils/ApiError');
const repo = require('../repositories/books.repository');

const isDuplicateKeyError = (error) =>
  error && (error.code === 'ER_DUP_ENTRY' || error.errno === 1062);

const isForeignKeyReferenceError = (error) =>
  error && (error.code === 'ER_ROW_IS_REFERENCED_2' || error.errno === 1451);

async function writeBook(operation) {
  try {
    return await operation();
  } catch (error) {
    // ISBN uniqueness is enforced by the database as well as the preflight check.
    // MariaDB may win a concurrent insert/update race and report ER_DUP_ENTRY.
    if (isDuplicateKeyError(error)) {
      throw new ApiError(409, 'A book with this ISBN already exists');
    }
    throw error;
  }
}

async function list(query = {}) {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const category_id = query.category_id !== undefined ? Number(query.category_id) : undefined;
  const { rows, total } = await repo.list({ ...query, page, limit, category_id });
  const numericTotal = Number(total);
  return {
    rows,
    meta: { page, limit, total: numericTotal, total_pages: Math.ceil(numericTotal / limit) },
  };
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

async function assertReferences({ category_id, author_ids }) {
  if (category_id != null && !(await repo.categoryExists(category_id))) {
    throw new ApiError(422, `Category ${category_id} does not exist`);
  }
  if (author_ids && (await repo.countMissingAuthors(author_ids)) > 0) {
    throw new ApiError(422, 'One or more author_ids do not exist');
  }
}

async function assertTotalFitsLoans(id, newTotal) {
  const onLoan = Number(await repo.countActiveLoans(id));
  if (newTotal < onLoan) {
    throw new ApiError(422, `total_copies cannot be below the ${onLoan} copies currently on loan`);
  }
}

async function create(input) {
  await assertIsbnFree(input.isbn);
  await assertReferences(input);
  return writeBook(() => repo.create({ ...input, total_copies: input.total_copies ?? 1 }));
}

async function replace(id, input) {
  await get(id);
  await assertIsbnFree(input.isbn, id);
  await assertReferences(input);
  const total = input.total_copies ?? 1;
  await assertTotalFitsLoans(id, total);
  return writeBook(() => repo.replace(id, { ...input, total_copies: total }));
}

async function update(id, patch) {
  await get(id);
  if (patch.isbn) await assertIsbnFree(patch.isbn, id);
  await assertReferences(patch);
  if (patch.total_copies !== undefined) await assertTotalFitsLoans(id, patch.total_copies);
  return writeBook(() => repo.update(id, patch));
}

async function remove(id) {
  await get(id);
  const [loanCount, reservationCount] = await Promise.all([
    repo.countAllLoans(id),
    repo.countAllReservations(id),
  ]);
  if (Number(loanCount) > 0 || Number(reservationCount) > 0) {
    throw new ApiError(409, 'Book has loan or reservation history and cannot be removed');
  }

  try {
    await repo.remove(id);
  } catch (error) {
    // Keep history intact even if a loan/reservation is added after the checks above.
    if (isForeignKeyReferenceError(error)) {
      throw new ApiError(409, 'Book has loan or reservation history and cannot be removed');
    }
    throw error;
  }
}

module.exports = { list, get, create, replace, update, remove };
