# Infinite-scrolling article comments

## Context

Today the comments endpoint (`GET /api/articles/:slug/comments`) returns every comment for an article in one response, and `CommentList.jsx` renders the whole array with no paging. The articles list already supports `limit`/`offset` query params (`backend/controllers/articles.js:26-45`) returned alongside a total `articlesCount`, and the frontend already has an established "fetch a page, update state" pattern for that (`frontend/src/services/getArticles.js`, `frontend/src/hooks/useArticles.js`, `frontend/src/components/ArticlesPagination/ArticlesPagination.jsx`) — but that pattern is click-driven pagination (`react-paginate`), not scroll-driven.

This change brings the same server-side paging to comments (`limit`/`offset`, default page size 15) and replaces click-pagination on the frontend with scroll-driven ("infinite scroll") loading in `CommentList`, using the browser's `IntersectionObserver` to detect when the user nears the bottom of the loaded comments and fetch the next page automatically. A new circular indeterminate spinner communicates that a page is loading. Fetch errors are surfaced as a highlighted, bordered banner rendered at the top of the comment list (not a native `alert()`) — the codebase's existing `.error-messages` class (used in `AuthPageContainer.jsx`) is plain bold red text with no border, so a new bordered/highlighted style is added rather than reused.

**Assumptions made (flag if wrong before implementing):**
- Comments are ordered oldest → newest (`ORDER BY createdAt ASC`), matching current undocumented DB-insertion-order behavior, so paging is deterministic and "load more" means "load further down the thread."
- The on-error banner requirement applies to the comment-loading/pagination flow in `CommentList`; the existing `postComment` error handling in `CommentEditor.jsx` (`.catch(console.error)`) and the delete-comment confirmation `alert()` at `CommentList.jsx:21` are left untouched since they weren't called out.
- No test runner for real HTTP/DB integration exists in this repo (only unit tests). Backend tests will unit-test the controller by mocking the Sequelize models with `vi.mock`, the same tool the existing Vitest setup already provides — no new test dependency is added.

## Files to change

### Backend

1. **`backend/controllers/comments.test.js`** (new)
   Unit tests for `allComments`, mocking `../models` (`Article`, `Comment`, `User`) and `../helper/helpers` (`appendFollowers`) with `vi.mock`/`vi.fn`. Cases:
   - Defaults: when `req.query` has no `limit`/`offset`, `article.getComments` is called with `{ limit: 15, offset: 0, order: [["createdAt", "ASC"]], include: [...] }`.
   - Custom paging: `?limit=5&offset=2` → `getComments` called with `limit: 5, offset: 10` (page index × limit, matching the existing articles convention at `backend/controllers/articles.js:43`).
   - Response shape: `res.json` called with `{ comments, commentsCount }` where `commentsCount` comes from a new count call (`article.countComments()`).
   - 404 path (article not found) still calls `next(NotFoundError)` unchanged.

2. **`backend/controllers/comments.js`** (modify `allComments`, lines 11-33)
   - Read `limit = 15` and `offset = 0` from `req.query`, `parseInt` both.
   - Pass `limit: parseInt(limit)`, `offset: offset * limit`, and `order: [["createdAt", "ASC"]]` into the `article.getComments({...})` options object, alongside the existing `include`.
   - Add `const commentsCount = await article.countComments();` (Sequelize auto-generates `countComments` from the `Article.hasMany(Comment)` association — confirm the generated method name is `countComments` during implementation).
   - Change `res.json({ comments })` → `res.json({ comments, commentsCount })`.
   - No route file changes needed — `backend/routes/articles/comments.js` already passes `req.query` through untouched.

### Frontend

3. **`frontend/src/services/getComments.test.js`** (new)
   Unit test mocking `axios` (`vi.mock("axios")`). Cases:
   - Calling `getComments({ slug })` with no `limit`/`offset` hits `api/articles/:slug/comments?limit=15&offset=0`.
   - Calling `getComments({ slug, limit: 15, offset: 2 })` builds the URL with those values.
   - Return value is the full `data` object (`{ comments, commentsCount }`), not just `data.comments`.
   - On a handled error status (e.g. 404), the promise rejects with the message `errorHandler` throws (same pattern as `errorHandler.test.js`).

4. **`frontend/src/services/getComments.js`** (modify)
   - Change signature to `getComments({ slug, limit = 15, offset = 0 })`.
   - Build the URL as `` `api/articles/${slug}/comments?limit=${limit}&&offset=${offset}` `` (double-`&&` separator matches the existing convention in `getArticles.js`).
   - Return `data` instead of `data.comments`.

5. **`frontend/src/components/LoadingSpinner/LoadingSpinner.jsx`** (new) + **`frontend/src/components/LoadingSpinner/index.js`** (new, `export { default } from "./LoadingSpinner";` matching the pattern in `CommentList/index.js`)
   A small component rendering `<div className="spinner" role="status" aria-label="Loading" />` — a circular, indeterminate (continuously rotating, no progress value) CSS spinner, no new dependency.

