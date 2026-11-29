import { test, expect } from '@playwright/test';
import {
  API,
  apiAddComment,
  apiCreateArticle,
  apiGetArticle,
  apiLogin,
  apiRegister,
  authHeader,
  newUser,
} from './helpers/api';
import { findCommentByBody, findUserByEmail } from './helpers/db';
import { acceptNextDialog, loginWithToken } from './helpers/ui';

/**
 * Module: Comments, Favorites, Follow and Profile settings
 */
test.describe('Comments', () => {
  test('TC18 logged-in user can post a comment (saved to DB)', async ({ page, request }) => {
    const author = newUser('author');
    const authorToken = await apiRegister(request, author);
    const article = await apiCreateArticle(request, authorToken);
    const reader = newUser('reader');
    const readerToken = await apiRegister(request, reader);
    await loginWithToken(page, reader, readerToken);

    const text = `Nice article ${Date.now()}`;
    await page.goto(`/#/article/${article.slug}`);
    await page.getByPlaceholder('Write a comment...').fill(text);
    await page.getByRole('button', { name: 'Post Comment' }).click();

    const card = page.locator('.card', { hasText: text });
    await expect(card).toBeVisible();
    await expect(card.locator('.comment-author').last()).toHaveText(reader.username);

    const row = await findCommentByBody(text);
    expect(row).toBeTruthy();
    expect(row.authorUsername).toBe(reader.username);
  });

  test('TC19 user can delete their own comment (row removed from DB)', async ({ page, request }) => {
    const user = newUser();
    const token = await apiRegister(request, user);
    const article = await apiCreateArticle(request, token);
    const text = `Delete me ${Date.now()}`;
    await apiAddComment(request, token, article.slug, text);
    await loginWithToken(page, user, token);

    await page.goto(`/#/article/${article.slug}`);
    const card = page.locator('.card', { hasText: text });
    await expect(card).toBeVisible();
    acceptNextDialog(page);
    await card.locator('button').click();

    await expect(card).toHaveCount(0);
    await expect.poll(() => findCommentByBody(text)).toBeUndefined();
  });

  test("TC20 delete button is not shown on other users' comments", async ({ page, request }) => {
    const author = newUser('author');
    const authorToken = await apiRegister(request, author);
    const article = await apiCreateArticle(request, authorToken);
    const text = `Author comment ${Date.now()}`;
    await apiAddComment(request, authorToken, article.slug, text);

    const other = newUser('other');
    const otherToken = await apiRegister(request, other);
    await loginWithToken(page, other, otherToken);

    await page.goto(`/#/article/${article.slug}`);
    const card = page.locator('.card', { hasText: text });
    await expect(card).toBeVisible();
    await expect(card.locator('button')).toHaveCount(0);
  });
});

test.describe('Favorites & Follow', () => {
  test('TC21 user can favorite an article (count and favorites list updated)', async ({ page, request }) => {
    const author = newUser('author');
    const article = await apiCreateArticle(request, await apiRegister(request, author));
    const reader = newUser('reader');
    const readerToken = await apiRegister(request, reader);
    await loginWithToken(page, reader, readerToken);

    await page.goto(`/#/article/${article.slug}`);
    const fav = page.getByRole('button', { name: /Favorite/ }).first();
    await expect(fav).toContainText('( 0 )');
    await fav.click();
    await expect(fav).toContainText('( 1 )');

    const saved = await (await apiGetArticle(request, article.slug, readerToken)).json();
    expect(saved.article.favorited).toBe(true);
    expect(saved.article.favoritesCount).toBe(1);

    await page.goto(`/#/profile/${reader.username}/favorites`);
    await expect(page.locator('.article-preview h1')).toContainText([article.title]);
  });

  test('TC22 user can unfavorite an article', async ({ page, request }) => {
    const author = newUser('author');
    const article = await apiCreateArticle(request, await apiRegister(request, author));
    const reader = newUser('reader');
    const readerToken = await apiRegister(request, reader);
    await request.post(`${API}/articles/${article.slug}/favorite`, { headers: authHeader(readerToken) });
    await loginWithToken(page, reader, readerToken);

    await page.goto(`/#/article/${article.slug}`);
    const fav = page.getByRole('button', { name: /Favorite/ }).first();
    await expect(fav).toContainText('( 1 )');
    await fav.click();
    await expect(fav).toContainText('( 0 )');

    const saved = await (await apiGetArticle(request, article.slug, readerToken)).json();
    expect(saved.article.favorited).toBe(false);
  });

  test("TC23 following an author shows their articles in 'Your Feed'", async ({ page, request }) => {
    const author = newUser('author');
    const article = await apiCreateArticle(request, await apiRegister(request, author));
    const reader = newUser('reader');
    const readerToken = await apiRegister(request, reader);
    await loginWithToken(page, reader, readerToken);

    await page.goto(`/#/article/${article.slug}`);
    const follow = page.getByRole('button', { name: new RegExp(`Follow ${author.username}`) }).first();
    await follow.click();
    await expect(page.getByRole('button', { name: new RegExp(`Unfollow ${author.username}`) }).first()).toBeVisible();

    const profile = await (
      await request.get(`${API}/profiles/${author.username}`, { headers: authHeader(readerToken) })
    ).json();
    expect(profile.profile.following).toBe(true);

    await page.goto('/#/');
    await page.getByRole('button', { name: 'Your Feed' }).click();
    await expect(page.locator('.article-preview h1')).toContainText([article.title]);
  });
});

test.describe('Profile settings', () => {
  test('TC24 user can update their bio in Settings (DB and profile updated)', async ({ page, request }) => {
    const user = newUser();
    const token = await apiRegister(request, user);
    await loginWithToken(page, user, token);
    const bio = `I test software ${Date.now()}`;

    await page.goto('/#/settings');
    await page.getByPlaceholder('Short bio about you').fill(bio);
    const saved = page.waitForResponse((r) => r.url().endsWith('/api/user') && r.request().method() === 'PUT');
    await page.getByRole('button', { name: 'Update Settings' }).click();
    expect((await saved).status()).toBe(200);

    expect((await findUserByEmail(user.email)).bio).toBe(bio);
    await page.goto(`/#/profile/${user.username}`);
    await expect(page.locator('.user-info')).toContainText(bio);
  });

  test('TC25 updating only the bio keeps the existing password working', async ({ page, request }) => {
    const user = newUser();
    const token = await apiRegister(request, user);
    await loginWithToken(page, user, token);

    await page.goto('/#/settings');
    await page.getByPlaceholder('Short bio about you').fill('Only changing my bio');
    const saved = page.waitForResponse((r) => r.url().endsWith('/api/user') && r.request().method() === 'PUT');
    await page.getByRole('button', { name: 'Update Settings' }).click();
    await saved;

    // Password field was left empty, so the old password must still work.
    const login = await apiLogin(request, user.email, user.password);
    expect(login.status()).toBe(200);
  });
});
