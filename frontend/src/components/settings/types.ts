import type { useCategoryManagement } from '@/hooks/useCategoryManagement';
import type { OpenForm } from './openForm';

export type Manage = ReturnType<typeof useCategoryManagement>;

export interface PanelProps {
  manage: Manage;
  open: OpenForm | null;
  setOpen: (open: OpenForm | null) => void;
  notify: (text: string) => void;
}
