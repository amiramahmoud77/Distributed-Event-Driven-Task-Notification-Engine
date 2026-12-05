import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app';
import { Company } from '../src/models/company.model';
import { Project } from '../src/models/project.model';
import { User } from '../src/models/user.model';

const PASSWORD = 'Test1234!';
let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterEach(async () => {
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

const createProject = (token: string, name: string, endDate = '2026-03-01') =>
  request(app).post('/api/projects').set(bearer(token)).send({ name, startDate: '2026-01-01', endDate });

const listProjects = (token: string) => request(app).get('/api/projects').set(bearer(token));

const namesOf = (res: request.Response) => res.body.data.map((project: { name: string }) => project.name);

describe('GET /api/projects', () => {
  it('lists the projects of the company of the logged-in user', async () => {
    const owner = await signup('owner@example.com');
    await createCompany(owner.token);
    await createProject(owner.token, 'Website');
    await createProject(owner.token, 'Mobile app');

    const res = await listProjects(owner.token);

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(2);
    expect(namesOf(res).sort()).toEqual(['Mobile app', 'Website']);
  });

  it('returns an empty list for a company without projects', async () => {
    const owner = await signup('owner@example.com');
    await createCompany(owner.token);

    const res = await listProjects(owner.token);

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(0);
    expect(res.body.data).toEqual([]);
  });

  it('puts the nearest end date first', async () => {
    const owner = await signup('owner@example.com');
    await createCompany(owner.token);
    await createProject(owner.token, 'Later', '2026-06-01');
    await createProject(owner.token, 'Soonest', '2026-02-01');
    await createProject(owner.token, 'Middle', '2026-04-01');

    const res = await listProjects(owner.token);

    expect(namesOf(res)).toEqual(['Soonest', 'Middle', 'Later']);
  });

  it('lets a member who is not the owner see the projects', async () => {
    const owner = await signup('owner@example.com');
    const member = await signup('member@example.com');
    await createCompany(owner.token);
    await request(app)
      .post('/api/companies/me/members')
      .set(bearer(owner.token))
      .send({ email: member.email });
    await createProject(owner.token, 'Website');

    const res = await listProjects(member.token);

    expect(res.status).toBe(200);
    expect(namesOf(res)).toEqual(['Website']);
  });

  it('never shows the projects of another company', async () => {
    const first = await signup('first@example.com');
    const second = await signup('second@example.com');
    await createCompany(first.token, 'First');
    await createCompany(second.token, 'Second');
    await createProject(first.token, 'First project');
    await createProject(second.token, 'Second project');

    const firstSees = await listProjects(first.token);
    const secondSees = await listProjects(second.token);

    expect(namesOf(firstSees)).toEqual(['First project']);
    expect(namesOf(secondSees)).toEqual(['Second project']);
  });

  it('ignores a company asked for in the query string', async () => {
    const first = await signup('first@example.com');
    const second = await signup('second@example.com');
    await createCompany(first.token, 'First');
    const secondCompany = await createCompany(second.token, 'Second');
    await createProject(first.token, 'First project');
    await createProject(second.token, 'Second project');

    const res = await request(app)
      .get('/api/projects')
      .query({ companyId: secondCompany._id })
      .set(bearer(first.token));

    expect(namesOf(res)).toEqual(['First project']);
  });

  it('refuses a user who does not belong to a company', async () => {
    const loner = await signup('loner@example.com');

    const res = await listProjects(loner.token);

    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/company/);
  });

  it('rejects a request without a token', async () => {
    const res = await request(app).get('/api/projects');

    expect(res.status).toBe(401);
  });
});