import pg from 'pg';

/**
 * Direct PostgreSQL access so tests can verify that UI/API actions really
 * changed the database. Defaults match backend/.env.example; override with
 * DB_USER / DB_PASSWORD / DB_NAME / DB_HOST / DB_PORT if yours differ.
 *
 * Tables are created by Sequelize, so names are quoted and capitalised:
 * "Users", "Articles", "Comments", "Tags", "TagList".
 */
const config = {
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'conduit_dev',
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 5432),
};

export async function query<T = any>(sql: string, params: unknown[] = []): Promise<T[]> {
  const client = new pg.Client(config);
  await client.connect();
  try {
    const res = await client.query(sql, params);
    return res.rows as T[];
  } finally {
    await client.end();
  }
}

export async function findUserByEmail(email: string) {
  const rows = await query('SELECT * FROM "Users" WHERE email = $1', [email]);
  return rows[0];
}

export async function countUsersByEmail(email: string) {
  const rows = await query<{ n: string }>('SELECT COUNT(*) AS n FROM "Users" WHERE email = $1', [email]);
  return Number(rows[0].n);
}

export async function findArticleByTitle(title: string) {
  const rows = await query(
    `SELECT a.*, u.username AS "authorUsername"
       FROM "Articles" a LEFT JOIN "Users" u ON u.id = a."userId"
      WHERE a.title = $1`,
    [title],
  );
  return rows[0];
}

export async function countArticlesByTitle(title: string) {
  const rows = await query<{ n: string }>('SELECT COUNT(*) AS n FROM "Articles" WHERE title = $1', [title]);
  return Number(rows[0].n);
}

export async function findArticleBySlug(slug: string) {
  const rows = await query('SELECT * FROM "Articles" WHERE slug = $1', [slug]);
  return rows[0];
}

export async function countArticlesBySlug(slug: string) {
  const rows = await query<{ n: string }>('SELECT COUNT(*) AS n FROM "Articles" WHERE slug = $1', [slug]);
  return Number(rows[0].n);
}

export async function tagsOfArticle(slug: string): Promise<string[]> {
  const rows = await query<{ tagName: string }>(
    `SELECT t."tagName" FROM "TagList" t JOIN "Articles" a ON a.id = t."articleId"
      WHERE a.slug = $1 ORDER BY t."tagName"`,
    [slug],
  );
  return rows.map((r) => r.tagName);
}

export async function findCommentByBody(body: string) {
  const rows = await query(
    `SELECT c.*, u.username AS "authorUsername"
       FROM "Comments" c LEFT JOIN "Users" u ON u.id = c."userId"
      WHERE c.body = $1`,
    [body],
  );
  return rows[0];
}
