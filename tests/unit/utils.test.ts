import {
  generateSlug,
  formatCurrency,
  getInitials,
  roleLabel,
  planLabel,
  maskEmail,
} from '@/lib/utils';

describe('lib/utils', () => {
  describe('generateSlug', () => {
    it('converts a name into a URL-safe slug', () => {
      expect(generateSlug('Acme Corp')).toBe('acme-corp');
    });

    it('strips special characters', () => {
      expect(generateSlug('Tech & Co. Pvt Ltd!')).toBe('tech-co-pvt-ltd');
    });

    it('trims leading and trailing dashes', () => {
      expect(generateSlug('  -Hello World-  ')).toBe('hello-world');
    });
  });

  describe('formatCurrency', () => {
    it('formats a number as INR currency', () => {
      const result = formatCurrency(2999);
      expect(result).toContain('2,999');
    });

    it('formats zero correctly', () => {
      const result = formatCurrency(0);
      expect(result).toContain('0');
    });
  });

  describe('getInitials', () => {
    it('returns initials from a full name', () => {
      expect(getInitials('John Doe')).toBe('JD');
    });

    it('handles a single name', () => {
      expect(getInitials('Madonna')).toBe('M');
    });

    it('limits to two characters', () => {
      expect(getInitials('John Michael Doe')).toHaveLength(2);
    });
  });

  describe('roleLabel', () => {
    it('maps known roles to friendly labels', () => {
      expect(roleLabel('SUPER_ADMIN')).toBe('Super Admin');
      expect(roleLabel('ORG_ADMIN')).toBe('Admin');
      expect(roleLabel('MANAGER')).toBe('Manager');
      expect(roleLabel('EMPLOYEE')).toBe('Employee');
    });

    it('returns the input for unknown roles', () => {
      expect(roleLabel('UNKNOWN')).toBe('UNKNOWN');
    });
  });

  describe('planLabel', () => {
    it('maps known plan types to friendly labels', () => {
      expect(planLabel('FREE')).toBe('Free');
      expect(planLabel('STARTER')).toBe('Starter');
      expect(planLabel('PROFESSIONAL')).toBe('Professional');
      expect(planLabel('ENTERPRISE')).toBe('Enterprise');
    });
  });

  describe('maskEmail', () => {
    it('masks the local part of an email', () => {
      expect(maskEmail('johndoe@example.com')).toBe('jo***@example.com');
    });
  });
});
