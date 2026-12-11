const express = require('express');
const controller = require('../controllers/books.controller');
const schemas = require('../schemas/books.schema');
const { authenticate } = require('../middlewares/auth.middleware');
const { authorize } = require('../middlewares/role.middleware');
const { validate } = require('../middlewares/validate.middleware');

const router = express.Router();

// ASSUMED access rules: any signed-in user can read, staff can write.
// Replace with whatever the OpenAPI spec says.
const staff = [authenticate, authorize('admin', 'librarian')];

router.get('/', authenticate, validate(schemas.listQuery, 'query'), controller.listBooks);
router.post('/', ...staff, validate(schemas.bookInput, 'body'), controller.createBook);
router.get('/:bookId', authenticate, validate(schemas.bookIdParam, 'params'), controller.getBook);
router.put('/:bookId', ...staff, validate(schemas.bookIdParam, 'params'),
  validate(schemas.bookInput, 'body'), controller.replaceBook);
router.patch('/:bookId', ...staff, validate(schemas.bookIdParam, 'params'),
  validate(schemas.bookPatch, 'body'), controller.updateBook);
router.delete('/:bookId', ...staff, validate(schemas.bookIdParam, 'params'), controller.deleteBook);

module.exports = router;
