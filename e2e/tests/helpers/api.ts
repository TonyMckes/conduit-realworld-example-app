import { APIRequestContext, expect } from '@playwright/test';
import crypto from 'crypto';

/** Backend REST API base URL (Express on port 3001). */
export const API = process.env.API_URL || 'http://localhost:3001/api';

export type TestUser = { username: string; email: string; password: string };
export type Article = {
  slug: string;
  title: string;
  description: string;
  body: string;
  tagList: string[];
};

let counter = 0;
/** Unique suffix so every test works on its own fresh data. */
export function uid(): string {
  counter += 1;
  return `${Date.now().toString(36)}${counter}${Math.floor(Math.random() * 1e4)}`;
}

export function newUser(prefix = 'user'): TestUser {
  const id = `${prefix}${uid()}`;
  return { username: id, email: `${id}@test.com`, password: 'Pass@12345' };
}

export function newArticleData(overrides: Partial<Article> = {}) {
  const id = uid();
  return {
    title: `Test Article ${id}`,
    description: `Description ${id}`,
    body: `Body of the test article ${id}`,
    tagList: ['testing', 'playwright'],
    ...overrides,
  };
}

export const authHeader = (token: string) => ({ Authorization: `Token ${token}` });

/** Registers a user through the API and returns the JWT token. */
export async function apiRegister(request: APIRequestContext, user: TestUser): Promise<string> {
  const res = await request.post(`${API}/users`, { data: { user } });
  expect(res.status(), 'registration should succeed').toBe(201);
  return (await res.json()).user.token;
}

export async function apiLogin(request: APIRequestContext, email: string, password: string) {
  return request.post(`${API}/users/login`, { data: { user: { email, password } } });
}

/** Creates an article through the API and returns it. */
export async function apiCreateArticle(
  request: APIRequestContext,
  token: string,
  overrides: Partial<Article> = {},
): Promise<Article> {
  const res = await request.post(`${API}/articles`, {
    headers: authHeader(token),
    data: { article: newArticleData(overrides) },
  });
  expect(res.status(), 'article creation should succeed').toBe(201);
  return (await res.json()).article;
}

export async function apiGetArticle(request: APIRequestContext, slug: string, token?: string) {
  return request.get(`${API}/articles/${slug}`, { headers: token ? authHeader(token) : {} });
}

export async function apiAddComment(
  request: APIRequestContext,
  token: string,
  slug: string,
  body: string,
): Promise<{ id: number; body: string }> {
  const res = await request.post(`${API}/articles/${slug}/comments`, {
    headers: authHeader(token),
    data: { comment: { body } },
  });
  expect(res.status(), 'comment creation should succeed').toBe(201);
  return (await res.json()).comment;
}

/** Builds a JWT signed with the WRONG secret, to test forged tokens. */
export function forgedToken(username: string, email: string): string {
  const b64 = (obj: object) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const header = b64({ alg: 'HS256', typ: 'JWT' });
  const payload = b64({ username, email, iat: Math.floor(Date.now() / 1000) });
  const signature = crypto
    .createHmac('sha256', 'not-the-real-secret')
    .update(`${header}.${payload}`)
    .digest('base64url');
  return `${header}.${payload}.${signature}`;
}
