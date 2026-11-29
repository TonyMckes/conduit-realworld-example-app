# Bug Reports: Conduit (CSE731 Final Project)

Fill this in from the Playwright run. Add a bug only when a test fails because the **application** is wrong. If a test fails because of a wrong selector or timing, fix the test instead.

For each bug, attach the screenshot or trace from `e2e/test-results/<test-name>/` (open a trace with `npx playwright show-trace <trace.zip>`).

**Severity:** Critical (data loss / security) · Major (feature broken, no workaround) · Minor (wrong message, cosmetic)

---

## Template

### BUG-XX: <short title>
- **Related test case:** TCxx
- **Severity:** Critical / Major / Minor
- **Environment:** Chromium / Firefox / WebKit · OS · Node version
- **Steps to reproduce:**
  1. …
  2. …
- **Expected result:** …
- **Actual result:** …
- **Evidence:** screenshot / trace path
- **Probable cause (from source code):** file and line, if known

---

## Defects suspected from reading the source (confirm with the test run)

Keep the ones your run confirms and delete any that pass.

| Suspected bug | Test | Source location |
|---|---|---|
| Saving Settings with an empty password field replaces the password: the check `password !== undefined \|\| password !== ""` is always true | TC25 | backend/controllers/user.js, `updateUser` |
| No email format validation on the server (sign-up and settings) | TC26, TC39 | backend/controllers/users.js, user.js |
| Duplicate usernames are allowed | TC29 | backend/controllers/users.js, `signUp` |
| No minimum password length at sign-up (login form requires 5) | TC30 | backend/controllers/users.js |
| Missing `user` wrapper crashes with 500 | TC31 | backend/controllers/users.js |
| Whitespace-only comments accepted by the API | TC33 | backend/controllers/comments.js |
| Missing `tagList` crashes article creation (500) | TC34 | backend/controllers/articles.js, `for (const tag of tagList)` |
| Over-long title returns 500 instead of 422 | TC35 | backend/models/Article.js (VARCHAR 255) |
| Renaming an article can create duplicate slugs | TC36 | backend/controllers/articles.js, `updateArticle` |
| Email can be changed to another user's email | TC38 | backend/controllers/user.js |
| Tags of 2 characters or fewer are silently dropped | TC17 | backend/controllers/articles.js, `tag.length > 2` |
| Article count inflated when articles have several tags (extra empty pages) | TC16 | backend/controllers/articles.js, `findAndCountAll` without `distinct` |
| Malformed or forged JWT returns 500 instead of 401 | TC50, TC51 | backend/middleware/authentication.js + errorHandler.js |
| Network errors are swallowed by the frontend error handler, so login/sign-up can crash the page | TC53, TC54 | frontend/src/helpers/errorHandler.js |
| Publish with a lost connection navigates to /article/undefined | TC56 | frontend/src/components/ArticleEditorForm |
| Delete with a lost connection navigates home as if deleted | TC57 | frontend/src/components/ArticleAuthorButtons |
| Publish button not disabled while saving (double submit) | TC59 | frontend/src/components/ArticleEditorForm |
| Comment text cleared even when posting fails; no error shown | TC60 | frontend/src/components/CommentEditor (`.then(setForm(...))` runs immediately) |
| Settings failures are only logged to the console | TC61 | frontend/src/components/SettingsForm |
| Seeded users cannot log in (passwords seeded in plain text) | manual | backend/seeders/20220427123216-create-users.js |
