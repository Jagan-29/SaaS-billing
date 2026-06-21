import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { randomBytes } from 'crypto';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function generateToken(length = 32): string {
  return randomBytes(length).toString('hex');
}

export function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 50);
}

export function formatDate(date: Date | string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(date));
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getPaginationParams(searchParams: URLSearchParams) {
  const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
  const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get('pageSize') || '10')));
  const skip = (page - 1) * pageSize;
  return { page, pageSize, skip };
}

export function getSearchParam(searchParams: URLSearchParams, key: string): string | undefined {
  const val = searchParams.get(key);
  return val ? val : undefined;
}

export function maskEmail(email: string): string {
  const [user, domain] = email.split('@');
  const masked = user.substring(0, 2) + '***';
  return `${masked}@${domain}`;
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .substring(0, 2);
}

export function roleLabel(role: string): string {
  const labels: Record<string, string> = {
    SUPER_ADMIN: 'Super Admin',
    ORG_ADMIN: 'Admin',
    MANAGER: 'Manager',
    EMPLOYEE: 'Employee',
  };
  return labels[role] || role;
}

export function planLabel(plan: string): string {
  const labels: Record<string, string> = {
    FREE: 'Free',
    STARTER: 'Starter',
    PROFESSIONAL: 'Professional',
    ENTERPRISE: 'Enterprise',
  };
  return labels[plan] || plan;
}

export function statusColor(status: string): string {
  const colors: Record<string, string> = {
    ACTIVE: 'green',
    CANCELED: 'red',
    PAST_DUE: 'yellow',
    SUSPENDED: 'orange',
    TRIALING: 'blue',
    PAID: 'green',
    OPEN: 'yellow',
    VOID: 'gray',
    SUCCEEDED: 'green',
    FAILED: 'red',
    PENDING: 'yellow',
  };
  return colors[status] || 'gray';
}
