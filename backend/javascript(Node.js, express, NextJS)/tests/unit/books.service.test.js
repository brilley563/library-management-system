jest.mock('../../src/repositories/books.repository', () => ({
  list: jest.fn(), findById: jest.fn(), findByIsbn: jest.fn(), create: jest.fn(),
  replace: jest.fn(), update: jest.fn(), remove: jest.fn(),
}));

const repo = require('../../src/repositories/books.repository');
const service = require('../../src/services/books.service');

const book = { id: 1, isbn: '111', title: 'T', total_copies: 5, available_copies: 3 };

beforeEach(() => jest.resetAllMocks());

test('get throws 404 when the book does not exist', async () => {
  repo.findById.mockResolvedValue(null);
  await expect(service.get(9)).rejects.toMatchObject({ statusCode: 404 });
});

test('create rejects a duplicate ISBN with 409', async () => {
  repo.findByIsbn.mockResolvedValue({ id: 2, isbn: '111' });
  await expect(service.create({ isbn: '111', title: 'T', total_copies: 1 }))
    .rejects.toMatchObject({ statusCode: 409 });
  expect(repo.create).not.toHaveBeenCalled();
});

test('update refuses total_copies below copies on loan (422)', async () => {
  repo.findById.mockResolvedValue(book); // 2 copies on loan
  await expect(service.update(1, { total_copies: 1 }))
    .rejects.toMatchObject({ statusCode: 422 });
});

test('update recalculates available_copies', async () => {
  repo.findById.mockResolvedValue(book);
  repo.update.mockResolvedValue({ ...book, total_copies: 10, available_copies: 8 });
  await service.update(1, { total_copies: 10 });
  expect(repo.update).toHaveBeenCalledWith(1, { total_copies: 10 }, 8);
});

test('remove refuses when copies are on loan (409)', async () => {
  repo.findById.mockResolvedValue(book);
  await expect(service.remove(1)).rejects.toMatchObject({ statusCode: 409 });
  expect(repo.remove).not.toHaveBeenCalled();
});

test('list applies defaults and builds meta', async () => {
  repo.list.mockResolvedValue({ rows: [book], total: 41 });
  const { meta } = await service.list({});
  expect(meta).toEqual({ page: 1, limit: 20, total: 41, total_pages: 3 });
});