import { Page, expect } from '@playwright/test';
import { TestUser } from './api';

/**
 * UI helpers. The app uses React Router's HashRouter, so every page URL
 * starts with "/#/" (e.g. /#/login, /#/editor, /#/article/<slug>).
 */

export async function registerViaUI(page: Page, user: TestUser) {
  await page.goto('/#/register');
  await page.getByPlaceholder('Your Name').fill(user.username);
  await page.getByPlaceholder('Email').fill(user.email);
  await page.getByPlaceholder('Password').fill(user.password);
  await page.getByRole('button', { name: 'Sign up' }).click();
}

export async function loginViaUI(page: Page, email: string, password: string) {
  await page.goto('/#/login');
  await page.getByPlaceholder('Email').fill(email);
  await page.getByPlaceholder('Password').fill(password);
  await page.getByRole('button', { name: 'Login' }).click();
}

/**
 * Fast login: puts the same session object the app stores after a real login
 * into localStorage before the page loads (key "loggedUser").
 * Use this when login itself is not what the test is about.
 */
export async function loginWithToken(page: Page, user: TestUser, token: string) {
  const session = {
    headers: { Authorization: `Token ${token}` },
    isAuth: true,
    loggedUser: { username: user.username, email: user.email, bio: null, image: null, token },
  };
  await page.addInitScript((s) => {
    window.localStorage.setItem('loggedUser', JSON.stringify(s));
  }, session);
}

export async function expectLoggedInAs(page: Page, username: string) {
  await expect(page.locator('.navbar .dropdown-toggle')).toContainText(username);
  await expect(page.getByRole('link', { name: 'New Article' })).toBeVisible();
}

export async function expectLoggedOut(page: Page) {
  await expect(page.locator('.navbar').getByRole('link', { name: 'Login' })).toBeVisible();
  await expect(page.locator('.navbar').getByRole('link', { name: 'Sign up' })).toBeVisible();
}

export async function logoutViaUI(page: Page) {
  await page.locator('.navbar .dropdown-toggle').click();
  await page.getByRole('link', { name: 'Logout' }).click();
}

export async function fillEditor(
  page: Page,
  data: { title?: string; description?: string; body?: string; tags?: string },
) {
  if (data.title !== undefined) await page.getByPlaceholder('Article Title').fill(data.title);
  if (data.description !== undefined)
    await page.getByPlaceholder("What's this article about?").fill(data.description);
  if (data.body !== undefined) await page.getByPlaceholder('Write your article (in markdown)').fill(data.body);
  if (data.tags !== undefined) await page.getByPlaceholder('Enter tags').fill(data.tags);
}

/** Accept the next window.confirm() (used by delete article / delete comment). */
export function acceptNextDialog(page: Page) {
  page.once('dialog', (dialog) => dialog.accept());
}

/** Dismiss the next window.confirm(). */
export function dismissNextDialog(page: Page) {
  page.once('dialog', (dialog) => dialog.dismiss());
}

/**
 * Bypass testing (client side): strip the HTML5 validation attributes from
 * every field so the browser no longer blocks invalid input.
 */
export async function removeClientValidation(page: Page) {
  await page.evaluate(() => {
    document.querySelectorAll('input, textarea').forEach((el) => {
      el.removeAttribute('required');
      el.removeAttribute('minlength');
      el.removeAttribute('maxlength');
      el.removeAttribute('pattern');
      if (el instanceof HTMLInputElement && el.type === 'email') el.type = 'text';
    });
    document.querySelectorAll('form').forEach((f) => f.setAttribute('novalidate', ''));
  });
}

export async function readStoredSession(page: Page) {
  return page.evaluate(() => window.localStorage.getItem('loggedUser'));
}
