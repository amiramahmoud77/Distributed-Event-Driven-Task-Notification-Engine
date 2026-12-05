import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app';
import { Company } from '../src/models/company.model';
import { User } from '../src/models/user.model';

const PASSWORD = 'Test1234!';
let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterEach(async () => {
  await Company.deleteMany({});
  await User.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

const signup = async (email: string) => {
  const res = await request(app).post('/api/auth/signup').send({ name: 'Test', email, password: PASSWORD });
  return { token: res.body.token as string, id: res.body.data.id as string };
};

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

const createCompany = (token: string, name = 'Acme') =>
  request(app).post('/api/companies').set(bearer(token)).send({ name });

const companyIdOf = async (userId: string) => {
  const user = await User.findById(userId);
  return user?.companyId?.toString();
};

describe('POST /api/companies', () => {
  it('creates a company owned by the logged-in user', async () => {
    const owner = await signup('owner@example.com');

    const res = await request(app).post('/api/companies').set(bearer(owner.token)).send({ name: 'Acme' });

    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe('Acme');
    expect(res.body.data.ownerId).toBe(owner.id);
  });

  it('saves the company in the database', async () => {
    const owner = await signup('owner@example.com');

    await request(app).post('/api/companies').set(bearer(owner.token)).send({ name: 'Acme' });

    expect(await Company.countDocuments({ ownerId: owner.id })).toBe(1);
  });

  it('removes spaces around the name', async () => {
    const owner = await signup('owner@example.com');

    const res = await request(app).post('/api/companies').set(bearer(owner.token)).send({ name: '  Acme  ' });

    expect(res.body.data.name).toBe('Acme');
  });

  it('ignores an owner sent in the request body', async () => {
    const owner = await signup('owner@example.com');
    const other = await signup('other@example.com');

    const res = await request(app)
      .post('/api/companies')
      .set(bearer(owner.token))
      .send({ name: 'Acme', ownerId: other.id });

    expect(res.body.data.ownerId).toBe(owner.id);
  });

  it('rejects a request without a token', async () => {
    const res = await request(app).post('/api/companies').send({ name: 'Acme' });

    expect(res.status).toBe(401);
    expect(await Company.countDocuments()).toBe(0);
  });

  it('rejects a missing name', async () => {
    const owner = await signup('owner@example.com');

    const res = await request(app).post('/api/companies').set(bearer(owner.token)).send({});

    expect(res.status).toBe(400);
    expect(await Company.countDocuments()).toBe(0);
  });

  it('rejects a name that is too long with a clear message', async () => {
    const owner = await signup('owner@example.com');

    const res = await request(app)
      .post('/api/companies')
      .set(bearer(owner.token))
      .send({ name: 'x'.repeat(200) });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/at most 80/);
  });
});

describe('a user and their company', () => {
  it('makes the creator a member of the new company', async () => {
    const owner = await signup('owner@example.com');

    const res = await createCompany(owner.token);

    expect(await companyIdOf(owner.id)).toBe(res.body.data._id);
  });

  it('does not link the user when the request is rejected', async () => {
    const owner = await signup('owner@example.com');

    await request(app).post('/api/companies').set(bearer(owner.token)).send({});

    expect(await companyIdOf(owner.id)).toBeUndefined();
  });

  it('refuses a second company for the same user', async () => {
    const owner = await signup('owner@example.com');
    const first = await createCompany(owner.token, 'First');

    const second = await createCompany(owner.token, 'Second');

    expect(second.status).toBe(409);
    expect(await Company.countDocuments()).toBe(1);
    expect(await companyIdOf(owner.id)).toBe(first.body.data._id);
  });

  it('lets different users each create their own company', async () => {
    const first = await signup('first@example.com');
    const second = await signup('second@example.com');

    const firstResult = await createCompany(first.token, 'First');
    const secondResult = await createCompany(second.token, 'Second');

    expect(firstResult.status).toBe(201);
    expect(secondResult.status).toBe(201);
    expect(await Company.countDocuments()).toBe(2);
  });

  it('creates only one company when two requests arrive together', async () => {
    const owner = await signup('owner@example.com');

    const results = await Promise.all([createCompany(owner.token, 'A'), createCompany(owner.token, 'B')]);

    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    expect(await Company.countDocuments()).toBe(1);
  });
});