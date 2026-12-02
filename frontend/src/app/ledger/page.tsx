import { ComingSoon } from '@/components/ComingSoon';
import { PageHeader } from '@/components/PageHeader';

export default function LedgerPage() {
  return (
    <>
      <PageHeader title="Livro-caixa" description="Todos os lançamentos, com busca e filtros." />
      <ComingSoon message="O livro-caixa chega em breve." />
    </>
  );
}
