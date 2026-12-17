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
  db.prepare('INSERT INTO users (id, name, email) VALUES (1, ?, ?)').run('Test User', 'test@example.com');
  db.prepare('INSERT INTO projects (id, name) VALUES (1, ?)').run('Test Project');
});

describe('GET /tasks', () => {
  test('returns empty array when no tasks', async () => {
    const res = await request(app).get('/tasks');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('returns all tasks', async () => {
    db.prepare("INSERT INTO tasks (title, status) VALUES ('Task A', 'active')").run();
    db.prepare("INSERT INTO tasks (title, status) VALUES ('Task B', 'completed')").run();
    const res = await request(app).get('/tasks');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
  });

  test('filters by ?status=active', async () => {
    db.prepare("INSERT INTO tasks (title, status) VALUES ('Active Task', 'active')").run();
    db.prepare("INSERT INTO tasks (title, status) VALUES ('Done Task', 'completed')").run();
    const res = await request(app).get('/tasks?status=active');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].title).toBe('Active Task');
  });

  test('filters by ?status=completed', async () => {
    db.prepare("INSERT INTO tasks (title, status) VALUES ('Active Task', 'active')").run();
    db.prepare("INSERT INTO tasks (title, status) VALUES ('Done Task', 'completed')").run();
    const res = await request(app).get('/tasks?status=completed');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].title).toBe('Done Task');
  });

  test('returns 400 for invalid status value', async () => {
    const res = await request(app).get('/tasks?status=invalid');
    expect(res.status).toBe(400);
  });
});

