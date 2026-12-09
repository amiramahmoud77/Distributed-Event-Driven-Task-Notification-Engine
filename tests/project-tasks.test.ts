import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import app from '../src/app';
import { Company } from '../src/models/company.model';
import { Project } from '../src/models/project.model';
import { Task } from '../src/models/task.model';
import { User } from '../src/models/user.model';

const PASSWORD = 'Test1234!';
// This file sends more requests than the default limit allows, so the limit is raised
// before the app is loaded. vi.hoisted runs before the imports.
vi.hoisted(() => {
  process.env.RATE_LIMIT_MAX = '100000';
});
let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterEach(async () => {
  await Task.deleteMany({});
  await Project.deleteMany({});
  await Company.deleteMany({});
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

const signup = async (email: string) => {
  const res = await request(app).post('/api/auth/signup').send({ name: 'Test', email, password: PASSWORD });
  return { token: res.body.token as string, id: res.body.data.id as string, email };
};

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

const createCompany = async (token: string, name = 'Acme') => {
  const res = await request(app).post('/api/companies').set(bearer(token)).send({ name });
  return res.body.data;
};

const addMember = (ownerToken: string, email: string) =>
  request(app).post('/api/companies/me/members').set(bearer(ownerToken)).send({ email });

const createProject = async (token: string, name = 'Website') => {
  const res = await request(app)
    .post('/api/projects')
    .set(bearer(token))
    .send({ name, startDate: '2026-01-01', endDate: '2026-03-01' });
  return res.body.data;
};

const createTask = (token: string, projectId: string, body: object = { title: 'Design the home page' }) =>
  request(app).post(`/api/projects/${projectId}/tasks`).set(bearer(token)).send(body);

const listTasks = (token: string, projectId: string) =>
  request(app).get(`/api/projects/${projectId}/tasks`).set(bearer(token));

const titlesOf = (res: request.Response) => res.body.data.map((task: { title: string }) => task.title);

// A company with an owner and a project, ready for tasks.
const setup = async () => {
  const owner = await signup('owner@example.com');
  const company = await createCompany(owner.token);
  const project = await createProject(owner.token);
  return { owner, company, project };
};

describe('POST /api/projects/:projectId/tasks', () => {
  it('creates a task in the project with an assignee and an estimate', async () => {
    const { owner, project } = await setup();
    const teammate = await signup('teammate@example.com');
    await addMember(owner.token, teammate.email);

    const res = await createTask(owner.token, project._id, {
      title: 'Design the home page',
      estimateHours: 6.5,
      assigneeId: teammate.id,
    });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      title: 'Design the home page',
      projectId: project._id,
      assigneeId: teammate.id,
      estimateHours: 6.5,
      userId: owner.id,
      status: 'PENDING',
    });
  });

  it('saves the task in the database', async () => {
    const { project } = await setup();
    const owner = await signup('other-owner@example.com');
    await createCompany(owner.token, 'Other');
    const otherProject = await createProject(owner.token, 'Other project');

    await createTask(owner.token, otherProject._id);

    expect(await Task.countDocuments({ projectId: otherProject._id })).toBe(1);
    expect(await Task.countDocuments({ projectId: project._id })).toBe(0);
  });

  it('lets a member who is not the owner create a task', async () => {
    const { owner, project } = await setup();
    const member = await signup('member@example.com');
    await addMember(owner.token, member.email);

    const res = await createTask(member.token, project._id);

    expect(res.status).toBe(201);
    expect(res.body.data.userId).toBe(member.id);
  });

  it('accepts a task without an assignee or an estimate', async () => {
    const { owner, project } = await setup();

    const res = await createTask(owner.token, project._id, { title: 'Write the brief' });

    expect(res.status).toBe(201);
    expect(res.body.data.assigneeId).toBeUndefined();
    expect(res.body.data.estimateHours).toBeUndefined();
  });

  it('ignores a status, a completion time, and a creator sent in the body', async () => {
    const { owner, project } = await setup();
    const other = await signup('other@example.com');

    const res = await createTask(owner.token, project._id, {
      title: 'Write the brief',
      status: 'COMPLETED',
      completedAt: '2026-01-01',
      userId: other.id,
    });

    expect(res.body.data.status).toBe('PENDING');
    expect(res.body.data.completedAt).toBeUndefined();
    expect(res.body.data.userId).toBe(owner.id);
  });

  it('rejects an assignee who is not a member of the company', async () => {
    const { owner, project } = await setup();
    const outsider = await signup('outsider@example.com');

    const res = await createTask(owner.token, project._id, { title: 'Write the brief', assigneeId: outsider.id });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/member of your company/);
    expect(await Task.countDocuments()).toBe(0);
  });

  it('rejects an assignee who is a member of a different company', async () => {
    const { owner, project } = await setup();
    const otherOwner = await signup('other-owner@example.com');
    await createCompany(otherOwner.token, 'Other');

    const res = await createTask(owner.token, project._id, { title: 'Write the brief', assigneeId: otherOwner.id });

    expect(res.status).toBe(400);
    expect(await Task.countDocuments()).toBe(0);
  });

  it('rejects an assignee id that is not an id', async () => {
    const { owner, project } = await setup();

    const res = await createTask(owner.token, project._id, { title: 'Write the brief', assigneeId: 'abc' });

    expect(res.status).toBe(400);
  });

  it('answers 404 for a project of another company, and saves nothing', async () => {
    const { owner } = await setup();
    const otherOwner = await signup('other-owner@example.com');
    await createCompany(otherOwner.token, 'Other');
    const otherProject = await createProject(otherOwner.token, 'Secret project');

    const res = await createTask(owner.token, otherProject._id);

    expect(res.status).toBe(404);
    expect(await Task.countDocuments()).toBe(0);
  });

  it('answers 404 for a project id that is not an id', async () => {
    const { owner } = await setup();

    const res = await createTask(owner.token, 'not-an-id');

    expect(res.status).toBe(404);
  });

  it('refuses a user who does not belong to a company', async () => {
    const { project } = await setup();
    const loner = await signup('loner@example.com');

    const res = await createTask(loner.token, project._id);

    expect(res.status).toBe(403);
  });

  it('rejects a request without a token', async () => {
    const { project } = await setup();

    const res = await request(app).post(`/api/projects/${project._id}/tasks`).send({ title: 'x' });

    expect(res.status).toBe(401);
  });

  it('rejects a missing title', async () => {
    const { owner, project } = await setup();

    const res = await createTask(owner.token, project._id, { estimateHours: 2 });

    expect(res.status).toBe(400);
    expect(await Task.countDocuments()).toBe(0);
  });

  it('rejects an estimate that is zero, negative, too large, or not a number', async () => {
    const { owner, project } = await setup();

    for (const estimateHours of [0, -3, 5000, 'abc']) {
      const res = await createTask(owner.token, project._id, { title: 'Write the brief', estimateHours });

      expect(res.status).toBe(400);
    }
    expect(await Task.countDocuments()).toBe(0);
  });
});

