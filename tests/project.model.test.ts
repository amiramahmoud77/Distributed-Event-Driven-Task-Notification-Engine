import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { PROJECT_NAME_MAX_LENGTH, Project } from '../src/models/project.model';

type FieldErrors = Record<string, { message: string }>;

// Returns the validation errors by field name, or undefined when the data is valid.
const validationErrors = async (data: object): Promise<FieldErrors | undefined> => {
  try {
    await new Project(data).validate();
    return undefined;
  } catch (error) {
    return (error as { errors: FieldErrors }).errors;
  }
};

const validProject = () => ({
  name: 'Website redesign',
  companyId: new Types.ObjectId(),
  createdBy: new Types.ObjectId(),
  startDate: new Date('2026-01-01'),
  endDate: new Date('2026-03-01'),
});

describe('Project model', () => {
  it('accepts a name, a company, a creator, and two dates in order', async () => {
    expect(await validationErrors(validProject())).toBeUndefined();
  });

  it('removes spaces around the name', () => {
    const project = new Project({ ...validProject(), name: '  Website redesign  ' });

    expect(project.name).toBe('Website redesign');
  });

  it('requires a name', async () => {
    const { name: _name, ...withoutName } = validProject();

    expect((await validationErrors(withoutName))?.name).toBeDefined();
  });

  it('rejects a name that is too long, with a clear message', async () => {
    const errors = await validationErrors({ ...validProject(), name: 'a'.repeat(PROJECT_NAME_MAX_LENGTH + 1) });

    expect(errors?.name.message).toBe(`Name must be at most ${PROJECT_NAME_MAX_LENGTH} characters`);
  });

  it('requires a company', async () => {
    const { companyId: _companyId, ...withoutCompany } = validProject();

    expect((await validationErrors(withoutCompany))?.companyId).toBeDefined();
  });

  it('requires a creator', async () => {
    const { createdBy: _createdBy, ...withoutCreator } = validProject();

    expect((await validationErrors(withoutCreator))?.createdBy).toBeDefined();
  });

  it('requires a start date', async () => {
    const { startDate: _startDate, ...withoutStart } = validProject();

    expect((await validationErrors(withoutStart))?.startDate).toBeDefined();
  });

  it('requires an end date', async () => {
    const { endDate: _endDate, ...withoutEnd } = validProject();

    expect((await validationErrors(withoutEnd))?.endDate).toBeDefined();
  });

  it('rejects an end date before the start date, with a clear message', async () => {
    const errors = await validationErrors({
      ...validProject(),
      startDate: new Date('2026-03-01'),
      endDate: new Date('2026-01-01'),
    });

    expect(errors?.endDate.message).toBe('End date must not be before the start date');
  });

  it('accepts a project that starts and ends on the same day', async () => {
    const day = new Date('2026-02-01');

    expect(await validationErrors({ ...validProject(), startDate: day, endDate: day })).toBeUndefined();
  });
});