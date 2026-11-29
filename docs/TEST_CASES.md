# Test Cases: Conduit (CSE731 Final Project)

**Application under test:** Conduit (RealWorld). React/Vite frontend, Express.js + Sequelize API, PostgreSQL.
**Tool:** Playwright (TypeScript). Runs on Chromium, Firefox and WebKit.
**Client-side technique:** Bypass testing (Bypass-UI: HTML validation removed in the page; Bypass-API: request sent directly to the server).

Technique key: **E2E** end-to-end workflow · **VAL** client-side validation · **BYP-UI** / **BYP-API** bypass testing · **ACC** access control · **NET** network failure

Fill in the **Status** column (Pass / Fail) after each run. Copy failures into `BUGS.md`.

## 1. Registration & Authentication (`e2e/tests/auth.spec.ts`)

| ID | Title | Technique | Preconditions | Steps | Expected result | Status |
|---|---|---|---|---|---|---|
| TC01 | Register a new user | E2E | none | Open /#/register, enter unique name, email, password, click Sign up | Redirected home, logged in (username in navbar); one Users row; password stored as bcrypt hash; token in localStorage | |
| TC02 | Register with an existing email | E2E (negative) | User A exists | Sign up with A's email | "Email already exists" error; still on register page; still one row for that email | |
| TC03 | Log in with valid credentials | E2E | User exists | Open /#/login, enter email and password, click Login | Redirected home, logged in | |
| TC04 | Log in with a wrong password | E2E (negative) | User exists | Log in with a wrong password | "Wrong email/password combination"; still on login; no session stored | |
| TC05 | Log in with an unregistered email | E2E (negative) | none | Log in with an unknown email | "Email not found" error | |
| TC06 | Logout | E2E | Logged in | Open user menu, click Logout, then open /#/settings | Login/Sign up links shown; localStorage cleared; settings redirects home | |
| TC07 | Session persists on reload | E2E | Logged in | Reload the page | Still logged in | |
| TC08 | Empty login form blocked | VAL | none | Click Login with empty fields | Both fields invalid; no login request sent | |

## 2. Articles (`e2e/tests/articles.spec.ts`)

| ID | Title | Technique | Preconditions | Steps | Expected result | Status |
|---|---|---|---|---|---|---|
| TC09 | Publish an article | E2E | Logged in | Open editor, fill title, description, body, tags "testing playwright", click Publish | Article page shows title, body, tags; Articles row with correct author; TagList has both tags | |
| TC10 | Article listed on author profile | E2E | Article exists | Open /#/profile/<author> | Article appears under My Articles | |
| TC11 | Edit an article | E2E | Own article | Article → Edit Article → change title and body → Update | New title shown; DB row updated; old title gone | |
| TC12 | Delete an article | E2E | Own article | Article → Delete Article → confirm | Redirected home; row removed from Articles | |
| TC13 | Cancel delete | E2E (edge) | Own article | Delete Article → cancel the confirm dialog | Still on article page; row still exists | |
| TC14 | Duplicate title | E2E (negative) | Article with title T exists | Publish another article titled T | "Title already exists" error; only one row with T | |
| TC15 | Pagination (3 per page) | E2E | User with 4 articles | Open profile, go to page 2 | Page 1 shows 3, 2 page links, page 2 shows 1 | |
| TC16 | Page count with multi-tag articles | E2E (edge) | User with 3 articles, 3 tags each | Open profile | 3 articles and exactly 1 page link | |
| TC17 | Short tags are saved | VAL (edge) | Logged in | Publish with tags "ai ml testing" | All three tags saved (or user told why not) | |

## 3. Comments, Favorites, Follow, Settings (`e2e/tests/social.spec.ts`)

| ID | Title | Technique | Preconditions | Steps | Expected result | Status |
|---|---|---|---|---|---|---|
| TC18 | Post a comment | E2E | Logged in, article exists | Write a comment, click Post Comment | Comment shown with author; Comments row saved | |
| TC19 | Delete own comment | E2E | Own comment exists | Click trash icon, confirm | Comment removed from page and DB | |
| TC20 | No delete on others' comments | ACC (UI) | Another user's comment | View article as a different user | No delete button on that comment | |
| TC21 | Favorite an article | E2E | Another user's article | Click Favorite | Count 0 → 1; API says favorited; listed in Favorited Articles | |
| TC22 | Unfavorite | E2E | Article already favorited | Click Favorite again | Count 1 → 0; favorited false | |
| TC23 | Follow an author | E2E | Another user's article | Click Follow <author>, open Your Feed | Button shows Unfollow; profile following = true; article in Your Feed | |
| TC24 | Update bio | E2E | Logged in | Settings → change bio → Update Settings | 200 response; Users.bio updated; bio on profile | |
| TC25 | Bio update keeps password | E2E (regression) | Logged in | Settings → change only bio (password empty) → save, then log in with old password | Login with old password still succeeds | |

