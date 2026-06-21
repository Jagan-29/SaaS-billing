import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
  forbiddenResponse,
  notFoundResponse,
  serverErrorResponse,
  paginatedResponse,
} from '@/lib/api-response';

describe('lib/api-response', () => {
  it('successResponse returns a 200 with success flag and data', async () => {
    const res = successResponse({ foo: 'bar' });
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data).toEqual({ foo: 'bar' });
  });

  it('successResponse supports a custom status code', async () => {
    const res = successResponse({ id: 1 }, 201);
    expect(res.status).toBe(201);
  });

  it('errorResponse returns success false with message', async () => {
    const res = errorResponse('Something went wrong', 422);
    const json = await res.json();
    expect(res.status).toBe(422);
    expect(json.success).toBe(false);
    expect(json.message).toBe('Something went wrong');
  });

  it('unauthorizedResponse defaults to 401', () => {
    const res = unauthorizedResponse();
    expect(res.status).toBe(401);
  });

  it('forbiddenResponse defaults to 403', () => {
    const res = forbiddenResponse();
    expect(res.status).toBe(403);
  });

  it('notFoundResponse defaults to 404', () => {
    const res = notFoundResponse();
    expect(res.status).toBe(404);
  });

  it('serverErrorResponse defaults to 500', () => {
    const res = serverErrorResponse();
    expect(res.status).toBe(500);
  });

  it('paginatedResponse calculates pagination metadata correctly', async () => {
    const res = paginatedResponse([1, 2, 3], 25, 2, 10);
    const json = await res.json();
    expect(json.pagination.total).toBe(25);
    expect(json.pagination.totalPages).toBe(3);
    expect(json.pagination.hasNext).toBe(true);
    expect(json.pagination.hasPrev).toBe(true);
  });
});
