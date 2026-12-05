import { describe, expect, it } from 'vitest';
import { swaggerSpec } from '../src/config/swagger';

type Operation = { responses?: Record<string, unknown> };
type Spec = {
  paths: Record<string, Record<string, Operation>>;
  components: { schemas: Record<string, { properties?: Record<string, unknown> }> };
};

const spec = swaggerSpec as unknown as Spec;

// Every endpoint the API really has. If a route is added, renamed or removed,
// this list and the docs have to change together.
const documentedEndpoints: [string, string][] = [
  ['post', '/api/auth/signup'],
  ['post', '/api/auth/login'],
  ['get', '/api/tasks'],
  ['post', '/api/tasks'],
  ['get', '/api/tasks/{id}'],
  ['put', '/api/tasks/{id}'],
  ['delete', '/api/tasks/{id}'],
  ['patch', '/api/tasks/{id}/status'],
  ['post', '/api/companies'],
  ['get', '/api/companies/me'],
  ['post', '/api/companies/me/members'],
  ['post', '/api/projects'],
  ['get', '/api/projects'],
];

// Endpoints behind a login must describe the 401 response.
const protectedPrefixes = ['/api/tasks', '/api/companies', '/api/projects'];

describe('the API documentation', () => {
  it.each(documentedEndpoints)('documents %s %s', (method, path) => {
    expect(spec.paths[path]?.[method]).toBeDefined();
  });

  it('does not document paths that do not exist', () => {
    const paths = Object.keys(spec.paths);
    const expectedPaths = new Set(documentedEndpoints.map(([, path]) => path));

    expect(paths.filter((path) => path.startsWith('/api/v1'))).toEqual([]);
    expect(new Set(paths)).toEqual(expectedPaths);
  });

  it('describes the 401 response of every protected endpoint', () => {
    const protectedPaths = Object.keys(spec.paths).filter((path) =>
      protectedPrefixes.some((prefix) => path.startsWith(prefix))
    );

    for (const path of protectedPaths) {
      for (const operation of Object.values(spec.paths[path])) {
        if (operation && typeof operation === 'object' && 'responses' in operation) {
          expect(operation.responses).toHaveProperty('401');
        }
      }
    }
  });

  it('describes errors the way the API returns them', () => {
    const errorProperties = Object.keys(spec.components.schemas.Error.properties ?? {});

    expect(errorProperties).toEqual(['success', 'message']);
  });
});