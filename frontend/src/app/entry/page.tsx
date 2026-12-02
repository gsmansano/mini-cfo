import { ComingSoon } from '@/components/ComingSoon';
import { PageHeader } from '@/components/PageHeader';

export default function EntryPage() {
  return (
    <>
      <PageHeader title="Lançar" description="Registre uma entrada ou saída em poucos segundos." />
      <ComingSoon message="O formulário de lançamento chega na próxima etapa." />
    </>
  );
}
