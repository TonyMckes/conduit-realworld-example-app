# Bug Reports: Conduit (CSE731 Final Project)

**Test run:** 29 Nov 2026 · Playwright, Chromium / Firefox / WebKit · macOS (MacBook Air) · Node.js v24 · PostgreSQL 16
**Result:** 22 failing tests, which come from **19 distinct application bugs**. All failures were checked: each one comes from the application, not from the test code. Every bug reproduces in all three browsers.

Evidence for every bug (screenshot, video, trace) is saved in `e2e/test-results/<test folder>/` after a run. Open a trace with `npx playwright show-trace <path>/trace.zip`.

**Severity:** Critical (security or data loss) · Major (feature broken / wrong behaviour) · Minor (wrong error type, edge case)

## Summary

| Bug | Title | Severity | Test case(s) | Found by |
|---|---|---|---|---|
| BUG-01 | Saving Settings without a new password silently changes the password | Critical | TC25 | E2E |
| BUG-02 | Malformed or forged JWT causes 500 instead of 401 | Major | TC50, TC51 | Access control (API) |
| BUG-03 | Server accepts invalid email formats (sign-up and settings) | Major | TC26, TC39 | Bypass-UI |
| BUG-04 | Email can be changed to another user's email | Critical | TC38 | Bypass-API |
| BUG-05 | Duplicate usernames are accepted | Major | TC29 | Bypass-API |
| BUG-06 | No minimum password length at sign-up | Major | TC30 | Bypass-API |
| BUG-07 | Request without the `user` wrapper crashes the server (500) | Minor | TC31 | Bypass-API |
| BUG-08 | Whitespace-only comments are accepted | Minor | TC33 | Bypass-API |
| BUG-09 | Creating an article without `tagList` crashes the server (500) | Major | TC34 | Bypass-API |
| BUG-10 | Title longer than 255 characters crashes the server (500) | Minor | TC35 | Bypass-API |
| BUG-11 | Renaming an article can create duplicate slugs | Major | TC36 | Bypass-API |
| BUG-12 | Tags of 2 characters or fewer are silently dropped | Minor | TC17 | E2E (edge) |
| BUG-13 | Wrong page count when articles have several tags | Minor | TC16 | E2E (edge) |
| BUG-14 | Login / sign-up with a lost connection shows no error | Major | TC53, TC54 | Network failure |
| BUG-15 | Publishing with a lost connection sends the user to a 404 page | Major | TC56 | Network failure |
| BUG-16 | Deleting with a lost connection acts as if the article was deleted | Major | TC57 | Network failure |
| BUG-17 | Publish button can be clicked twice on a slow network | Minor | TC59 | Network failure |
| BUG-18 | Failed comment clears the text and shows no error | Major | TC60 | Network failure |
| BUG-19 | Failed settings save shows no error | Minor | TC61 | Network failure |

By severity: **Critical 2 · Major 11 · Minor 6**

---

## BUG-01: Saving Settings without a new password silently changes the password
- **Test case:** TC25 · **Severity:** Critical
- **Steps to reproduce:**
  1. Register and log in.
  2. Open Settings, change only the bio, and leave the Password box empty.
  3. Click Update Settings, then log out.
  4. Log in with the original password.
- **Expected result:** Login succeeds; the password is unchanged.
- **Actual result:** Login fails with 422 "Wrong email/password combination". The password was replaced with the hash of an empty string.
- **Probable cause:** `backend/controllers/user.js`, `updateUser`: the condition `password !== undefined || password !== ""` is always true, so the password is re-hashed every time.
- **Evidence:** `test-results/chromium/social-Profile-settings-TC-68929-e-existing-password-working-chromium/`

## BUG-02: Malformed or forged JWT causes 500 instead of 401
- **Test cases:** TC50, TC51 · **Severity:** Major
- **Steps to reproduce:**
  1. `GET /api/user` with header `Authorization: Token abc.def.ghi` (TC50).
  2. `GET /api/user` with a JWT signed with a different secret (TC51).
- **Expected result:** 401 Unauthorized.
- **Actual result:** 500 Internal Server Error, with the JWT library error message returned to the client.
- **Probable cause:** `backend/middleware/authentication.js` passes the `JsonWebTokenError` from `jwt.verify` to `errorHandler.js`, which only maps its own error classes and treats everything else as 500.
- **Evidence:** `test-results/chromium/access-Unauthorized-access-56824-urns-401-not-a-server-error-chromium/`, `test-results/chromium/access-Unauthorized-access-07346-cret-forged-JWT-returns-401-chromium/`

## BUG-03: Server accepts invalid email formats (sign-up and settings)
- **Test cases:** TC26, TC39 · **Severity:** Major
- **Steps to reproduce:**
  1. On /#/register, remove the `type="email"` and `required` attributes (bypass testing).
  2. Sign up with email `not-an-email-…`.
  3. Same on Settings: change the email to `not-an-email`.
