"use client";

import type { BusinessInfo } from '@/lib/business';
import { useApiQuery } from './useApiQuery';

export function useBusiness() {
  return useApiQuery<BusinessInfo>('/business');
}
