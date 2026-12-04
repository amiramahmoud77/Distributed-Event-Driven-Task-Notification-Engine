import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { COMPANY_NAME_MAX_LENGTH, Company } from '../src/models/company.model';

type FieldErrors = Record<string, { message: string }>;

// Returns the validation errors by field name, or undefined when the data is valid.
const validationErrors = async (data: object): Promise<FieldErrors | undefined> => {
  try {
    await new Company(data).validate();
    return undefined;
  } catch (error) {
    return (error as { errors: FieldErrors }).errors;
  }
};

const validCompany = () => ({ name: 'Acme', ownerId: new Types.ObjectId() });

describe('Company model', () => {
  it('accepts a name and an owner', async () => {
    expect(await validationErrors(validCompany())).toBeUndefined();
  });

  it('removes spaces around the name', () => {
    const company = new Company({ ...validCompany(), name: '  Acme  ' });

    expect(company.name).toBe('Acme');
  });

  it('requires a name', async () => {
    const errors = await validationErrors({ ownerId: new Types.ObjectId() });

    expect(errors?.name).toBeDefined();
  });

  it('rejects a name that is only spaces', async () => {
    const errors = await validationErrors({ ...validCompany(), name: '   ' });

    expect(errors?.name).toBeDefined();
  });

  it('rejects a name that is too long, with a clear message', async () => {
    const errors = await validationErrors({
      ...validCompany(),
      name: 'a'.repeat(COMPANY_NAME_MAX_LENGTH + 1),
    });

    expect(errors?.name.message).toBe(`Name must be at most ${COMPANY_NAME_MAX_LENGTH} characters`);
  });

  it('requires an owner', async () => {
    const errors = await validationErrors({ name: 'Acme' });

    expect(errors?.ownerId).toBeDefined();
  });
});