6. **`frontend/src/index.css`** (modify)
   - Add a `.spinner` rule (fixed size circle, transparent border with one colored edge) plus a `@keyframes spin` rotation.
   - Add a `.comment-error` rule for the error banner: a solid border, a highlighted background (e.g. a light tint of `var(--danger)`), bold/colored text, padding and bottom margin so it reads as a distinct callout above the comment list.

7. **`frontend/src/components/CommentList/CommentList.jsx`** (modify)
   - Add a `LIMIT = 15` constant.
   - Track `comments`, `commentsCount`, `page` (page index, starts at `0`), `loading`, and `error` (message string or `null`) state.
   - On `slug`/`triggerUpdate` change: reset `comments` to `[]`, `page` to `0`, `commentsCount` to `0`, `error` to `null` (new thread/article or a comment was just posted/deleted).
   - A fetch effect keyed on `[slug, page, triggerUpdate]`: sets `loading`, clears any prior `error`, calls `getComments({ slug, limit: LIMIT, offset: page })`, appends results to `comments` (replaces them when `page === 0`), stores `commentsCount`; on rejection sets `error` to the message instead of today's `console.error`; `finally` clears `loading`.
   - A `useRef` sentinel element rendered after the comment list; an effect wires an `IntersectionObserver` on it that, while `comments.length < commentsCount` and not already `loading`, increments `page` when the sentinel scrolls into view; the observer is disconnected on cleanup.
   - Render order: the bordered error banner (`{error && <div className="comment-error">{error}</div>}`) at the very top of the returned markup, when `error` is set; then the comment cards; then `<LoadingSpinner />` while `loading`; then the sentinel `<div ref={sentinelRef} />`, only while more pages remain (`comments.length < commentsCount`).
   - Leave the existing `deleteComment` `.catch(console.error)` (line 26) untouched — only the paginated-load errors get the new banner treatment, per the assumption above.

8. **`frontend/src/components/CommentList/CommentList.test.jsx`** (new)
   Component test with `@testing-library/react` + `vitest`, mocking `getComments`/`deleteComment` services and `react-router-dom`'s `useParams`. Also add a minimal `IntersectionObserver` mock (`observe`/`disconnect` stubs on `global.IntersectionObserver`) to `frontend/src/setupTests.js`, since jsdom doesn't implement it and this is the first test needing it. Cases:
   - Initial render calls `getComments` with `limit: 15, offset: 0` and shows the spinner until it resolves.
   - When `commentsCount` exceeds the comments loaded, the sentinel is present; simulating the observer's intersection callback triggers a second `getComments` call with `offset: 1`, and the second page's comments are appended (not replacing the first page).
   - When `comments.length === commentsCount`, no sentinel is rendered (no further fetch is attempted).
   - A rejected `getComments` call renders a `.comment-error` element containing the error message, positioned before the comment cards in the DOM.

## Order of operations

1. Write `backend/controllers/comments.test.js` (fails — current controller ignores `limit`/`offset` and returns no `commentsCount`).
2. Write `frontend/src/services/getComments.test.js` (fails — current service ignores paging args and returns only the array).
3. Write `frontend/src/components/CommentList/CommentList.test.jsx` (fails — component has no spinner, no sentinel, no pagination state) and add the `IntersectionObserver` mock to `setupTests.js`.
4. Implement the backend change (`backend/controllers/comments.js`) until its test passes.
5. Implement the frontend service change (`getComments.js`) until its test passes.
6. Implement `LoadingSpinner` + CSS, then the `CommentList.jsx` rewrite, until the component test passes.

## Verification

- `npm run test` (root Vitest) — all three new test files green, no existing test regressed (`backend/helper/helpers.test.js`, `frontend/src/helpers/dateFormatter.test.js`, `frontend/src/helpers/errorHandler.test.js` still pass).
- Manual backend check: with the dev server running (`npm run dev`) and an article that has >15 comments (seed extra comments if needed), call:
  - `curl "http://localhost:3001/api/articles/<slug>/comments?limit=15&offset=0" -H "Authorization: Token <token>"` → 15 comments, `commentsCount` equal to the true total.
  - Same URL with `offset=1` → the next 15 comments, no overlap with the first page.
- Manual frontend check: open an article with >15 comments in the browser, confirm the first 15 render, scroll to the bottom and confirm the spinner appears briefly and the next batch of comments appends without a page reload; scroll to the very end and confirm the spinner/sentinel disappear once `comments.length === commentsCount`. Disconnect the network (or stop the backend) mid-scroll and confirm a bordered, highlighted banner appears at the top of the comment list with the error message, instead of a silent failure.

## Success criteria

- `GET /api/articles/:slug/comments` accepts `limit`/`offset`, defaults to `limit=15`, and returns `commentsCount` alongside `comments`.
- `CommentList` loads comments 15 at a time and automatically fetches the next page as the user scrolls near the bottom, showing a circular indeterminate spinner while a page is in flight.
- No more pages are fetched once all comments are loaded, and no sentinel/spinner remains visible at that point.
- Any error while loading a page of comments renders a bordered, highlighted banner at the top of the comment list with the message text, instead of being silently logged.
- All new and existing Vitest tests pass.
