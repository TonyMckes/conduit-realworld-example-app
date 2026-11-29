import { test, expect, Page, Route } from '@playwright/test';
import { apiCreateArticle, apiRegister, newArticleData, newUser } from './helpers/api';
import { countArticlesByTitle, findArticleBySlug } from './helpers/db';
import { acceptNextDialog, fillEditor, loginViaUI, loginWithToken } from './helpers/ui';

/**
 * Module: Network failures (simulated with Playwright request interception)
 *
 *  - route.fulfill({ status: 500 }) : the server answers with an error
 *  - route.abort('failed')          : the connection drops, no response at all
 *  - delayed route.continue()       : a slow network
 *
 * The frontend calls the API with relative URLs, so requests go to
 * http://localhost:3000/api/... (Vite proxies them to port 3001).
 */
const serverError = (route: Route) =>
  route.fulfill({
    status: 500,
    contentType: 'application/json',
    body: JSON.stringify({ errors: { body: ['Internal server error'] } }),
  });

/** Intercept one API path for one HTTP method only; everything else passes through. */
async function interceptApi(page: Page, path: RegExp, method: string, handler: (route: Route) => Promise<void>) {
  await page.route(path, async (route) => {
    if (route.request().method() === method) return handler(route);
    return route.continue();
  });
}

test.describe('Network failures: authentication', () => {
  test('TC52 login when the server returns 500 shows an error message', async ({ page, request }) => {
    const user = newUser();
    await apiRegister(request, user);
    await interceptApi(page, /\/api\/users\/login$/, 'POST', serverError);

    await loginViaUI(page, user.email, user.password);

    await expect(page.locator('.error-messages')).toContainText('Internal server error');
    await expect(page).toHaveURL(/#\/login/);
  });

  test('TC53 login when the network connection fails shows an error (app does not crash)', async ({ page, request }) => {
    const user = newUser();
    await apiRegister(request, user);
    await interceptApi(page, /\/api\/users\/login$/, 'POST', (r) => r.abort('failed'));

    await loginViaUI(page, user.email, user.password);

    await expect(page.locator('.navbar')).toBeVisible();
    await expect(page.locator('.error-messages')).toBeVisible();
  });

  test('TC54 sign-up when the network connection fails shows an error (app does not crash)', async ({ page }) => {
    await interceptApi(page, /\/api\/users$/, 'POST', (r) => r.abort('failed'));
    const user = newUser();

    await page.goto('/#/register');
    await page.getByPlaceholder('Your Name').fill(user.username);
    await page.getByPlaceholder('Email').fill(user.email);
    await page.getByPlaceholder('Password').fill(user.password);
    await page.getByRole('button', { name: 'Sign up' }).click();

    await expect(page.locator('.navbar')).toBeVisible();
    await expect(page.locator('.error-messages')).toBeVisible();
  });
});

test.describe('Network failures: articles', () => {
  test('TC55 publishing when the server returns 500 shows an error and keeps the draft', async ({ page, request }) => {
    const user = newUser();
    await loginWithToken(page, user, await apiRegister(request, user));
    const data = newArticleData();

    await page.goto('/#/editor');
    await fillEditor(page, data);
    await interceptApi(page, /\/api\/articles$/, 'POST', serverError);
    await page.getByRole('button', { name: 'Publish Article' }).click();

    await expect(page.locator('.error-messages')).toContainText('Internal server error');
    await expect(page.getByPlaceholder('Article Title')).toHaveValue(data.title);
    expect(await countArticlesByTitle(data.title)).toBe(0);
  });

  test('TC56 publishing when the network connection fails keeps the user on the editor with an error', async ({ page, request }) => {
    const user = newUser();
    await loginWithToken(page, user, await apiRegister(request, user));
    const data = newArticleData();

    await page.goto('/#/editor');
    await fillEditor(page, data);
    await interceptApi(page, /\/api\/articles$/, 'POST', (r) => r.abort('failed'));
    await page.getByRole('button', { name: 'Publish Article' }).click();

    await page.waitForTimeout(1500);
    await expect(page).toHaveURL(/#\/editor/);
    await expect(page.locator('.error-messages')).toBeVisible();
  });

  test('TC57 deleting when the network connection fails does not pretend the article was deleted', async ({ page, request }) => {
    const user = newUser();
    const token = await apiRegister(request, user);
    const article = await apiCreateArticle(request, token);
    await loginWithToken(page, user, token);

    await page.goto(`/#/article/${article.slug}`);
    await interceptApi(page, /\/api\/articles\/[^/]+\/?$/, 'DELETE', (r) => r.abort('failed'));
    acceptNextDialog(page);
    await page.getByRole('button', { name: 'Delete Article' }).first().click();

    await page.waitForTimeout(1500);
    expect(await findArticleBySlug(article.slug)).toBeTruthy();
    await expect(page).toHaveURL(new RegExp(`#/article/${article.slug}`));
  });

  test('TC58 home feed failing to load (500) shows a message instead of crashing', async ({ page }) => {
    await interceptApi(page, /\/api\/articles\?/, 'GET', serverError);

    await page.goto('/#/');

    await expect(page.locator('.navbar')).toBeVisible();
    await expect(page.getByText('Articles not available.')).toBeVisible();
  });

  test('TC59 slow network: double-clicking Publish sends only one request', async ({ page, request }) => {
    const user = newUser();
    await loginWithToken(page, user, await apiRegister(request, user));
    const data = newArticleData();
    let posts = 0;

    await page.goto('/#/editor');
    await fillEditor(page, data);
    await interceptApi(page, /\/api\/articles$/, 'POST', async (r) => {
      posts += 1;
      await new Promise((resolve) => setTimeout(resolve, 2000));
      await r.continue();
    });
    const publish = page.getByRole('button', { name: 'Publish Article' });
    await publish.click();
    await publish.click({ timeout: 1000 }).catch(() => {
      /* button may already be gone or disabled, which is fine */
    });

    await page.waitForTimeout(3000);
    expect(posts).toBe(1);
    expect(await countArticlesByTitle(data.title)).toBe(1);
  });
});

test.describe('Network failures: comments and settings', () => {
  test('TC60 posting a comment when the server returns 500 keeps the text and shows an error', async ({ page, request }) => {
    const user = newUser();
    const token = await apiRegister(request, user);
    const article = await apiCreateArticle(request, token);
    await loginWithToken(page, user, token);
    const text = `Comment that fails ${Date.now()}`;

    await page.goto(`/#/article/${article.slug}`);
    await interceptApi(page, /\/api\/articles\/[^/]+\/comments$/, 'POST', serverError);
    await page.getByPlaceholder('Write a comment...').fill(text);
    await page.getByRole('button', { name: 'Post Comment' }).click();

    await page.waitForTimeout(1000);
    await expect(page.getByPlaceholder('Write a comment...')).toHaveValue(text);
    await expect(page.locator('.error-messages')).toBeVisible();
  });

  test('TC61 saving settings when the server returns 500 shows an error', async ({ page, request }) => {
    const user = newUser();
    await loginWithToken(page, user, await apiRegister(request, user));

    await page.goto('/#/settings');
    await interceptApi(page, /\/api\/user$/, 'PUT', serverError);
    await page.getByPlaceholder('Short bio about you').fill('This save will fail');
    await page.getByRole('button', { name: 'Update Settings' }).click();

    await expect(page.locator('.error-messages')).toBeVisible();
  });
});