- **Expected result:** The server rejects the request (422) and shows an error.
- **Actual result:** The account is created (sign-up) or updated (settings, 200). Email format is only checked by the browser.
- **Probable cause:** No format validation in `backend/controllers/users.js` (`signUp`) or `user.js` (`updateUser`), and none in `models/User.js`.
- **Evidence:** `test-results/chromium/bypass-Bypass-testing-sign-3e402-t-is-rejected-by-the-server-chromium/`, `test-results/chromium/bypass-Bypass-testing-sett-b3322-t-is-rejected-by-the-server-chromium/`

## BUG-04: Email can be changed to another user's email
- **Test case:** TC38 · **Severity:** Critical
- **Steps to reproduce:** As user B, send `PUT /api/user` with `{ user: { email: "<user A's email>" } }`.
- **Expected result:** 422 "Email already exists".
- **Actual result:** 200. Two accounts now share one email, so login (`findOne` by email) can sign in to the wrong account.
- **Probable cause:** `updateUser` doesn't check uniqueness; the `email` column has no unique constraint.
- **Evidence:** `test-results/chromium/bypass-Bypass-testing-sett-15469-er-user-s-email-is-rejected-chromium/`

## BUG-05: Duplicate usernames are accepted
- **Test case:** TC29 · **Severity:** Major
- **Steps to reproduce:** Register user A, then `POST /api/users` with A's username and a new email.
- **Expected result:** 422 "Username already exists".
- **Actual result:** 201. Profiles (/#/profile/:username) and follow become ambiguous.
- **Probable cause:** `signUp` checks only the email.
- **Evidence:** `test-results/chromium/bypass-Bypass-testing-sign-d35c5-s-already-taken-is-rejected-chromium/`

## BUG-06: No minimum password length at sign-up
- **Test case:** TC30 · **Severity:** Major
- **Steps to reproduce:** `POST /api/users` with password `abc`.
- **Expected result:** 422. The login form requires at least 5 characters, so sign-up must enforce the same rule.
- **Actual result:** 201. The user can never log in through the UI, because the login form blocks passwords shorter than 5 characters.
- **Evidence:** `test-results/chromium/bypass-Bypass-testing-sign-682c9-racter-password-is-rejected-chromium/`

## BUG-07: Request without the `user` wrapper crashes the server
- **Test case:** TC31 · **Severity:** Minor
- **Steps to reproduce:** `POST /api/users` with body `{ username, email, password }` (no `user` key).
- **Expected result:** 422 validation error.
- **Actual result:** 500. Destructuring `req.body.user` throws a TypeError.
- **Evidence:** `test-results/chromium/bypass-Bypass-testing-sign-1cf19-ts-a-422-not-a-server-crash-chromium/`

## BUG-08: Whitespace-only comments are accepted
- **Test case:** TC33 · **Severity:** Minor
- **Steps to reproduce:** `POST /api/articles/:slug/comments` with body `"     "`.
- **Expected result:** 422. The UI blocks this with `body.trim() === ""`.
- **Actual result:** 201. An empty-looking comment is stored.
- **Probable cause:** `backend/controllers/comments.js` checks `!body` without trimming.
- **Evidence:** `test-results/chromium/bypass-Bypass-testing-arti-bb110-ce-only-comment-is-rejected-chromium/`

## BUG-09: Creating an article without `tagList` crashes the server
- **Test case:** TC34 · **Severity:** Major
- **Steps to reproduce:** `POST /api/articles` with title, description and body but no `tagList`.
- **Expected result:** 201. `tagList` is optional in the RealWorld API spec.
- **Actual result:** 500. `for (const tag of tagList)` throws on `undefined`.
- **Evidence:** `test-results/chromium/bypass-Bypass-testing-arti-fe21c-ist-optional-field-succeeds-chromium/`

## BUG-10: Title longer than 255 characters crashes the server
- **Test case:** TC35 · **Severity:** Minor
- **Steps to reproduce:** `POST /api/articles` with a 300-character title.
- **Expected result:** 422 with a clear message.
- **Actual result:** 500. PostgreSQL rejects the value for the `VARCHAR(255)` column and the error isn't handled.
- **Evidence:** `test-results/chromium/bypass-Bypass-testing-arti-a1ceb-on-error-not-a-server-crash-chromium/`

## BUG-11: Renaming an article can create duplicate slugs
- **Test case:** TC36 · **Severity:** Major
- **Steps to reproduce:** Create articles A and B, then `PUT /api/articles/<B>` with A's title.
- **Expected result:** 422 "Title already exists" (as on create).
- **Actual result:** 200. Both articles now have the same slug, so /#/article/<slug> can only ever open one of them.
- **Probable cause:** `updateArticle` regenerates the slug without the uniqueness check that `createArticle` has.
- **Evidence:** `test-results/chromium/bypass-Bypass-testing-arti-0cfa1-article-s-title-is-rejected-chromium/`

## BUG-12: Tags of 2 characters or fewer are silently dropped
- **Test case:** TC17 · **Severity:** Minor
- **Steps to reproduce:** Publish an article with tags `ai ml testing`.
- **Expected result:** All three tags are saved, or the user is told why some were not.
- **Actual result:** Only `testing` is saved; `ai` and `ml` disappear without a message.
- **Probable cause:** `createArticle` creates new tags only when `tag.length > 2`.
- **Evidence:** `test-results/chromium/articles-Articles-CRUD-TC1-3f919--saved-including-short-ones-chromium/`

## BUG-13: Wrong page count when articles have several tags
- **Test case:** TC16 · **Severity:** Minor
- **Steps to reproduce:** Create 3 articles with 3 tags each, then open the author's profile.
- **Expected result:** 3 articles on 1 page.
- **Actual result:** 3 page links. Pages 2 and 3 are empty.
- **Probable cause:** `allArticles` uses `findAndCountAll` with an `include` on tags but without `distinct: true`, so each article is counted once per tag (9 instead of 3).
- **Evidence:** `test-results/chromium/articles-Articles-CRUD-TC1-2cf35--articles-have-several-tags-chromium/`

## BUG-14: Login / sign-up with a lost connection shows no error
- **Test cases:** TC53, TC54 · **Severity:** Major
- **Steps to reproduce:** Simulate a dropped connection (`route.abort`) on `POST /api/users/login` or `POST /api/users`, then submit the form.
- **Expected result:** An error message such as "Network error, please try again".
- **Actual result:** No error is shown. In **Firefox and WebKit the whole page goes blank** (the React app crashes and even the navbar disappears). In Chromium the page stays up but shows nothing.
- **Probable cause:** `frontend/src/helpers/errorHandler.js` returns silently when `error.response` is missing (network errors), so the error is swallowed.
- **Evidence:** `test-results/chromium/network-Network-failures-a-9fccf-n-error-app-does-not-crash--chromium/`, `test-results/chromium/network-Network-failures-a-bce1c-n-error-app-does-not-crash--chromium/`

## BUG-15: Publishing with a lost connection sends the user to a 404 page
- **Test case:** TC56 · **Severity:** Major
- **Steps to reproduce:** Fill in the editor, drop the connection on `POST /api/articles`, click Publish.
- **Expected result:** Stay on the editor with the draft and an error.
- **Actual result:** Redirected to `/#/not-found`; the draft is lost.
- **Probable cause:** The swallowed error (see BUG-14) makes `setArticle` return `undefined`, so the editor navigates to `/article/undefined`.
- **Evidence:** `test-results/chromium/network-Network-failures-a-9925f-on-the-editor-with-an-error-chromium/`

## BUG-16: Deleting with a lost connection acts as if the article was deleted
- **Test case:** TC57 · **Severity:** Major
- **Steps to reproduce:** Open your article, drop the connection on `DELETE`, click Delete Article and confirm.
- **Expected result:** An error; the user stays on the article.
- **Actual result:** Redirected home as if it was deleted, but the article is still in the database.
- **Probable cause:** Same swallowed error; `ArticleAuthorButtons` navigates home on any resolved promise.
- **Evidence:** `test-results/chromium/network-Network-failures-a-f6884-end-the-article-was-deleted-chromium/`

## BUG-17: Publish button can be clicked twice on a slow network
- **Test case:** TC59 · **Severity:** Minor
- **Steps to reproduce:** Delay `POST /api/articles` by 2 s and click Publish twice.
- **Expected result:** One request; the button is disabled while saving.
- **Actual result:** Two requests are sent. The second is rejected only because the title already exists.
- **Probable cause:** `ArticleEditorForm` has no "submitting" state.
- **Evidence:** `test-results/chromium/network-Network-failures-a-acd0b-lish-sends-only-one-request-chromium/`

## BUG-18: Failed comment clears the text and shows no error
- **Test case:** TC60 · **Severity:** Major
- **Steps to reproduce:** Make `POST /api/articles/:slug/comments` return 500, type a comment, click Post Comment.
- **Expected result:** The text is kept and an error is shown.
- **Actual result:** The comment box is emptied and nothing is shown, so the comment is lost.
- **Probable cause:** `CommentEditor.jsx`: `.then(setForm({ body: "" }))` calls `setForm` immediately instead of after success, and errors only go to `console.error`.
- **Evidence:** `test-results/chromium/network-Network-failures-c-9d80e-the-text-and-shows-an-error-chromium/`

## BUG-19: Failed settings save shows no error
- **Test case:** TC61 · **Severity:** Minor
- **Steps to reproduce:** Make `PUT /api/user` return 500, change the bio, click Update Settings.
- **Expected result:** An error message.
- **Actual result:** The button disappears as if the save worked; the error is only logged to the console.
- **Probable cause:** `SettingsForm.jsx` uses `.catch(console.error)` and hides the button before the request finishes.
- **Evidence:** `test-results/chromium/network-Network-failures-c-2b4c0--returns-500-shows-an-error-chromium/`

---

## Other observation (code review, not automated)
- Seeded users (`npm run sqlz -- db:seed:all`) cannot log in, because `backend/seeders/20220427123216-create-users.js` stores plain-text passwords while login compares bcrypt hashes.