describe('GET /tasks?tag=', () => {
  beforeEach(() => {
    db.prepare("INSERT INTO tasks (id, title, status) VALUES (1, 'Fix login', 'active')").run();
    db.prepare("INSERT INTO tasks (id, title, status) VALUES (2, 'Write docs', 'active')").run();
    db.prepare("INSERT INTO tasks (id, title, status) VALUES (3, 'Old bug', 'completed')").run();
    db.prepare("INSERT INTO tags (id, name) VALUES (1, 'urgent'), (2, 'backend'), (3, 'docs')").run();
    // Task 1: urgent + backend. Task 2: docs. Task 3: urgent.
    db.prepare('INSERT INTO task_tags (task_id, tag_id) VALUES (1, 1), (1, 2), (2, 3), (3, 1)').run();
  });

  const titles = (res) => res.body.map((t) => t.title).sort();

  test('returns only tasks with the given tag', async () => {
    const res = await request(app).get('/tasks?tag=urgent');
    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(['Fix login', 'Old bug']);
  });

  test('matches the tag name regardless of case', async () => {
    const res = await request(app).get('/tasks?tag=URGENT');
    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(['Fix login', 'Old bug']);
  });

  test('returns only tasks that have every tag in a comma-separated list', async () => {
    const res = await request(app).get('/tasks?tag=urgent,backend');
    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(['Fix login']);
  });

  test('returns only tasks that have every tag when the parameter is repeated', async () => {
    const res = await request(app).get('/tasks?tag=urgent&tag=backend');
    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(['Fix login']);
  });

  test('returns an empty list for a tag that does not exist', async () => {
    const res = await request(app).get('/tasks?tag=nope');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('ignores an empty tag filter', async () => {
    const res = await request(app).get('/tasks?tag=');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(3);
  });

  test('includes each task\'s tags in the list', async () => {
    const res = await request(app).get('/tasks');
    expect(res.status).toBe(200);
    const byTitle = Object.fromEntries(res.body.map((t) => [t.title, t.tags.map((tag) => tag.name).sort()]));
    expect(byTitle).toEqual({
      'Fix login': ['backend', 'urgent'],
      'Write docs': ['docs'],
      'Old bug': ['urgent']
    });
    expect(res.body[0].tags[0]).toEqual({ id: expect.any(Number), name: expect.any(String) });
  });

  test('shows an empty tag list for an untagged task', async () => {
    db.prepare("INSERT INTO tasks (id, title) VALUES (4, 'Untagged')").run();
    const res = await request(app).get('/tasks');
    const untagged = res.body.find((t) => t.title === 'Untagged');
    expect(untagged.tags).toEqual([]);
  });

  test('includes all of a task\'s tags even when filtering by one of them', async () => {
    const res = await request(app).get('/tasks?tag=backend');
    expect(res.body).toHaveLength(1);
    expect(res.body[0].tags.map((t) => t.name).sort()).toEqual(['backend', 'urgent']);
  });

  test('combines the tag filter with the status filter', async () => {
    const res = await request(app).get('/tasks?tag=urgent&status=active');
    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(['Fix login']);
  });
});

describe('POST /tasks', () => {
  test('creates a task with valid data', async () => {
    const res = await request(app)
      .post('/tasks')
      .send({ title: 'New Task', description: 'Do the thing' });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe('New Task');
    expect(res.body.status).toBe('active');
    expect(res.body.id).toBeDefined();
  });

  test('creates a task assigned to a project', async () => {
    const res = await request(app)
      .post('/tasks')
      .send({ title: 'Project Task', project_id: 1 });
    expect(res.status).toBe(201);
    expect(res.body.project_id).toBe(1);
  });

  test('returns 400 when title is missing', async () => {
    const res = await request(app)
      .post('/tasks')
      .send({ description: 'No title here' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  test('returns 400 when title is empty string', async () => {
    const res = await request(app)
      .post('/tasks')
      .send({ title: '   ' });
    expect(res.status).toBe(400);
  });
});

describe('GET /tasks/:id', () => {
  test('returns task by id', async () => {
    const result = db.prepare("INSERT INTO tasks (title) VALUES ('Find Me')").run();
    const res = await request(app).get(`/tasks/${result.lastInsertRowid}`);
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Find Me');
    expect(res.body.tags).toBeDefined();
    expect(res.body.comments).toBeDefined();
  });

  test('returns 404 for unknown id', async () => {
    const res = await request(app).get('/tasks/99999');
    expect(res.status).toBe(404);
  });
});

describe('PUT /tasks/:id', () => {
  test('updates task status to completed', async () => {
    const result = db.prepare("INSERT INTO tasks (title, status) VALUES ('Update Me', 'active')").run();
    const taskId = result.lastInsertRowid;
    const res = await request(app)
      .put(`/tasks/${taskId}`)
      .send({ status: 'completed' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('completed');
    expect(res.body.completed_at).not.toBeNull();
  });

  test('updates task title', async () => {
    const result = db.prepare("INSERT INTO tasks (title) VALUES ('Old Title')").run();
    const taskId = result.lastInsertRowid;
    const res = await request(app)
      .put(`/tasks/${taskId}`)
      .send({ title: 'New Title' });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('New Title');
  });

  test('returns 404 for unknown id', async () => {
    const res = await request(app).put('/tasks/99999').send({ title: 'Ghost' });
    expect(res.status).toBe(404);
  });

  test('returns 400 for invalid status', async () => {
    const result = db.prepare("INSERT INTO tasks (title) VALUES ('Status Test')").run();
    const res = await request(app)
      .put(`/tasks/${result.lastInsertRowid}`)
      .send({ status: 'bogus' });
    expect(res.status).toBe(400);
  });
});

describe('DELETE /tasks/:id', () => {
  test('deletes a task', async () => {
    const result = db.prepare("INSERT INTO tasks (title) VALUES ('Delete Me')").run();
    const taskId = result.lastInsertRowid;
    const res = await request(app).delete(`/tasks/${taskId}`);
    expect(res.status).toBe(200);
    expect(res.body.deleted).toBe(true);

    const check = await request(app).get(`/tasks/${taskId}`);
    expect(check.status).toBe(404);
  });

  test('returns 404 when task does not exist', async () => {
    const res = await request(app).delete('/tasks/99999');
    expect(res.status).toBe(404);
  });
});
