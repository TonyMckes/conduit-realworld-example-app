// NOTE: backend/controllers/comments.js is a CommonJS module, and its own
// `require("../models")` / `require("../helper/helpers")` calls resolve
// through Node's native CJS require cache, not Vitest's virtual module
// graph. `vi.mock("../models", ...)` only intercepts requires that Vitest
// itself resolves, so it never reaches these nested requires, and worse,
// an `import` of "../models" in this file would land in a *different*
// module instance than the one `comments.js` actually uses, making
// `vi.spyOn` a no-op from `allComments`'s point of view (confirmed by
// spying hanging while the real, unpatched model tried to hit a database).
// Using plain `require()` here, exactly like `comments.js` does, keeps
// both sides pointing at the same cached module instance, so `vi.spyOn`
// on the real (but never-connected-to) Article model actually takes
// effect. The dialect/host config that lets the model load without
// throwing comes from vitest.config.js's `test.env`.
const { Article } = require("../models");
const { allComments } = require("./comments");
const { NotFoundError } = require("../helper/customErrors");

function makeComment(overrides = {}) {
  // `appendFollowers` (backend/helper/helpers.js) runs for real against
  // whatever `getComments` resolves with, so each fake comment needs the
  // association methods it calls.
  return {
    dataValues: {},
    hasFollower: vi.fn().mockResolvedValue(false),
    countFollowers: vi.fn().mockResolvedValue(0),
    ...overrides,
  };
}

function createArticleMock({ comments = [], count = comments.length } = {}) {
  return {
    getComments: vi.fn().mockResolvedValue(comments),
    countComments: vi.fn().mockResolvedValue(count),
  };
}

describe("allComments", () => {
  let res, next, findOneSpy;

  beforeEach(() => {
    res = { json: vi.fn() };
    next = vi.fn();
    findOneSpy = vi.spyOn(Article, "findOne");
  });

  afterEach(() => {
    findOneSpy.mockRestore();
  });

  test("defaults to limit 15 and offset 0 when the query has no paging params", async () => {
    const article = createArticleMock({ comments: [makeComment({ id: 1 })], count: 1 });
    findOneSpy.mockResolvedValue(article);
    const req = { loggedUser: undefined, params: { slug: "test-slug" }, query: {} };

    await allComments(req, res, next);

    expect(article.getComments).toHaveBeenCalledWith(
      expect.objectContaining({
        limit: 15,
        offset: 0,
        order: [["createdAt", "ASC"]],
      }),
    );
  });

  test("converts a page index and limit into a row offset", async () => {
    const article = createArticleMock({ comments: [], count: 0 });
    findOneSpy.mockResolvedValue(article);
    const req = {
      loggedUser: undefined,
      params: { slug: "test-slug" },
      query: { limit: "5", offset: "2" },
    };

    await allComments(req, res, next);

    expect(article.getComments).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 5, offset: 10 }),
    );
  });

  test("responds with the comments for the page and the total commentsCount", async () => {
    const comments = [makeComment({ id: 1 }), makeComment({ id: 2 })];
    const article = createArticleMock({ comments, count: 42 });
    findOneSpy.mockResolvedValue(article);
    const req = { loggedUser: undefined, params: { slug: "test-slug" }, query: {} };

    await allComments(req, res, next);

    expect(res.json).toHaveBeenCalledWith({ comments, commentsCount: 42 });
  });

  test("calls next with a NotFoundError when the article does not exist", async () => {
    findOneSpy.mockResolvedValue(null);
    const req = { loggedUser: undefined, params: { slug: "missing-slug" }, query: {} };

    await allComments(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.any(NotFoundError));
  });

  test("falls back to the default limit and offset when the query params are non-numeric", async () => {
    const article = createArticleMock({ comments: [], count: 0 });
    findOneSpy.mockResolvedValue(article);
    const req = {
      loggedUser: undefined,
      params: { slug: "test-slug" },
      query: { limit: "abc", offset: "xyz" },
    };

    await allComments(req, res, next);

    expect(article.getComments).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 15, offset: 0 }),
    );
  });

  test("falls back to the default limit and offset when the query params are negative", async () => {
    const article = createArticleMock({ comments: [], count: 0 });
    findOneSpy.mockResolvedValue(article);
    const req = {
      loggedUser: undefined,
      params: { slug: "test-slug" },
      query: { limit: "-5", offset: "-2" },
    };

    await allComments(req, res, next);

    expect(article.getComments).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 15, offset: 0 }),
    );
  });

  test("calls next with the error when loading comments fails", async () => {
    const error = new Error("Database unavailable");
    const article = {
      getComments: vi.fn().mockRejectedValue(error),
      countComments: vi.fn().mockResolvedValue(0),
    };
    findOneSpy.mockResolvedValue(article);
    const req = { loggedUser: undefined, params: { slug: "test-slug" }, query: {} };

    await allComments(req, res, next);

    expect(next).toHaveBeenCalledWith(error);
    expect(res.json).not.toHaveBeenCalled();
  });
});
