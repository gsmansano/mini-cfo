import { ComingSoon } from '@/components/ComingSoon';
import { PageHeader } from '@/components/PageHeader';

export default function ReviewPage() {
  return (
    <>
      <PageHeader title="Revisão" description="Lançamentos da equipe aguardando sua aprovação." />
      <ComingSoon message="A fila de revisão chega em breve." />
    </>
  );
}
