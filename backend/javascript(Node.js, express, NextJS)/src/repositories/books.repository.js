// All SQL and table/column assumptions for books live here only.
// ASSUMED: table books(id, isbn, title, description, publisher, published_year,
// category_id, total_copies, available_copies). Confirm against the real schema.
const pool = require('../config/database');

const SORTABLE = ['id', 'title', 'published_year', 'publisher', 'isbn'];

async function list({ q, category_id, page, limit, sort }) {
  const where = [];
  const params = [];
  if (q) {
    where.push('(title LIKE ? OR isbn LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }
  if (category_id !== undefined) {
    where.push('category_id = ?');
    params.push(category_id);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';

  let column = 'id';
  let direction = 'ASC';
  if (sort) {
    const name = sort.replace(/^-/, '');
    if (SORTABLE.includes(name)) {
      column = name;
      direction = sort.startsWith('-') ? 'DESC' : 'ASC';
    }
  }

  const [rows] = await pool.query(
    `SELECT * FROM books ${clause} ORDER BY ${column} ${direction} LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit]
  );
  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM books ${clause}`, params
  );
  return { rows, total };
}

async function findById(id) {
  const [rows] = await pool.query('SELECT * FROM books WHERE id = ?', [id]);
  return rows[0] || null;
}

async function findByIsbn(isbn) {
  const [rows] = await pool.query('SELECT * FROM books WHERE isbn = ?', [isbn]);
  return rows[0] || null;
}

async function create(input) {
  const [result] = await pool.query(
    `INSERT INTO books (isbn, title, description, publisher, published_year,
       category_id, total_copies, available_copies)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [input.isbn ?? null, input.title, input.description ?? null, input.publisher ?? null,
     input.published_year ?? null, input.category_id ?? null,
     input.total_copies, input.total_copies]
  );
  return findById(result.insertId);
}

async function replace(id, input, availableCopies) {
  await pool.query(
    `UPDATE books SET isbn=?, title=?, description=?, publisher=?, published_year=?,
       category_id=?, total_copies=?, available_copies=? WHERE id=?`,
    [input.isbn ?? null, input.title, input.description ?? null, input.publisher ?? null,
     input.published_year ?? null, input.category_id ?? null,
     input.total_copies, availableCopies, id]
  );
  return findById(id);
}

async function update(id, patch, availableCopies) {
  const sets = [];
  const params = [];
  for (const [key, value] of Object.entries(patch)) {
    sets.push(`${key} = ?`); // safe only because Joi's bookPatch whitelists the keys
    params.push(value);
  }
  if (availableCopies !== undefined) {
    sets.push('available_copies = ?');
    params.push(availableCopies);
  }
  await pool.query(`UPDATE books SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
  return findById(id);
}

async function remove(id) {
  await pool.query('DELETE FROM books WHERE id = ?', [id]);
}

module.exports = { list, findById, findByIsbn, create, replace, update, remove };
