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

const projectData = (overrides: object = {}) => ({
  name: 'Website redesign',
  startDate: '2026-01-01',
  endDate: '2026-03-01',
  ...overrides,
});

const createProject = (token: string, body: object = projectData()) =>
  request(app).post('/api/projects').set(bearer(token)).send(body);

describe('POST /api/projects', () => {
  it('creates a project in the company of the logged-in user', async () => {
    const owner = await signup('owner@example.com');
    const company = await createCompany(owner.token);

    const res = await createProject(owner.token);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      name: 'Website redesign',
      companyId: company._id,
      createdBy: owner.id,
    });
    expect(new Date(res.body.data.startDate).toISOString()).toBe(new Date('2026-01-01').toISOString());
    expect(new Date(res.body.data.endDate).toISOString()).toBe(new Date('2026-03-01').toISOString());
  });

  it('saves the project in the database', async () => {
    const owner = await signup('owner@example.com');
    const company = await createCompany(owner.token);

    await createProject(owner.token);

    expect(await Project.countDocuments({ companyId: company._id })).toBe(1);
  });

  it('removes spaces around the name', async () => {
    const owner = await signup('owner@example.com');
    await createCompany(owner.token);

    const res = await createProject(owner.token, projectData({ name: '  Website redesign  ' }));

    expect(res.body.data.name).toBe('Website redesign');
  });

  it('lets a member who is not the owner create a project', async () => {
    const owner = await signup('owner@example.com');
    const member = await signup('member@example.com');
    const company = await createCompany(owner.token);
    await request(app)
      .post('/api/companies/me/members')
      .set(bearer(owner.token))
      .send({ email: member.email });

    const res = await createProject(member.token);

    expect(res.status).toBe(201);
    expect(res.body.data.companyId).toBe(company._id);
    expect(res.body.data.createdBy).toBe(member.id);
  });

  it('accepts a project that starts and ends on the same day', async () => {
    const owner = await signup('owner@example.com');
    await createCompany(owner.token);

    const res = await createProject(owner.token, projectData({ startDate: '2026-02-01', endDate: '2026-02-01' }));

    expect(res.status).toBe(201);
  });

  it('ignores a company sent in the request body', async () => {
    const owner = await signup('owner@example.com');
    const other = await signup('other@example.com');
    const ownCompany = await createCompany(owner.token, 'Own');
    const otherCompany = await createCompany(other.token, 'Other');

    const res = await createProject(owner.token, projectData({ companyId: otherCompany._id }));

    expect(res.status).toBe(201);
    expect(res.body.data.companyId).toBe(ownCompany._id);
    expect(await Project.countDocuments({ companyId: otherCompany._id })).toBe(0);
  });

  it('ignores a creator sent in the request body', async () => {
    const owner = await signup('owner@example.com');
    const other = await signup('other@example.com');
    await createCompany(owner.token);

    const res = await createProject(owner.token, projectData({ createdBy: other.id }));

    expect(res.body.data.createdBy).toBe(owner.id);
  });

  it('refuses a user who does not belong to a company', async () => {
    const loner = await signup('loner@example.com');

    const res = await createProject(loner.token);

    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/company/);
    expect(await Project.countDocuments()).toBe(0);
  });

  it('rejects a request without a token', async () => {
    const res = await request(app).post('/api/projects').send(projectData());

    expect(res.status).toBe(401);
    expect(await Project.countDocuments()).toBe(0);
  });

  it('rejects a missing name', async () => {
    const owner = await signup('owner@example.com');
    await createCompany(owner.token);

    const res = await createProject(owner.token, { startDate: '2026-01-01', endDate: '2026-03-01' });

    expect(res.status).toBe(400);
    expect(await Project.countDocuments()).toBe(0);
  });

  it('rejects a missing start date or end date', async () => {
    const owner = await signup('owner@example.com');
    await createCompany(owner.token);

    const withoutStart = await createProject(owner.token, { name: 'A', endDate: '2026-03-01' });
    const withoutEnd = await createProject(owner.token, { name: 'A', startDate: '2026-01-01' });

    expect(withoutStart.status).toBe(400);
    expect(withoutEnd.status).toBe(400);
    expect(await Project.countDocuments()).toBe(0);
  });

  it('rejects an end date before the start date, with a clear message', async () => {
    const owner = await signup('owner@example.com');
    await createCompany(owner.token);

    const res = await createProject(owner.token, projectData({ startDate: '2026-03-01', endDate: '2026-01-01' }));

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/End date must not be before the start date/);
    expect(await Project.countDocuments()).toBe(0);
  });

  it('rejects a date that is not a date', async () => {
    const owner = await signup('owner@example.com');
    await createCompany(owner.token);

    const res = await createProject(owner.token, projectData({ startDate: 'not-a-date' }));

    expect(res.status).toBe(400);
    expect(await Project.countDocuments()).toBe(0);
  });
});