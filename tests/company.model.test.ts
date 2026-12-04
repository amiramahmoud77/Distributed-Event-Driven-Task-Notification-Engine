import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { COMPANY_NAME_MAX_LENGTH, Company } from '../src/models/company.model';

const validCompany = () => ({ name: 'Acme', ownerId: new Types.ObjectId() });

describe('Company model', () => {
  it('accepts a name and an owner', () => {
    const company = new Company(validCompany());

    expect(company.validateSync()).toBeUndefined();
  });

  it('removes spaces around the name', () => {
    const company = new Company({ ...validCompany(), name: '  Acme  ' });

    expect(company.name).toBe('Acme');
  });

  it('requires a name', () => {
    const company = new Company({ ownerId: new Types.ObjectId() });

    expect(company.validateSync()?.errors.name).toBeDefined();
  });

  it('rejects a name that is only spaces', () => {
    const company = new Company({ ...validCompany(), name: '   ' });

    expect(company.validateSync()?.errors.name).toBeDefined();
  });

  it('rejects a name that is too long, with a clear message', () => {
    const company = new Company({ ...validCompany(), name: 'a'.repeat(COMPANY_NAME_MAX_LENGTH + 1) });

    expect(company.validateSync()?.errors.name?.message).toBe(
      `Name must be at most ${COMPANY_NAME_MAX_LENGTH} characters`
    );
  });

  it('requires an owner', () => {
    const company = new Company({ name: 'Acme' });

    expect(company.validateSync()?.errors.ownerId).toBeDefined();
  });
});