import { z } from 'zod';

export const healthResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), database: z.literal('up') }),
  z.object({ status: z.literal('error'), database: z.literal('down') }),
]);

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const apiErrorSchema = z.object({ error: z.string() });

export type ApiError = z.infer<typeof apiErrorSchema>;
