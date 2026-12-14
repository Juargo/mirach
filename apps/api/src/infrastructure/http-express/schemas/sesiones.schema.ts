import { z } from 'zod';

export const sesionesErrorResponseSchema = z
  .object({
    message: z.string(),
    code: z
      .enum(['CUENTA_ANONIMA'])
      .describe(
        'CUENTA_ANONIMA: the account has no Apple, Google or password to sign in again, so closing its sessions would lose its data. Link it first.',
      ),
  })
  .meta({
    id: 'SesionesErrorResponse',
    description: '409 body of DELETE /api/sesiones.',
  });
