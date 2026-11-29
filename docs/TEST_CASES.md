# Test Cases: Conduit (CSE731 Final Project)

**Application under test:** Conduit (RealWorld). React/Vite frontend, Express.js + Sequelize API, PostgreSQL.
**Tool:** Playwright (TypeScript). Runs on Chromium, Firefox and WebKit.
**Client-side technique:** Bypass testing (Bypass-UI: HTML validation removed in the page; Bypass-API: request sent directly to the server).

Technique key: **E2E** end-to-end workflow · **VAL** client-side validation · **BYP-UI** / **BYP-API** bypass testing · **ACC** access control · **NET** network failure

The **Status** column shows the run on 29 Nov 2026. Firefox and WebKit gave exactly the same results as Chromium (39 pass / 22 fail each). Each failure links to its bug report in `BUGS.md`.

## 1. Registration & Authentication (`e2e/tests/auth.spec.ts`)

| ID | Title | Technique | Preconditions | Steps | Expected result | Status (all 3 browsers) |
|---|---|---|---|---|---|---|
| TC01 | Register a new user | E2E | none | Open /#/register, enter unique name, email, password, click Sign up | Redirected home, logged in (username in navbar); one Users row; password stored as bcrypt hash; token in localStorage | Pass |
| TC02 | Register with an existing email | E2E (negative) | User A exists | Sign up with A's email | "Email already exists" error; still on register page; still one row for that email | Pass |
| TC03 | Log in with valid credentials | E2E | User exists | Open /#/login, enter email and password, click Login | Redirected home, logged in | Pass |
| TC04 | Log in with a wrong password | E2E (negative) | User exists | Log in with a wrong password | "Wrong email/password combination"; still on login; no session stored | Pass |
| TC05 | Log in with an unregistered email | E2E (negative) | none | Log in with an unknown email | "Email not found" error | Pass |
| TC06 | Logout | E2E | Logged in | Open user menu, click Logout, then open /#/settings | Login/Sign up links shown; localStorage cleared; settings redirects home | Pass |
| TC07 | Session persists on reload | E2E | Logged in | Reload the page | Still logged in | Pass |
| TC08 | Empty login form blocked | VAL | none | Click Login with empty fields | Both fields invalid; no login request sent | Pass |

## 2. Articles (`e2e/tests/articles.spec.ts`)

| ID | Title | Technique | Preconditions | Steps | Expected result | Status (all 3 browsers) |
|---|---|---|---|---|---|---|
| TC09 | Publish an article | E2E | Logged in | Open editor, fill title, description, body, tags "testing playwright", click Publish | Article page shows title, body, tags; Articles row with correct author; TagList has both tags | Pass |
| TC10 | Article listed on author profile | E2E | Article exists | Open /#/profile/<author> | Article appears under My Articles | Pass |
| TC11 | Edit an article | E2E | Own article | Article → Edit Article → change title and body → Update | New title shown; DB row updated; old title gone | Pass |
| TC12 | Delete an article | E2E | Own article | Article → Delete Article → confirm | Redirected home; row removed from Articles | Pass |
| TC13 | Cancel delete | E2E (edge) | Own article | Delete Article → cancel the confirm dialog | Still on article page; row still exists | Pass |
| TC14 | Duplicate title | E2E (negative) | Article with title T exists | Publish another article titled T | "Title already exists" error; only one row with T | Pass |
| TC15 | Pagination (3 per page) | E2E | User with 4 articles | Open profile, go to page 2 | Page 1 shows 3, 2 page links, page 2 shows 1 | Pass |
| TC16 | Page count with multi-tag articles | E2E (edge) | User with 3 articles, 3 tags each | Open profile | 3 articles and exactly 1 page link | Fail (BUG-13) |
| TC17 | Short tags are saved | VAL (edge) | Logged in | Publish with tags "ai ml testing" | All three tags saved (or user told why not) | Fail (BUG-12) |

## 3. Comments, Favorites, Follow, Settings (`e2e/tests/social.spec.ts`)

| ID | Title | Technique | Preconditions | Steps | Expected result | Status (all 3 browsers) |
|---|---|---|---|---|---|---|
| TC18 | Post a comment | E2E | Logged in, article exists | Write a comment, click Post Comment | Comment shown with author; Comments row saved | Pass |
| TC19 | Delete own comment | E2E | Own comment exists | Click trash icon, confirm | Comment removed from page and DB | Pass |
| TC20 | No delete on others' comments | ACC (UI) | Another user's comment | View article as a different user | No delete button on that comment | Pass |
| TC21 | Favorite an article | E2E | Another user's article | Click Favorite | Count 0 → 1; API says favorited; listed in Favorited Articles | Pass |
| TC22 | Unfavorite | E2E | Article already favorited | Click Favorite again | Count 1 → 0; favorited false | Pass |
| TC23 | Follow an author | E2E | Another user's article | Click Follow <author>, open Your Feed | Button shows Unfollow; profile following = true; article in Your Feed | Pass |
| TC24 | Update bio | E2E | Logged in | Settings → change bio → Update Settings | 200 response; Users.bio updated; bio on profile | Pass |
| TC25 | Bio update keeps password | E2E (regression) | Logged in | Settings → change only bio (password empty) → save, then log in with old password | Login with old password still succeeds | Fail (BUG-01) |

## 4. Bypass testing (`e2e/tests/bypass.spec.ts`)

