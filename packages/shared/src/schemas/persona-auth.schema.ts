// SSOT — Persona-separated signup / password login contract.
// Three frontends: CLIENT (Member/Learner), CREATOR (Merchant/Seller/Instructor),
// ADMIN (Admin/Super Admin/Tenant HQ). Roles are mapped server-side only.
import { z } from 'zod';

export const PersonaEnum = z.enum(['CLIENT', 'CREATOR', 'ADMIN']);
export type Persona = z.infer<typeof PersonaEnum>;

export const PERSONA_ROLE_MAP: Record<Persona, 'MEMBER' | 'SELLER' | 'SUPER_ADMIN'> = {
  CLIENT: 'MEMBER',
  CREATOR: 'SELLER',
  ADMIN: 'SUPER_ADMIN',
};

export const PERSONA_HOME: Record<Persona, string> = {
  CLIENT: '/storefront',
  CREATOR: '/merchant',
  ADMIN: '/admin',
};

export const PERSONA_EMAIL_ROLES: Record<string, Persona[]> = {
  MEMBER: ['CLIENT'],
  SELLER: ['CREATOR', 'CLIENT'],
  INSTRUCTOR: ['CREATOR', 'CLIENT'],
  SUPER_ADMIN: ['ADMIN', 'CREATOR', 'CLIENT'],
  FINANCE_ADMIN: ['ADMIN'],
  CONTENT_MODERATOR: ['ADMIN'],
  SUPPORT_STAFF: ['ADMIN'],
};

export function personaForRole(role: string | null | undefined): Persona | null {
  const normalized = (role ?? '').trim().toUpperCase();
  if (normalized === 'MEMBER') return 'CLIENT';
  if (normalized === 'SELLER' || normalized === 'INSTRUCTOR') return 'CREATOR';
  if (
    normalized === 'SUPER_ADMIN' ||
    normalized === 'FINANCE_ADMIN' ||
    normalized === 'CONTENT_MODERATOR' ||
    normalized === 'SUPPORT_STAFF'
  ) {
    return 'ADMIN';
  }
  return null;
}

/** RBAC: admins govern every route; creators may browse the client frontend. */
export function roleAllowedForPersona(role: string | null | undefined, persona: Persona): boolean {
  const normalized = (role ?? '').trim().toUpperCase();
  if (!normalized) return false;
  if (persona === 'ADMIN') {
    return [
      'SUPER_ADMIN',
      'FINANCE_ADMIN',
      'CONTENT_MODERATOR',
      'SUPPORT_STAFF',
    ].includes(normalized);
  }
  if (persona === 'CREATOR') {
    return ['SELLER', 'INSTRUCTOR'].includes(normalized) || roleAllowedForPersona(normalized, 'ADMIN');
  }
  // Client frontend is open to every signed-in persona.
  return true;
}

export const PasswordRegisterInputSchema = z.object({
  persona: PersonaEnum,
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8, 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร').max(200),
  displayName: z.string().trim().min(1).max(120),
  tenant: z.string().trim().min(1).max(120).default('default'),
  inviteCode: z.string().trim().max(120).optional(),
  next: z.string().max(500).optional(),
});
export type PasswordRegisterInput = z.infer<typeof PasswordRegisterInputSchema>;

export const PasswordLoginInputSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(200),
  tenant: z.string().trim().min(1).max(120).default('default'),
  persona: PersonaEnum.optional(),
  next: z.string().max(500).optional(),
});
export type PasswordLoginInput = z.infer<typeof PasswordLoginInputSchema>;
