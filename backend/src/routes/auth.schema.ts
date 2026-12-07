import { z } from 'zod';

export const loginSchema = z.strictObject({
  username: z.string().trim().toLowerCase().min(1).max(40),
  password: z.string().min(1).max(200),
});

export type LoginInput = z.infer<typeof loginSchema>;
