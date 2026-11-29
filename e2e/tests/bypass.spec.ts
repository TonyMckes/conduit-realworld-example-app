import { test, expect } from '@playwright/test';
import {
  API,
  apiCreateArticle,
  apiRegister,
  authHeader,
  newArticleData,
  newUser,
} from './helpers/api';
import { countArticlesBySlug, countUsersByEmail, findUserByEmail } from './helpers/db';
import { fillEditor, loginWithToken, removeClientValidation } from './helpers/ui';

/**
 * Client-side testing technique: BYPASS TESTING
 *
 * The browser enforces some rules (required fields, email format, minLength,
 * blocking blank comments). Bypass testing skips those rules in two ways:
 *   1. Bypass-UI  : remove the HTML validation attributes in the page, then submit.
 *   2. Bypass-API : send the request straight to the server, without the browser.
 * The server must still reject invalid data. If it accepts it, that is a bug.
 */

test.describe('Bypass testing: sign-up and login', () => {
  test('TC26 [Bypass-UI] sign-up with an invalid email format is rejected by the server', async ({ page }) => {
    const user = { ...newUser(), email: `not-an-email-${Date.now()}` };
    await page.goto('/#/register');
    await removeClientValidation(page);

    await page.getByPlaceholder('Your Name').fill(user.username);
    await page.getByPlaceholder('Email').fill(user.email);
    await page.getByPlaceholder('Password').fill(user.password);
    await page.getByRole('button', { name: 'Sign up' }).click();

    await expect(page.locator('.error-messages')).toBeVisible();
    expect(await countUsersByEmail(user.email)).toBe(0);
  });

  test('TC27 [Bypass-UI] sign-up with an empty username is rejected by the server', async ({ page }) => {
    const user = newUser();
    await page.goto('/#/register');
    await removeClientValidation(page);

    await page.getByPlaceholder('Email').fill(user.email);
    await page.getByPlaceholder('Password').fill(user.password);
    await page.getByRole('button', { name: 'Sign up' }).click();

    await expect(page.locator('.error-messages')).toContainText('A username is required');
    expect(await countUsersByEmail(user.email)).toBe(0);
  });

  test('TC28 [Bypass-UI] login with a password shorter than the 5-char minimum is rejected', async ({ page, request }) => {
    const user = newUser();
    await apiRegister(request, user);
    await page.goto('/#/login');
    await removeClientValidation(page);

    await page.getByPlaceholder('Email').fill(user.email);
    await page.getByPlaceholder('Password').fill('abc');
    await page.getByRole('button', { name: 'Login' }).click();

    await expect(page.locator('.error-messages')).toContainText('Wrong email/password combination');
  });

  test('TC29 [Bypass-API] registering a username that is already taken is rejected', async ({ request }) => {
    const first = newUser();
    await apiRegister(request, first);
    const second = { ...newUser(), username: first.username };

    const res = await request.post(`${API}/users`, { data: { user: second } });

    expect(res.status()).toBe(422);
    expect(await countUsersByEmail(second.email)).toBe(0);
  });

  test('TC30 [Bypass-API] registering with a 3-character password is rejected', async ({ request }) => {
    // The login form requires at least 5 characters, so sign-up must enforce the same rule,
    // otherwise the user can never log in through the UI.
    const user = { ...newUser(), password: 'abc' };

    const res = await request.post(`${API}/users`, { data: { user } });

    expect(res.status()).toBe(422);
    expect(await countUsersByEmail(user.email)).toBe(0);
  });

  test('TC31 [Bypass-API] request without the "user" wrapper gets a 422, not a server crash', async ({ request }) => {
    const user = newUser();

    const res = await request.post(`${API}/users`, { data: user });

    expect(res.status()).toBe(422);
  });
});

