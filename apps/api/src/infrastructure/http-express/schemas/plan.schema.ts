import { z } from 'zod';

/**
 * Response contract for `GET /api/plan` (ADR-012 §2, ADR-015 §2). `.strict()`
 * → additionalProperties: false.
 */
export const planResponseSchema = z
  .object({
    plan: z
      .enum(['gratis', 'plus'])
      .describe('Plan in force for the session user (PLA-01).'),
    origen: z
      .enum([
        'suscripcion',
        'prueba',
        'tester_vitalicio',
        'fundador',
        'lanzamiento',
      ])
      .nullable()
      .describe(
        'Where Plus comes from: a store subscription, the trial granted by the API, the lifetime grant of a tester, the Fundador purchase, ' +
          'or `lanzamiento` while billing is not turned on yet and every account has Plus. ' +
          'With more than one in force, the one that lasts longest. null on the free plan.',
      ),
    venceEn: z
      .string()
      .nullable()
      .meta({
        description:
          'When Plus ends (ISO-8601 UTC timestamp): the renewal date of a subscription that renews, or the last day of a cancelled subscription or a trial. ' +
          'null on the free plan and when Plus never expires.',
        example: '2027-01-10T12:00:00.000Z',
      }),
    renueva: z
      .boolean()
      .describe(
        'true only when a store subscription will be charged again at `venceEn`.',
      ),
    producto: z.string().nullable().meta({
      description:
        'Store product identifier of the subscription. null for any other origin.',
      example: 'plus_anual',
    }),
    tienda: z
      .enum(['app_store', 'play_store'])
      .nullable()
      .describe(
        'Store that bills the subscription, where the user cancels it (PLA-04). null for any other origin.',
      ),
    prueba: z
      .object({
        venceEn: z.string().meta({
          description: 'When the trial ends or ended (ISO-8601 UTC timestamp).',
          example: '2027-01-10T12:00:00.000Z',
        }),
        vigente: z
          .boolean()
          .describe(
            'true while the trial is running; false once it ended (the app explains the move to the free plan, PLA-09).',
          ),
        avisoDiasRestantes: z
          .number()
          .int()
          .nullable()
          .describe(
            'Days left, rounded up, only when the trial is what gives Plus and ends within the notice period: the app shows "Tu prueba Plus termina en N días" (PLA-09). null otherwise.',
          ),
      })
      .strict()
      .nullable()
      .describe(
        'The trial of the account (PLA-02): it starts when the account is created, or when billing is turned on for an account that already existed. ' +
          'null while billing is not turned on, and when the account has no trial.',
      ),
    fundador: z
      .object({
        cuposTotales: z
          .number()
          .int()
          .describe('Seats of the Fundador plan (PLA-10).'),
        cuposDisponibles: z
          .number()
          .int()
          .describe(
            'Seats left, never negative. At 0 the app stops offering the Fundador purchase.',
          ),
      })
      .strict()
      .nullable()
      .describe(
        'Seats of the Fundador plan, a one-time purchase that gives Plus for life (PLA-10). null when it is not on sale.',
      ),
    bancos: z
      .object({
        maximo: z
          .number()
          .int()
          .describe(
            'Banks the free plan imports statements from (IMP-24, S15).',
          ),
        usados: z
          .array(z.string())
          .describe(
            'Names of the banks that count for the account: the first `maximo` banks it imported from, by the creation of their first account, in that order. ' +
              'The account of hand-registered movements is not a bank. Importing from any other bank needs Plus.',
          ),
      })
      .strict()
      .nullable()
      .describe(
        'The banks of the free plan (IMP-24): lets the app explain the limit before the file is chosen. null with Plus, which has no limit.',
      ),
  })
  .strict()
  .meta({
    id: 'PlanResponse',
    description:
      'GET /api/plan — the plan of the session user, decided by the API (ADR-012, ADR-015).',
  });
