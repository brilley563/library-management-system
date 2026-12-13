const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const service = require('../services/books.service');

module.exports = {
  listBooks: asyncHandler(async (req, res) => {
    const { rows, meta } = await service.list(res.locals.query);
    res.status(200).json(ApiResponse.paginated(rows, meta, 'Books retrieved successfully'));
  }),
  createBook: asyncHandler(async (req, res) =>
    res.status(201).json(ApiResponse.success(
      await service.create(req.body), 'Book created successfully'))),
  getBook: asyncHandler(async (req, res) =>
    res.status(200).json(ApiResponse.success(
      await service.get(Number(res.locals.params.bookId)), 'Book retrieved successfully'))),
  replaceBook: asyncHandler(async (req, res) =>
    res.status(200).json(ApiResponse.success(
      await service.replace(Number(res.locals.params.bookId), req.body), 'Book updated successfully'))),
  updateBook: asyncHandler(async (req, res) =>
    res.status(200).json(ApiResponse.success(
      await service.update(Number(res.locals.params.bookId), req.body), 'Book updated successfully'))),
  deleteBook: asyncHandler(async (req, res) => {
    await service.remove(Number(res.locals.params.bookId));
    res.status(204).send();
  }),
};
