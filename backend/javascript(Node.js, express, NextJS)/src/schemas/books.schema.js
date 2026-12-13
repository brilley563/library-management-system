const Joi = require('joi');

const fields = {
  isbn: Joi.string().trim().max(20),
  title: Joi.string().trim().max(255),
  description: Joi.string().allow(''),
  publisher: Joi.string().trim().max(150),
  // MariaDB SMALLINT UNSIGNED accepts values from 0 through 65535.
  published_year: Joi.number().integer().min(0).max(65535),
  category_id: Joi.number().integer().positive().allow(null),
  author_ids: Joi.array().items(Joi.number().integer().positive()).unique()
    .messages({ 'array.unique': '"author_ids" must not contain duplicate author IDs' }),
  total_copies: Joi.number().integer().min(1),
};

const bookInput = Joi.object({
  ...fields,
  title: fields.title.required(),
  total_copies: fields.total_copies.default(1),
});

const bookPatch = Joi.object({
  ...fields,
}).min(1);

const listQuery = Joi.object({
  q: Joi.string().trim().allow(''),
  category_id: Joi.number().integer().positive(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  sort: Joi.string().pattern(/^-?(id|title|published_year|publisher|isbn)$/)
    .messages({ 'string.pattern.base': '"sort" must be one of id, title, published_year, publisher, isbn, optionally prefixed with -' }),
});

const bookIdParam = Joi.object({ bookId: Joi.number().integer().positive().required() });

module.exports = { bookInput, bookPatch, listQuery, bookIdParam };
