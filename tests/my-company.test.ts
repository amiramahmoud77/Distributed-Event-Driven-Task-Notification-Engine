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

const signup = async (email: string, name = 'Test') => {
  const res = await request(app).post('/api/auth/signup').send({ name, email, password: PASSWORD });
  return { token: res.body.token as string, id: res.body.data.id as string };
};

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

const createCompany = async (token: string, name = 'Acme') => {
  const res = await request(app).post('/api/companies').set(bearer(token)).send({ name });
  return res.body.data;
};

const getMyCompany = (token: string) => request(app).get('/api/companies/me').set(bearer(token));

describe('GET /api/companies/me', () => {
  it('returns the company of the logged-in user', async () => {
    const owner = await signup('owner@example.com');
    const company = await createCompany(owner.token, 'Acme');

    const res = await getMyCompany(owner.token);

    expect(res.status).toBe(200);
    expect(res.body.data._id).toBe(company._id);
    expect(res.body.data.name).toBe('Acme');
    expect(res.body.data.ownerId).toBe(owner.id);
  });

  it('works with the token the user got before creating the company', async () => {
    // The token was issued at signup and does not know about the company.
    const owner = await signup('owner@example.com');
    await createCompany(owner.token);

    const res = await getMyCompany(owner.token);

    expect(res.status).toBe(200);
  });

  it('lists the members of the company with their name, email, and role', async () => {
    const owner = await signup('owner@example.com', 'Amira');
    const teammate = await signup('teammate@example.com', 'Sara');
    const company = await createCompany(owner.token);
    await User.updateOne({ _id: teammate.id }, { companyId: company._id });

    const res = await getMyCompany(teammate.token);

    expect(res.status).toBe(200);
    expect(res.body.data.members).toHaveLength(2);
    expect(res.body.data.members.map((member: { name: string }) => member.name)).toEqual(['Amira', 'Sara']);
    expect(res.body.data.members[0]).toMatchObject({ email: 'owner@example.com', role: 'user' });
  });

  it('never returns a password', async () => {
    const owner = await signup('owner@example.com');
    await createCompany(owner.token);

    const res = await getMyCompany(owner.token);

    expect(res.body.data.members[0].password).toBeUndefined();
  });

  it('does not list the members of another company', async () => {
    const first = await signup('first@example.com');
    const second = await signup('second@example.com');
    await createCompany(first.token, 'First');
    await createCompany(second.token, 'Second');

    const res = await getMyCompany(first.token);

    expect(res.body.data.name).toBe('First');
    expect(res.body.data.members).toHaveLength(1);
    expect(res.body.data.members[0].email).toBe('first@example.com');
  });

  it('answers 404 when the user does not belong to a company', async () => {
    const loner = await signup('loner@example.com');

    const res = await getMyCompany(loner.token);

    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/do not belong/);
  });

  it('rejects a request without a token', async () => {
    const res = await request(app).get('/api/companies/me');

    expect(res.status).toBe(401);
  });
});