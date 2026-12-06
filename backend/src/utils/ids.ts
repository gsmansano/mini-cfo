import { z } from 'zod';

export const isId = (id: string | undefined): id is string => z.guid().safeParse(id).success;
