import { ComingSoon } from '@/components/ComingSoon';
import { PageHeader } from '@/components/PageHeader';

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Painel" description="Os números que importam para o seu caixa." />
      <ComingSoon message="O painel chega em breve." />
    </>
  );
}
