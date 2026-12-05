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
  return { token: res.body.token as string, id: res.body.data.id as string, email };
};

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

const createCompany = async (token: string, name = 'Acme') => {
  const res = await request(app).post('/api/companies').set(bearer(token)).send({ name });
  return res.body.data;
};

const addMember = (token: string, email: unknown) =>
  request(app).post('/api/companies/me/members').set(bearer(token)).send({ email });

const companyIdOf = async (userId: string) => {
  const user = await User.findById(userId);
  return user?.companyId?.toString();
};

describe('POST /api/companies/me/members', () => {
  it('lets the owner add an existing user by email', async () => {
    const owner = await signup('owner@example.com');
    const teammate = await signup('teammate@example.com', 'Sara');
    const company = await createCompany(owner.token);

    const res = await addMember(owner.token, teammate.email);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ name: 'Sara', email: 'teammate@example.com', role: 'user' });
    expect(await companyIdOf(teammate.id)).toBe(company._id);
  });

  it('never returns a password', async () => {
    const owner = await signup('owner@example.com');
    const teammate = await signup('teammate@example.com');
    await createCompany(owner.token);

    const res = await addMember(owner.token, teammate.email);

    expect(res.body.data.password).toBeUndefined();
  });

  it('finds the user whatever the case of the email or the spaces around it', async () => {
    const owner = await signup('owner@example.com');
    const teammate = await signup('teammate@example.com');
    await createCompany(owner.token);

    const res = await addMember(owner.token, '  TeamMate@Example.COM ');

    expect(res.status).toBe(201);
    expect(await companyIdOf(teammate.id)).toBeDefined();
  });

  it('shows the new member in the company of the owner', async () => {
    const owner = await signup('owner@example.com');
    const teammate = await signup('teammate@example.com');
    await createCompany(owner.token);
    await addMember(owner.token, teammate.email);

    const res = await request(app).get('/api/companies/me').set(bearer(owner.token));

    expect(res.body.data.members).toHaveLength(2);
  });

  it('lets the new member see the company', async () => {
    const owner = await signup('owner@example.com');
    const teammate = await signup('teammate@example.com');
    const company = await createCompany(owner.token);
    await addMember(owner.token, teammate.email);

    const res = await request(app).get('/api/companies/me').set(bearer(teammate.token));

    expect(res.status).toBe(200);
    expect(res.body.data._id).toBe(company._id);
  });

  it('does not let a member who is not the owner add anyone', async () => {
    const owner = await signup('owner@example.com');
    const member = await signup('member@example.com');
    const outsider = await signup('outsider@example.com');
    await createCompany(owner.token);
    await addMember(owner.token, member.email);

    const res = await addMember(member.token, outsider.email);

    expect(res.status).toBe(403);
    expect(await companyIdOf(outsider.id)).toBeUndefined();
  });

  it('does not let a user without a company add anyone', async () => {
    const loner = await signup('loner@example.com');
    const outsider = await signup('outsider@example.com');

    const res = await addMember(loner.token, outsider.email);

    expect(res.status).toBe(403);
    expect(await companyIdOf(outsider.id)).toBeUndefined();
  });

  it('answers 404 when nobody has this email', async () => {
    const owner = await signup('owner@example.com');
    await createCompany(owner.token);

    const res = await addMember(owner.token, 'nobody@example.com');

    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/No user found/);
  });

  it('answers 409 when the user is already in this company', async () => {
    const owner = await signup('owner@example.com');
    const teammate = await signup('teammate@example.com');
    await createCompany(owner.token);
    await addMember(owner.token, teammate.email);

    const res = await addMember(owner.token, teammate.email);

    expect(res.status).toBe(409);
  });

  it('does not take a user away from another company', async () => {
    const firstOwner = await signup('first@example.com');
    const secondOwner = await signup('second@example.com');
    const firstCompany = await createCompany(firstOwner.token, 'First');
    await createCompany(secondOwner.token, 'Second');

    const res = await addMember(secondOwner.token, firstOwner.email);

    expect(res.status).toBe(409);
    expect(await companyIdOf(firstOwner.id)).toBe(firstCompany._id);
  });

  it('rejects a missing or empty email', async () => {
    const owner = await signup('owner@example.com');
    await createCompany(owner.token);

    expect((await addMember(owner.token, undefined)).status).toBe(400);
    expect((await addMember(owner.token, '   ')).status).toBe(400);
  });

  it('rejects a request without a token', async () => {
    const res = await request(app).post('/api/companies/me/members').send({ email: 'a@example.com' });

    expect(res.status).toBe(401);
  });

  it('puts a user in only one company when two owners add them together', async () => {
    const firstOwner = await signup('first@example.com');
    const secondOwner = await signup('second@example.com');
    const target = await signup('target@example.com');
    await createCompany(firstOwner.token, 'First');
    await createCompany(secondOwner.token, 'Second');

    const results = await Promise.all([
      addMember(firstOwner.token, target.email),
      addMember(secondOwner.token, target.email),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
  });
});