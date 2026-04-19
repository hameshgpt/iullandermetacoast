import { AppUser } from '../db/with-db-session';
import { AppErrorCodes, ApiErrorResponse } from '../validators/shared';

// Immutable Capability Map
export const permissions = {
  leads: {
    readOwn: ['AGENT', 'MANAGER', 'ADMIN', 'OPS'],
    create:  ['AGENT', 'MANAGER', 'ADMIN'],
    update:  ['AGENT', 'MANAGER', 'ADMIN'],
    assign:  ['MANAGER', 'ADMIN', 'OPS'],
  },
  clients: {
    readOwn: ['AGENT', 'MANAGER', 'ADMIN', 'OPS'],
    create:  ['AGENT', 'MANAGER', 'ADMIN'],
    update:  ['AGENT', 'MANAGER', 'ADMIN'],
  },
  applications: {
    readOwn: ['AGENT', 'MANAGER', 'ADMIN', 'OPS'],
    create:  ['AGENT', 'MANAGER', 'ADMIN'],
    update:  ['AGENT', 'MANAGER', 'ADMIN'],
  },
  policies: {
    read:   ['AGENT', 'MANAGER', 'ADMIN', 'OPS'],
    create: ['ADMIN', 'OPS'],
    update: ['ADMIN', 'OPS'],
  },
  commissions: {
    read:   ['AGENT', 'MANAGER', 'ADMIN', 'OPS'],
    update: ['ADMIN', 'OPS'],
  },
  imports: {
    manage: ['ADMIN', 'OPS'],
  },
  tasks: {
    readOwn: ['AGENT', 'MANAGER', 'ADMIN', 'OPS'],
    create:  ['AGENT', 'MANAGER', 'ADMIN', 'OPS'],
    update:  ['AGENT', 'MANAGER', 'ADMIN', 'OPS'],
    assign:  ['MANAGER', 'ADMIN', 'OPS'],
  },
  notes: {
    readOwn: ['AGENT', 'MANAGER', 'ADMIN', 'OPS'],
    create:  ['AGENT', 'MANAGER', 'ADMIN', 'OPS'],
    update:  ['AGENT', 'MANAGER', 'ADMIN', 'OPS'],
  },
  documents: {
    readOwn: ['AGENT', 'MANAGER', 'ADMIN', 'OPS'],
    create:  ['AGENT', 'MANAGER', 'ADMIN', 'OPS'],
    update:  ['MANAGER', 'ADMIN', 'OPS'],
  },
  recruiting: {
    manage: ['RECRUITER', 'ADMIN'],
  }
} as const;

export function requireCapability(user: AppUser, allowedRoles: readonly string[]) {
    if (!allowedRoles.includes(user.role)) {
         throw new ApiErrorResponse('Insufficient capabilities for this action.', AppErrorCodes.FORBIDDEN, 403);
    }
}