describe('GET /api/projects/:projectId/tasks', () => {
  it('lists the tasks of the project, oldest first', async () => {
    const { owner, project } = await setup();
    await createTask(owner.token, project._id, { title: 'First' });
    await createTask(owner.token, project._id, { title: 'Second' });

    const res = await listTasks(owner.token, project._id);

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(2);
    expect(titlesOf(res)).toEqual(['First', 'Second']);
  });

  it('lets a member who is not the owner see the tasks, including those of others', async () => {
    const { owner, project } = await setup();
    const member = await signup('member@example.com');
    await addMember(owner.token, member.email);
    await createTask(owner.token, project._id, { title: 'Owner task' });

    const res = await listTasks(member.token, project._id);

    expect(titlesOf(res)).toEqual(['Owner task']);
  });

  it('does not mix the tasks of different projects', async () => {
    const { owner, project } = await setup();
    const secondProject = await createProject(owner.token, 'Mobile app');
    await createTask(owner.token, project._id, { title: 'Website task' });
    await createTask(owner.token, secondProject._id, { title: 'App task' });

    const res = await listTasks(owner.token, project._id);

    expect(titlesOf(res)).toEqual(['Website task']);
  });

  it('answers 404 for a project of another company', async () => {
    const { owner } = await setup();
    const otherOwner = await signup('other-owner@example.com');
    await createCompany(otherOwner.token, 'Other');
    const otherProject = await createProject(otherOwner.token, 'Secret project');
    await createTask(otherOwner.token, otherProject._id, { title: 'Secret task' });

    const res = await listTasks(owner.token, otherProject._id);

    expect(res.status).toBe(404);
  });

  it('refuses a user who does not belong to a company', async () => {
    const { project } = await setup();
    const loner = await signup('loner@example.com');

    const res = await listTasks(loner.token, project._id);

    expect(res.status).toBe(403);
  });

  it('rejects a request without a token', async () => {
    const { project } = await setup();

    const res = await request(app).get(`/api/projects/${project._id}/tasks`);

    expect(res.status).toBe(401);
  });
});