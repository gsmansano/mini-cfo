import { PageHeader } from '@/components/PageHeader';
import { ReviewScreen } from '@/components/review/ReviewScreen';

export default function ReviewPage() {
  return (
    <>
      <PageHeader title="Revisão" description="Lançamentos da equipe aguardando sua aprovação. A decisão é definitiva." />
      <ReviewScreen />
    </>
  );
}
