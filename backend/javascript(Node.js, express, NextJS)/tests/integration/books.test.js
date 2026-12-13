jest.mock('../../src/repositories/books.repository', () => ({
  list: jest.fn(), findById: jest.fn(), findByIsbn: jest.fn(), categoryExists: jest.fn(),
  countMissingAuthors: jest.fn(), countActiveLoans: jest.fn(), countAllLoans: jest.fn(),
  countAllReservations: jest.fn(), create: jest.fn(), replace: jest.fn(), update: jest.fn(),
  remove: jest.fn(),
}));
jest.mock('../../src/middlewares/auth.middleware', () => ({
  authenticate: (req, res, next) => { req.user = { role: 'librarian' }; next(); },
}));
jest.mock('../../src/middlewares/role.middleware', () => ({
  authorize: () => (req, res, next) => next(),
}));

const request = require('supertest');
const express = require('express');
const repo = require('../../src/repositories/books.repository');
const router = require('../../src/routes/books.routes');

const app = express();
app.use(express.json());
app.use('/v1/books', router);
app.use(require('../../src/middlewares/error.middleware'));

beforeEach(() => jest.resetAllMocks());

test('GET /v1/books returns the shared paginated response envelope', async () => {
  repo.list.mockResolvedValue({ rows: [{ id: 1, title: 'T' }], total: 1 });
  const res = await request(app).get('/v1/books');
  expect(res.status).toBe(200);
  expect(res.body).toMatchObject({
    success: true,
    message: 'Books retrieved successfully',
    data: [{ id: 1 }],
    meta: { page: 1, limit: 20, total: 1, total_pages: 1 },
  });
  expect(repo.list).toHaveBeenCalledWith(expect.objectContaining({ page: 1, limit: 20 }));
});

test('GET /v1/books passes q through for title, ISBN and author search', async () => {
  repo.list.mockResolvedValue({ rows: [], total: 0 });
  const res = await request(app).get('/v1/books?q=Martin');
  expect(res.status).toBe(200);
  expect(repo.list).toHaveBeenCalledWith(expect.objectContaining({ q: 'Martin' }));
});

test('GET /v1/books/:id returns a book in the shared response envelope', async () => {
  repo.findById.mockResolvedValue({ id: 12, title: 'Readable' });
  const res = await request(app).get('/v1/books/12');
  expect(res.status).toBe(200);
  expect(res.body).toMatchObject({
    success: true,
    message: 'Book retrieved successfully',
    data: { id: 12, title: 'Readable' },
  });
});

test('GET /v1/books paginates using the returned total', async () => {
  repo.list.mockResolvedValue({ rows: [{ id: 21 }], total: '41' });
  const res = await request(app).get('/v1/books?page=2&limit=10');
  expect(res.status).toBe(200);
  expect(res.body.meta).toEqual({ page: 2, limit: 10, total: 41, total_pages: 5 });
});

test('GET /v1/books with an invalid page returns 422', async () => {
  const res = await request(app).get('/v1/books?page=0');
  expect(res.status).toBe(422);
  expect(res.body).toMatchObject({ success: false, message: 'Validation failed' });
});

test('GET /v1/books with an unsupported sort returns 422', async () => {
  const res = await request(app).get('/v1/books?sort=DROP_TABLE');
  expect(res.status).toBe(422);
});

test('POST /v1/books returns 201 with the shared response envelope', async () => {
  repo.findByIsbn.mockResolvedValue(null);
  repo.create.mockResolvedValue({ id: 5, title: 'New' });
  const res = await request(app).post('/v1/books').send({ title: 'New', total_copies: 2 });
  expect(res.status).toBe(201);
  expect(res.body).toMatchObject({ success: true, message: 'Book created successfully', data: { id: 5 } });
});

test('PUT /v1/books/:id replaces a book', async () => {
  repo.findById.mockResolvedValue({ id: 5, total_copies: 2 });
  repo.findByIsbn.mockResolvedValue(null);
  repo.countActiveLoans.mockResolvedValue(0);
  repo.replace.mockResolvedValue({ id: 5, title: 'Replaced' });
  const res = await request(app).put('/v1/books/5').send({ title: 'Replaced' });
  expect(res.status).toBe(200);
  expect(res.body.data.title).toBe('Replaced');
});

test('PATCH /v1/books/:id updates a book', async () => {
  repo.findById.mockResolvedValue({ id: 5, total_copies: 2 });
  repo.update.mockResolvedValue({ id: 5, title: 'Updated' });
  const res = await request(app).patch('/v1/books/5').send({ title: 'Updated' });
  expect(res.status).toBe(200);
  expect(res.body.data.title).toBe('Updated');
});

test('POST /v1/books without a title returns 422', async () => {
  const res = await request(app).post('/v1/books').send({ total_copies: 2 });
  expect(res.status).toBe(422);
  expect(res.body.success).toBe(false);
});

test('POST /v1/books with duplicate author IDs returns a clear 422', async () => {
  const res = await request(app).post('/v1/books').send({ title: 'X', author_ids: [7, 7] });
  expect(res.status).toBe(422);
  expect(res.body.errors).toEqual(expect.arrayContaining([
    expect.objectContaining({ field: 'author_ids', message: expect.stringContaining('duplicate') }),
  ]));
});

test.each([-1, 65536])('POST /v1/books rejects publication year %s', async (year) => {
  const res = await request(app).post('/v1/books').send({ title: 'X', published_year: year });
  expect(res.status).toBe(422);
});

test('POST /v1/books with a duplicate ISBN returns 409', async () => {
  repo.findByIsbn.mockResolvedValue({ id: 2 });
  const res = await request(app).post('/v1/books').send({ title: 'X', isbn: '111' });
  expect(res.status).toBe(409);
});

test('GET /v1/books/:id returns 404 for an unknown book', async () => {
  repo.findById.mockResolvedValue(null);
  expect((await request(app).get('/v1/books/99')).status).toBe(404);
});

test('DELETE /v1/books/:id returns 204 when there is no history', async () => {
  repo.findById.mockResolvedValue({ id: 1, total_copies: 2, available_copies: 2 });
  repo.countAllLoans.mockResolvedValue(0);
  repo.countAllReservations.mockResolvedValue(0);
  const res = await request(app).delete('/v1/books/1');
  expect(res.status).toBe(204);
});

test('DELETE /v1/books/:id returns 409 when reservation history exists', async () => {
  repo.findById.mockResolvedValue({ id: 1 });
  repo.countAllLoans.mockResolvedValue(0);
  repo.countAllReservations.mockResolvedValue(1);
  const res = await request(app).delete('/v1/books/1');
  expect(res.status).toBe(409);
  expect(res.body.message).toMatch(/reservation history/i);
});
