import { test, expect } from '@playwright/test';
import { apiRegister, newUser } from './helpers/api';
import { countUsersByEmail, findUserByEmail } from './helpers/db';
import {
  expectLoggedInAs,
  expectLoggedOut,
  loginViaUI,
  logoutViaUI,
  readStoredSession,
  registerViaUI,
} from './helpers/ui';

/**
 * Module: Registration & Authentication (end-to-end workflows)
 */
test.describe('Registration & Authentication', () => {
  test('TC01 new user can register and is logged in', async ({ page }) => {
    const user = newUser();
    await registerViaUI(page, user);

    await expect(page).toHaveURL(/#\/$/);
    await expectLoggedInAs(page, user.username);

    // Database: exactly one row, password stored hashed (bcrypt), not plain text
    const row = await findUserByEmail(user.email);
    expect(row).toBeTruthy();
    expect(row.username).toBe(user.username);
    expect(row.password).not.toBe(user.password);
    expect(row.password).toMatch(/^\$2[aby]\$/);

    // Session: JWT token saved in localStorage
    const session = JSON.parse((await readStoredSession(page)) || '{}');
    expect(session.isAuth).toBe(true);
    expect(session.loggedUser.token).toBeTruthy();
  });

  test('TC02 registering with an already used email is rejected', async ({ page, request }) => {
    const existing = newUser();
    await apiRegister(request, existing);

    await registerViaUI(page, { ...newUser(), email: existing.email });

    await expect(page.locator('.error-messages')).toContainText('Email already exists');
    await expect(page).toHaveURL(/#\/register/);
    expect(await countUsersByEmail(existing.email)).toBe(1);
  });

  test('TC03 registered user can log in with valid credentials', async ({ page, request }) => {
    const user = newUser();
    await apiRegister(request, user);

    await loginViaUI(page, user.email, user.password);

    await expect(page).toHaveURL(/#\/$/);
    await expectLoggedInAs(page, user.username);
  });

  test('TC04 login with a wrong password shows an error', async ({ page, request }) => {
    const user = newUser();
    await apiRegister(request, user);

    await loginViaUI(page, user.email, 'WrongPass99');

    await expect(page.locator('.error-messages')).toContainText('Wrong email/password combination');
    await expect(page).toHaveURL(/#\/login/);
    expect(await readStoredSession(page)).toBeNull();
  });

  test('TC05 login with an unregistered email shows an error', async ({ page }) => {
    await loginViaUI(page, `nobody_${Date.now()}@test.com`, 'Pass@12345');

    await expect(page.locator('.error-messages')).toContainText('Email not found');
    await expect(page).toHaveURL(/#\/login/);
  });

  test('TC06 logout ends the session and protected pages are no longer reachable', async ({ page, request }) => {
    const user = newUser();
    await apiRegister(request, user);
    await loginViaUI(page, user.email, user.password);
    await expectLoggedInAs(page, user.username);

    await logoutViaUI(page);

    await expectLoggedOut(page);
    expect(await readStoredSession(page)).toBeNull();

    await page.goto('/#/settings');
    await expect(page).toHaveURL(/#\/$/);
  });

  test('TC07 session survives a page reload', async ({ page, request }) => {
    const user = newUser();
    await apiRegister(request, user);
    await loginViaUI(page, user.email, user.password);
    await expectLoggedInAs(page, user.username);

    await page.reload();

    await expectLoggedInAs(page, user.username);
  });

  test('TC08 client-side validation blocks an empty login form (no request sent)', async ({ page }) => {
    let loginRequests = 0;
    page.on('request', (r) => {
      if (r.url().includes('/api/users/login')) loginRequests += 1;
    });

    await page.goto('/#/login');
    await page.getByRole('button', { name: 'Login' }).click();

    await expect(page.locator('input:invalid')).toHaveCount(2);
    await page.waitForTimeout(500);
    expect(loginRequests).toBe(0);
  });
});
