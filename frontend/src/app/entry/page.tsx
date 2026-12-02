import { PageHeader } from '@/components/PageHeader';
import { QuickEntryScreen } from '@/components/entry/QuickEntryScreen';

export default function EntryPage() {
  return (
    <>
      <PageHeader title="Lançar" description="Registre uma entrada ou saída em poucos segundos." />
      <QuickEntryScreen />
    </>
  );
}
