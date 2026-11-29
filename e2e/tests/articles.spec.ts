import { test, expect } from '@playwright/test';
import { apiCreateArticle, apiRegister, newArticleData, newUser } from './helpers/api';
import {
  countArticlesBySlug,
  countArticlesByTitle,
  findArticleBySlug,
  findArticleByTitle,
  tagsOfArticle,
} from './helpers/db';
import { acceptNextDialog, dismissNextDialog, fillEditor, loginWithToken } from './helpers/ui';

/**
 * Module: Articles (create / read / update / delete with database checks)
 */
test.describe('Articles CRUD', () => {
  test('TC09 logged-in user can publish an article (saved to DB with author and tags)', async ({ page, request }) => {
    const user = newUser();
    const token = await apiRegister(request, user);
    await loginWithToken(page, user, token);
    const data = newArticleData();

    await page.goto('/#/editor');
    await fillEditor(page, {
      title: data.title,
      description: data.description,
      body: data.body,
      tags: 'testing playwright',
    });
    await page.getByRole('button', { name: 'Publish Article' }).click();

    await expect(page).toHaveURL(/#\/article\//);
    await expect(page.getByRole('heading', { level: 1, name: data.title })).toBeVisible();
    await expect(page.locator('.article-content')).toContainText(data.body);
    await expect(page.locator('.article-content .tag-list')).toContainText('testing');

    const row = await findArticleByTitle(data.title);
    expect(row).toBeTruthy();
    expect(row.description).toBe(data.description);
    expect(row.body).toBe(data.body);
    expect(row.authorUsername).toBe(user.username);
    expect(await tagsOfArticle(row.slug)).toEqual(['playwright', 'testing']);
  });

  test('TC10 published article is listed on the author profile', async ({ page, request }) => {
    const user = newUser();
    const token = await apiRegister(request, user);
    const article = await apiCreateArticle(request, token);

    await page.goto(`/#/profile/${user.username}`);

    await expect(page.locator('.article-preview h1')).toContainText([article.title]);
  });

  test('TC11 author can edit an article (DB updated, slug follows new title)', async ({ page, request }) => {
    const user = newUser();
    const token = await apiRegister(request, user);
    const article = await apiCreateArticle(request, token);
    await loginWithToken(page, user, token);

    await page.goto(`/#/article/${article.slug}`);
    await page.getByRole('link', { name: 'Edit Article' }).first().click();
    await expect(page).toHaveURL(new RegExp(`#/editor/${article.slug}`));

    const newTitle = `${article.title} edited`;
    await fillEditor(page, { title: newTitle, body: 'Updated body text' });
    await page.getByRole('button', { name: 'Update Article' }).click();

    await expect(page.getByRole('heading', { level: 1, name: newTitle })).toBeVisible();
    const row = await findArticleByTitle(newTitle);
    expect(row).toBeTruthy();
    expect(row.body).toBe('Updated body text');
    expect(await countArticlesByTitle(article.title)).toBe(0);
  });

  test('TC12 author can delete an article (row removed from DB)', async ({ page, request }) => {
    const user = newUser();
    const token = await apiRegister(request, user);
    const article = await apiCreateArticle(request, token);
    await loginWithToken(page, user, token);

    await page.goto(`/#/article/${article.slug}`);
    acceptNextDialog(page);
    await page.getByRole('button', { name: 'Delete Article' }).first().click();

    await expect(page).toHaveURL(/#\/$/);
    await expect.poll(() => countArticlesBySlug(article.slug)).toBe(0);
  });

  test('TC13 cancelling the delete confirmation keeps the article', async ({ page, request }) => {
    const user = newUser();
    const token = await apiRegister(request, user);
    const article = await apiCreateArticle(request, token);
    await loginWithToken(page, user, token);

    await page.goto(`/#/article/${article.slug}`);
    dismissNextDialog(page);
    await page.getByRole('button', { name: 'Delete Article' }).first().click();

    await page.waitForTimeout(500);
    await expect(page).toHaveURL(new RegExp(`#/article/${article.slug}`));
    expect(await findArticleBySlug(article.slug)).toBeTruthy();
  });

  test('TC14 publishing an article with a duplicate title is rejected', async ({ page, request }) => {
    const user = newUser();
    const token = await apiRegister(request, user);
    const existing = await apiCreateArticle(request, token);
    await loginWithToken(page, user, token);

    await page.goto('/#/editor');
    await fillEditor(page, { title: existing.title, description: 'd', body: 'b' });
    await page.getByRole('button', { name: 'Publish Article' }).click();

    await expect(page.locator('.error-messages')).toContainText('Title already exists');
    await expect(page).toHaveURL(/#\/editor/);
    expect(await countArticlesByTitle(existing.title)).toBe(1);
  });

  test('TC15 profile article list is paginated three per page', async ({ page, request }) => {
    const user = newUser();
    const token = await apiRegister(request, user);
    for (let i = 0; i < 4; i++) await apiCreateArticle(request, token, { tagList: [] });

    await page.goto(`/#/profile/${user.username}`);

    await expect(page.locator('.article-preview')).toHaveCount(3);
    const pages = page.locator('.pagination .page-link').filter({ hasText: /^\s*\d+\s*$/ });
    await expect(pages).toHaveCount(2);

    await pages.nth(1).click();
    await expect(page.locator('.article-preview')).toHaveCount(1);
  });

  test('TC16 page count matches the number of articles when articles have several tags', async ({ page, request }) => {
    // 3 articles = exactly one page, even if each article has 3 tags.
    const user = newUser();
    const token = await apiRegister(request, user);
    for (let i = 0; i < 3; i++) await apiCreateArticle(request, token, { tagList: ['alpha', 'beta', 'gamma'] });

    await page.goto(`/#/profile/${user.username}`);

    await expect(page.locator('.article-preview')).toHaveCount(3);
    await expect(page.locator('.pagination .page-link').filter({ hasText: /^\s*\d+\s*$/ })).toHaveCount(1);
  });

  test('TC17 all entered tags are saved, including short ones', async ({ page, request }) => {
    const user = newUser();
    const token = await apiRegister(request, user);
    await loginWithToken(page, user, token);
    const data = newArticleData();

    await page.goto('/#/editor');
    await fillEditor(page, { ...data, tags: 'ai ml testing' });
    await page.getByRole('button', { name: 'Publish Article' }).click();
    await expect(page).toHaveURL(/#\/article\//);

    const row = await findArticleByTitle(data.title);
    expect(await tagsOfArticle(row.slug)).toEqual(['ai', 'ml', 'testing']);
  });
});
