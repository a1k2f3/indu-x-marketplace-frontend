import { Suspense } from 'react';
import { ServiceDetails } from '@/components/service-details';

export default function ServiceDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<main className="dashboard-shell min-h-screen p-6 text-slate-600">Loading service details…</main>}>
      <ServiceDetailsRoute params={params} />
    </Suspense>
  );
}

async function ServiceDetailsRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ServiceDetails serviceId={id} />;
}
