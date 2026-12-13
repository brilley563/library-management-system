jest.mock('../../src/config/database', () => ({ query: jest.fn() }));

const pool = require('../../src/config/database');
const repo = require('../../src/repositories/books.repository');

beforeEach(() => jest.resetAllMocks());

test('list searches author names and applies deterministic ID tie-breaking', async () => {
  pool.query
    .mockResolvedValueOnce([[{ id: 3, title: 'A' }]])
    .mockResolvedValueOnce([[{ total: 1 }]]);

  const result = await repo.list({ q: 'Martin', page: 1, limit: 20, sort: 'title' });

  expect(result).toEqual({ rows: [{ id: 3, title: 'A' }], total: 1 });
  const [dataSql, dataParams] = pool.query.mock.calls[0];
  expect(dataSql).toMatch(/a\.name LIKE \?/);
  expect(dataSql).toMatch(/ORDER BY b\.title ASC, b\.id ASC/);
  expect(dataParams).toEqual(['%Martin%', '%Martin%', '%Martin%', 20, 0]);

  const [countSql, countParams] = pool.query.mock.calls[1];
  expect(countSql).toMatch(/a\.name LIKE \?/);
  expect(countParams).toEqual(['%Martin%', '%Martin%', '%Martin%']);
});

test('list uses ID ordering without a redundant tie-breaker', async () => {
  pool.query
    .mockResolvedValueOnce([[]])
    .mockResolvedValueOnce([[{ total: 0 }]]);
  await repo.list({ page: 1, limit: 10, sort: '-id' });
  expect(pool.query.mock.calls[0][0]).toMatch(/ORDER BY b\.id DESC LIMIT/);
  expect(pool.query.mock.calls[0][0]).not.toMatch(/b\.id DESC, b\.id/);
});

test('countAllReservations counts all reservation history', async () => {
  pool.query.mockResolvedValueOnce([[{ n: 4 }]]);
  await expect(repo.countAllReservations(9)).resolves.toBe(4);
  expect(pool.query).toHaveBeenCalledWith(
    'SELECT COUNT(*) AS n FROM reservations WHERE book_id = ?', [9]);
});
