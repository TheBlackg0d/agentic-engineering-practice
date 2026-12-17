process.env.NODE_ENV = 'test';

const request = require('supertest');
const app = require('../src/app');
const { db } = require('../src/db/connection');
const { createSchema } = require('../src/db/schema');

beforeAll(() => {
  createSchema(db);
});

beforeEach(() => {
  db.exec('DELETE FROM task_tags; DELETE FROM comments; DELETE FROM tasks; DELETE FROM projects; DELETE FROM users; DELETE FROM tags;');
  db.prepare('INSERT INTO tasks (id, title) VALUES (1, ?)').run('Taggable task');
});

describe('GET /tags', () => {
  test('returns an empty list when there are no tags', async () => {
    const res = await request(app).get('/tags');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('returns all tags sorted by name', async () => {
    db.prepare('INSERT INTO tags (name) VALUES (?)').run('urgent');
    db.prepare('INSERT INTO tags (name) VALUES (?)').run('backend');
    const res = await request(app).get('/tags');
    expect(res.status).toBe(200);
    expect(res.body.map((t) => t.name)).toEqual(['backend', 'urgent']);
  });
});

describe('POST /tags', () => {
  test('creates a tag and returns it', async () => {
    const res = await request(app).post('/tags').send({ name: 'frontend' });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.name).toBe('frontend');
  });

  test('stores the tag name in lowercase without surrounding spaces', async () => {
    const res = await request(app).post('/tags').send({ name: '  Bug Fix  ' });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('bug fix');
  });

  test('rejects a tag without a name', async () => {
    const res = await request(app).post('/tags').send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('name is required');
  });

  test('rejects a tag that already exists', async () => {
    await request(app).post('/tags').send({ name: 'urgent' });
    const res = await request(app).post('/tags').send({ name: 'URGENT' });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('tag already exists');
  });
});

describe('POST /tasks/:id/tags', () => {
  beforeEach(() => {
    db.prepare('INSERT INTO tags (id, name) VALUES (1, ?)').run('urgent');
  });

  test('applies a tag to a task', async () => {
    const res = await request(app).post('/tasks/1/tags').send({ tag_id: 1 });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ task_id: 1, tag_id: 1 });
  });

  test('returns 404 when the task does not exist', async () => {
    const res = await request(app).post('/tasks/999/tags').send({ tag_id: 1 });
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Task not found');
  });

  test('rejects a request without a tag', async () => {
    const res = await request(app).post('/tasks/1/tags').send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('tag_id or name is required');
  });

  test('rejects a request with a blank tag name', async () => {
    const res = await request(app).post('/tasks/1/tags').send({ name: '   ' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('tag_id or name is required');
  });

  test('applies an existing tag by name', async () => {
    const res = await request(app).post('/tasks/1/tags').send({ name: 'urgent' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ task_id: 1, tag_id: 1 });
  });

  test('reuses an existing tag when the name differs only in case and spacing', async () => {
    const res = await request(app).post('/tasks/1/tags').send({ name: '  Urgent ' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ task_id: 1, tag_id: 1 });
    const tags = await request(app).get('/tags');
    expect(tags.body).toHaveLength(1);
  });

  test('creates the tag when the name is new', async () => {
    const res = await request(app).post('/tasks/1/tags').send({ name: 'Hotfix' });
    expect(res.status).toBe(201);
    expect(res.body.task_id).toBe(1);
    const tags = await request(app).get('/tags');
    const hotfix = tags.body.find((t) => t.name === 'hotfix');
    expect(hotfix).toBeDefined();
    expect(res.body.tag_id).toBe(hotfix.id);
  });

  test('rejects applying the same tag twice by name', async () => {
    await request(app).post('/tasks/1/tags').send({ name: 'urgent' });
    const res = await request(app).post('/tasks/1/tags').send({ name: 'urgent' });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('tag already applied to this task');
  });

  test('does not create a tag when the task does not exist', async () => {
    const res = await request(app).post('/tasks/999/tags').send({ name: 'orphan' });
    expect(res.status).toBe(404);
    const tags = await request(app).get('/tags');
    expect(tags.body.map((t) => t.name)).not.toContain('orphan');
  });

  test('uses tag_id when both tag_id and name are sent', async () => {
    const res = await request(app).post('/tasks/1/tags').send({ tag_id: 1, name: 'other' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ task_id: 1, tag_id: 1 });
    const tags = await request(app).get('/tags');
    expect(tags.body.map((t) => t.name)).toEqual(['urgent']);
  });

  test('returns 404 when the tag does not exist', async () => {
    const res = await request(app).post('/tasks/1/tags').send({ tag_id: 999 });
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Tag not found');
  });

  test('rejects applying the same tag twice', async () => {
    await request(app).post('/tasks/1/tags').send({ tag_id: 1 });
    const res = await request(app).post('/tasks/1/tags').send({ tag_id: 1 });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('tag already applied to this task');
  });
});

describe('DELETE /tasks/:id/tags/:tagId', () => {
  beforeEach(() => {
    db.prepare('INSERT INTO tags (id, name) VALUES (1, ?)').run('urgent');
  });

  test('removes a tag from a task', async () => {
    db.prepare('INSERT INTO task_tags (task_id, tag_id) VALUES (1, 1)').run();
    const res = await request(app).delete('/tasks/1/tags/1');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ deleted: true });
    const detail = await request(app).get('/tasks/1');
    expect(detail.body.tags).toEqual([]);
  });

  test('returns 404 when the tag is not applied to the task', async () => {
    const res = await request(app).delete('/tasks/1/tags/1');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Tag not applied to this task');
  });

  test('returns 404 when the task does not exist', async () => {
    const res = await request(app).delete('/tasks/999/tags/1');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Tag not applied to this task');
  });
});