## 4. Bypass testing (`e2e/tests/bypass.spec.ts`)

| ID | Title | Technique | Client-side rule bypassed | Input | Expected result | Status |
|---|---|---|---|---|---|---|
| TC26 | Sign-up invalid email | BYP-UI | `type=email`, `required` | email "not-an-email…" | Server rejects; error shown; no Users row | |
| TC27 | Sign-up empty username | BYP-UI | `required` | username empty | "A username is required"; no row | |
| TC28 | Login short password | BYP-UI | `minLength=5` | password "abc" | "Wrong email/password combination" | |
| TC29 | Duplicate username | BYP-API | none in UI | existing username, new email | 422; no new row | |
| TC30 | 3-character password at sign-up | BYP-API | login form's minLength=5 | password "abc" | 422; no row | |
| TC31 | Malformed request body | BYP-API | form always wraps data in `user` | body without `user` key | 422 (not 500) | |
| TC32 | Empty article title | BYP-UI | `required` | title empty | "A title is required"; stays on editor | |
| TC33 | Whitespace-only comment | BYP-API | JS check `body.trim() === ""` | body "     " | 422 | |
| TC34 | Article without tagList | BYP-API | form always sends tagList | no tagList field | 201 (tagList is optional) | |
| TC35 | 300-character title | BYP-API | none | title of 300 chars | 422 (not 500) | |
| TC36 | Rename to an existing title | BYP-API | none | PUT title = another article's title | 422; slugs stay unique | |
| TC37 | Script in article body | BYP-UI | none | `<img onerror>` + `<script>` in body | Script not executed | |
| TC38 | Email taken by another user | BYP-API | none | PUT /api/user with another user's email | 422; email stays unique | |
| TC39 | Settings invalid email | BYP-UI | `required` | email "not-an-email" | 422; email unchanged | |

## 5. Unauthorized access (`e2e/tests/access.spec.ts`)

| ID | Title | Technique | Preconditions | Steps | Expected result | Status |
|---|---|---|---|---|---|---|
| TC40 | Editor while logged out | ACC (UI) | Logged out | Open /#/editor | Redirected home; no editor | |
| TC41 | Settings while logged out | ACC (UI) | Logged out | Open /#/settings | Redirected home | |
| TC42 | Comment form while logged out | ACC (UI) | Logged out, article exists | Open article | No comment box; sign-in prompt | |
| TC43 | Editor for another user's article | ACC (UI) | Logged in as B, A's article | Open /#/editor/<A's slug> | Redirected home | |
| TC44 | Edit/Delete hidden for non-author | ACC (UI) | Logged in as B | Open A's article | No Edit/Delete buttons | |
| TC45 | Update another user's article | ACC (API) | B's token | PUT /api/articles/<A's slug> | 403; body unchanged in DB | |
| TC46 | Delete another user's article | ACC (API) | B's token | DELETE /api/articles/<A's slug> | 403; row still exists | |
| TC47 | Delete another user's comment | ACC (API) | B's token | DELETE A's comment | 403; comment still exists | |
| TC48 | Create article without token | ACC (API) | none | POST /api/articles without Authorization | 401 | |
| TC49 | Feed without token | ACC (API) | none | GET /api/articles/feed | 401 | |
| TC50 | Malformed token | ACC (API) | none | GET /api/user with "Token abc.def.ghi" | 401 (not 500) | |
| TC51 | Forged JWT (wrong secret) | ACC (API) | User exists | GET /api/user with self-signed token | 401 (not 500) | |

## 6. Network failures (`e2e/tests/network.spec.ts`)

| ID | Title | Technique | Simulation | Steps | Expected result | Status |
|---|---|---|---|---|---|---|
| TC52 | Login, server 500 | NET | POST /api/users/login → 500 | Log in | Error message shown; stays on login | |
| TC53 | Login, connection lost | NET | login request aborted | Log in | App stays usable; error shown | |
| TC54 | Sign-up, connection lost | NET | POST /api/users aborted | Sign up | App stays usable; error shown | |
| TC55 | Publish, server 500 | NET | POST /api/articles → 500 | Publish | Error shown; draft kept; no row | |
| TC56 | Publish, connection lost | NET | POST /api/articles aborted | Publish | Stays on editor with error | |
| TC57 | Delete, connection lost | NET | DELETE aborted | Delete Article → confirm | Article still exists; user not sent away | |
| TC58 | Home feed, server 500 | NET | GET /api/articles?… → 500 | Open home | Page renders with "Articles not available." | |
| TC59 | Slow network double submit | NET | POST delayed 2 s | Click Publish twice | Only one request; one row | |
| TC60 | Comment, server 500 | NET | POST comments → 500 | Post a comment | Text kept; error shown | |
| TC61 | Settings, server 500 | NET | PUT /api/user → 500 | Update Settings | Error shown | |

**Total: 61 test cases** × 3 browsers = 183 executions.
