import { test, expect } from '@playwright/test';
import {
  API,
  apiAddComment,
  apiCreateArticle,
  apiRegister,
  authHeader,
  forgedToken,
  newArticleData,
  newUser,
} from './helpers/api';
import { findArticleBySlug, findCommentByBody } from './helpers/db';
import { loginWithToken } from './helpers/ui';

/**
 * Module: Unauthorized access (UI route guards + API authorization)
 */
test.describe('Unauthorized access: UI', () => {
  test('TC40 logged-out user opening the editor is redirected to home', async ({ page }) => {
    await page.goto('/#/editor');
    await expect(page).toHaveURL(/#\/$/);
    await expect(page.getByPlaceholder('Article Title')).toHaveCount(0);
  });

  test('TC41 logged-out user opening settings is redirected to home', async ({ page }) => {
    await page.goto('/#/settings');
    await expect(page).toHaveURL(/#\/$/);
    await expect(page.getByRole('button', { name: 'Update Settings' })).toHaveCount(0);
  });

  test('TC42 logged-out user sees no comment form, only a sign-in prompt', async ({ page, request }) => {
    const article = await apiCreateArticle(request, await apiRegister(request, newUser()));

    await page.goto(`/#/article/${article.slug}`);

    await expect(page.getByPlaceholder('Write a comment...')).toHaveCount(0);
    await expect(page.getByText('to add comments on this article')).toBeVisible();
  });

  test("TC43 a user cannot open the editor for another user's article", async ({ page, request }) => {
    const owner = newUser('owner');
    const article = await apiCreateArticle(request, await apiRegister(request, owner));
    const intruder = newUser('intruder');
    await loginWithToken(page, intruder, await apiRegister(request, intruder));

    await page.goto(`/#/editor/${article.slug}`);

    await expect(page).toHaveURL(/#\/$/);
  });

  test("TC44 edit/delete buttons are hidden on another user's article", async ({ page, request }) => {
    const owner = newUser('owner');
    const article = await apiCreateArticle(request, await apiRegister(request, owner));
    const other = newUser('other');
    await loginWithToken(page, other, await apiRegister(request, other));

    await page.goto(`/#/article/${article.slug}`);

    await expect(page.getByRole('heading', { level: 1, name: article.title })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Delete Article' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Edit Article' })).toHaveCount(0);
  });
});

test.describe('Unauthorized access: API', () => {
  test("TC45 updating another user's article returns 403 and the DB is unchanged", async ({ request }) => {
    const article = await apiCreateArticle(request, await apiRegister(request, newUser('owner')));
    const intruderToken = await apiRegister(request, newUser('intruder'));

    const res = await request.put(`${API}/articles/${article.slug}`, {
      headers: authHeader(intruderToken),
      data: { article: { body: 'hacked' } },
    });

    expect(res.status()).toBe(403);
    expect((await findArticleBySlug(article.slug)).body).toBe(article.body);
  });

  test("TC46 deleting another user's article returns 403 and the row stays", async ({ request }) => {
    const article = await apiCreateArticle(request, await apiRegister(request, newUser('owner')));
    const intruderToken = await apiRegister(request, newUser('intruder'));

    const res = await request.delete(`${API}/articles/${article.slug}`, { headers: authHeader(intruderToken) });

    expect(res.status()).toBe(403);
    expect(await findArticleBySlug(article.slug)).toBeTruthy();
  });

  test("TC47 deleting another user's comment returns 403 and the comment stays", async ({ request }) => {
    const ownerToken = await apiRegister(request, newUser('owner'));
    const article = await apiCreateArticle(request, ownerToken);
    const text = `Owner comment ${Date.now()}`;
    const comment = await apiAddComment(request, ownerToken, article.slug, text);
    const intruderToken = await apiRegister(request, newUser('intruder'));

    const res = await request.delete(`${API}/articles/${article.slug}/comments/${comment.id}`, {
      headers: authHeader(intruderToken),
    });

    expect(res.status()).toBe(403);
    expect(await findCommentByBody(text)).toBeTruthy();
  });

  test('TC48 creating an article without a token returns 401', async ({ request }) => {
    const res = await request.post(`${API}/articles`, { data: { article: newArticleData() } });
    expect(res.status()).toBe(401);
  });

  test('TC49 reading the personal feed without a token returns 401', async ({ request }) => {
    const res = await request.get(`${API}/articles/feed`);
    expect(res.status()).toBe(401);
  });

  test('TC50 a malformed token returns 401, not a server error', async ({ request }) => {
    const res = await request.get(`${API}/user`, { headers: { Authorization: 'Token abc.def.ghi' } });
    expect(res.status()).toBe(401);
  });

  test('TC51 a token signed with the wrong secret (forged JWT) returns 401', async ({ request }) => {
    const victim = newUser('victim');
    await apiRegister(request, victim);

    const res = await request.get(`${API}/user`, {
      headers: { Authorization: `Token ${forgedToken(victim.username, victim.email)}` },
    });

    expect(res.status()).toBe(401);
  });
});
