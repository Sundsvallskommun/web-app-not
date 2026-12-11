import ErrandLoader from '@components/errand/errand-loader.component';

interface ArendePageProps {
  params: Promise<{ errandNumber: string }>;
}

export default async function ArendePage({ params }: ArendePageProps) {
  const { errandNumber } = await params;
  return <ErrandLoader errandNumber={errandNumber} />;
}
