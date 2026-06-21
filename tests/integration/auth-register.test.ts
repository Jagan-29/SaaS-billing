/**
 * Integration test for the registration API route.
 * Mocks Prisma and email sending so this can run without a live database.
 */
import { NextRequest } from 'next/server';

jest.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: jest.fn() },
    organization: { findUnique: jest.fn() },
    $transaction: jest.fn(),
  },
}));

jest.mock('@/lib/email', () => ({
  sendEmailVerification: jest.fn().mockResolvedValue(undefined),
  sendWelcomeEmail: jest.fn().mockResolvedValue(undefined),
}));

import { prisma } from '@/lib/prisma';
import { POST } from '@/app/api/auth/register/route';

function buildRequest(body: object) {
  return new NextRequest('http://localhost:3000/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('POST /api/auth/register', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects invalid payloads', async () => {
    const req = buildRequest({ email: 'not-an-email' });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('rejects weak passwords', async () => {
    const req = buildRequest({
      name: 'Jane Doe',
      email: 'jane@example.com',
      password: 'weak',
      organizationName: 'Acme',
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('rejects duplicate emails', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({ id: 'existing-user' });

    const req = buildRequest({
      name: 'Jane Doe',
      email: 'jane@example.com',
      password: 'StrongPass1',
      organizationName: 'Acme',
    });
    const res = await POST(req);
    expect(res.status).toBe(409);
  });

  it('creates a new account for valid input', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.organization.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.$transaction as jest.Mock).mockResolvedValue({
      user: { id: 'new-user-id' },
      org: { id: 'new-org-id' },
    });

    const req = buildRequest({
      name: 'Jane Doe',
      email: 'jane@example.com',
      password: 'StrongPass1',
      organizationName: 'Acme',
    });
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(201);
    expect(json.success).toBe(true);
    expect(json.data.userId).toBe('new-user-id');
  });
});