| ID | Title | Technique | Client-side rule bypassed | Input | Expected result | Status (all 3 browsers) |
|---|---|---|---|---|---|---|
| TC26 | Sign-up invalid email | BYP-UI | `type=email`, `required` | email "not-an-email…" | Server rejects; error shown; no Users row | Fail (BUG-03) |
| TC27 | Sign-up empty username | BYP-UI | `required` | username empty | "A username is required"; no row | Pass |
| TC28 | Login short password | BYP-UI | `minLength=5` | password "abc" | "Wrong email/password combination" | Pass |
| TC29 | Duplicate username | BYP-API | none in UI | existing username, new email | 422; no new row | Fail (BUG-05) |
| TC30 | 3-character password at sign-up | BYP-API | login form's minLength=5 | password "abc" | 422; no row | Fail (BUG-06) |
| TC31 | Malformed request body | BYP-API | form always wraps data in `user` | body without `user` key | 422 (not 500) | Fail (BUG-07) |
| TC32 | Empty article title | BYP-UI | `required` | title empty | "A title is required"; stays on editor | Pass |
| TC33 | Whitespace-only comment | BYP-API | JS check `body.trim() === ""` | body "     " | 422 | Fail (BUG-08) |
| TC34 | Article without tagList | BYP-API | form always sends tagList | no tagList field | 201 (tagList is optional) | Fail (BUG-09) |
| TC35 | 300-character title | BYP-API | none | title of 300 chars | 422 (not 500) | Fail (BUG-10) |
| TC36 | Rename to an existing title | BYP-API | none | PUT title = another article's title | 422; slugs stay unique | Fail (BUG-11) |
| TC37 | Script in article body | BYP-UI | none | `<img onerror>` + `<script>` in body | Script not executed | Pass |
| TC38 | Email taken by another user | BYP-API | none | PUT /api/user with another user's email | 422; email stays unique | Fail (BUG-04) |
| TC39 | Settings invalid email | BYP-UI | `required` | email "not-an-email" | 422; email unchanged | Fail (BUG-03) |

## 5. Unauthorized access (`e2e/tests/access.spec.ts`)

| ID | Title | Technique | Preconditions | Steps | Expected result | Status (all 3 browsers) |
|---|---|---|---|---|---|---|
| TC40 | Editor while logged out | ACC (UI) | Logged out | Open /#/editor | Redirected home; no editor | Pass |
| TC41 | Settings while logged out | ACC (UI) | Logged out | Open /#/settings | Redirected home | Pass |
| TC42 | Comment form while logged out | ACC (UI) | Logged out, article exists | Open article | No comment box; sign-in prompt | Pass |
| TC43 | Editor for another user's article | ACC (UI) | Logged in as B, A's article | Open /#/editor/<A's slug> | Redirected home | Pass |
| TC44 | Edit/Delete hidden for non-author | ACC (UI) | Logged in as B | Open A's article | No Edit/Delete buttons | Pass |
| TC45 | Update another user's article | ACC (API) | B's token | PUT /api/articles/<A's slug> | 403; body unchanged in DB | Pass |
| TC46 | Delete another user's article | ACC (API) | B's token | DELETE /api/articles/<A's slug> | 403; row still exists | Pass |
| TC47 | Delete another user's comment | ACC (API) | B's token | DELETE A's comment | 403; comment still exists | Pass |
| TC48 | Create article without token | ACC (API) | none | POST /api/articles without Authorization | 401 | Pass |
| TC49 | Feed without token | ACC (API) | none | GET /api/articles/feed | 401 | Pass |
| TC50 | Malformed token | ACC (API) | none | GET /api/user with "Token abc.def.ghi" | 401 (not 500) | Fail (BUG-02) |
| TC51 | Forged JWT (wrong secret) | ACC (API) | User exists | GET /api/user with self-signed token | 401 (not 500) | Fail (BUG-02) |

## 6. Network failures (`e2e/tests/network.spec.ts`)

| ID | Title | Technique | Simulation | Steps | Expected result | Status (all 3 browsers) |
|---|---|---|---|---|---|---|
| TC52 | Login, server 500 | NET | POST /api/users/login → 500 | Log in | Error message shown; stays on login | Pass |
| TC53 | Login, connection lost | NET | login request aborted | Log in | App stays usable; error shown | Fail (BUG-14) |
| TC54 | Sign-up, connection lost | NET | POST /api/users aborted | Sign up | App stays usable; error shown | Fail (BUG-14) |
| TC55 | Publish, server 500 | NET | POST /api/articles → 500 | Publish | Error shown; draft kept; no row | Pass |
| TC56 | Publish, connection lost | NET | POST /api/articles aborted | Publish | Stays on editor with error | Fail (BUG-15) |
| TC57 | Delete, connection lost | NET | DELETE aborted | Delete Article → confirm | Article still exists; user not sent away | Fail (BUG-16) |
| TC58 | Home feed, server 500 | NET | GET /api/articles?… → 500 | Open home | Page renders with "Articles not available." | Pass |
| TC59 | Slow network double submit | NET | POST delayed 2 s | Click Publish twice | Only one request; one row | Fail (BUG-17) |
| TC60 | Comment, server 500 | NET | POST comments → 500 | Post a comment | Text kept; error shown | Fail (BUG-18) |
| TC61 | Settings, server 500 | NET | PUT /api/user → 500 | Update Settings | Error shown | Fail (BUG-19) |

**Total: 61 test cases** × 3 browsers = 183 executions.