test.describe('Bypass testing: articles and comments', () => {
  test('TC32 [Bypass-UI] publishing an article with an empty title is rejected by the server', async ({ page, request }) => {
    const user = newUser();
    const token = await apiRegister(request, user);
    await loginWithToken(page, user, token);

    await page.goto('/#/editor');
    await removeClientValidation(page);
    await fillEditor(page, { description: 'has description', body: 'has body' });
    await page.getByRole('button', { name: 'Publish Article' }).click();

    await expect(page.locator('.error-messages')).toContainText('A title is required');
    await expect(page).toHaveURL(/#\/editor/);
  });

  test('TC33 [Bypass-API] a whitespace-only comment is rejected', async ({ request }) => {
    const token = await apiRegister(request, newUser());
    const article = await apiCreateArticle(request, token);

    const res = await request.post(`${API}/articles/${article.slug}/comments`, {
      headers: authHeader(token),
      data: { comment: { body: '     ' } },
    });

    expect(res.status()).toBe(422);
  });

  test('TC34 [Bypass-API] creating an article without a tagList (optional field) succeeds', async ({ request }) => {
    const token = await apiRegister(request, newUser());
    const { tagList, ...withoutTags } = newArticleData();

    const res = await request.post(`${API}/articles`, {
      headers: authHeader(token),
      data: { article: withoutTags },
    });

    expect(res.status()).toBe(201);
  });

  test('TC35 [Bypass-API] a 300-character title gets a validation error, not a server crash', async ({ request }) => {
    const token = await apiRegister(request, newUser());

    const res = await request.post(`${API}/articles`, {
      headers: authHeader(token),
      data: { article: newArticleData({ title: 'T'.repeat(300) }) },
    });

    expect(res.status()).toBe(422);
  });

  test("TC36 [Bypass-API] renaming an article to another article's title is rejected", async ({ request }) => {
    const token = await apiRegister(request, newUser());
    const first = await apiCreateArticle(request, token);
    const second = await apiCreateArticle(request, token);

    const res = await request.put(`${API}/articles/${second.slug}`, {
      headers: authHeader(token),
      data: { article: { title: first.title } },
    });

    expect(res.status()).toBe(422);
    expect(await countArticlesBySlug(first.slug)).toBe(1);
  });

  test('TC37 [Bypass-UI] HTML/script in the article body is not executed', async ({ page, request }) => {
    const user = newUser();
    const token = await apiRegister(request, user);
    const article = await apiCreateArticle(request, token, {
      body: 'Hello <img src="x" onerror="window.__xss = true"> <script>window.__xss = true</script>',
    });

    await page.goto(`/#/article/${article.slug}`);
    await expect(page.locator('.article-content')).toContainText('Hello');
    await page.waitForTimeout(500);

    expect(await page.evaluate(() => (window as any).__xss)).toBeUndefined();
  });
});

test.describe('Bypass testing: settings', () => {
  test("TC38 [Bypass-API] changing email to another user's email is rejected", async ({ request }) => {
    const owner = newUser('owner');
    await apiRegister(request, owner);
    const attacker = newUser('attacker');
    const token = await apiRegister(request, attacker);

    const res = await request.put(`${API}/user`, {
      headers: authHeader(token),
      data: { user: { email: owner.email, password: attacker.password } },
    });

    expect(res.status()).toBe(422);
    expect(await countUsersByEmail(owner.email)).toBe(1);
  });

  test('TC39 [Bypass-UI] settings: an invalid email format is rejected by the server', async ({ page, request }) => {
    const user = newUser();
    const token = await apiRegister(request, user);
    await loginWithToken(page, user, token);

    await page.goto('/#/settings');
    await removeClientValidation(page);
    await page.getByPlaceholder('Email').fill('not-an-email');
    await page.getByPlaceholder('Password').fill(user.password);
    const saved = page.waitForResponse((r) => r.url().endsWith('/api/user') && r.request().method() === 'PUT');
    await page.getByRole('button', { name: 'Update Settings' }).click();

    expect((await saved).status()).toBe(422);
    expect((await findUserByEmail(user.email))?.email).toBe(user.email);
  });
});
