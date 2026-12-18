import { Screen } from '@/components/screen';
import { EmptyState } from '@/components/state-views';

// Why a placeholder: the prototype screens were removed (lead, 2026-12-18);
// release 1 screens wait for the owner's approval of the mockup.
export default function Home() {
  return (
    <Screen>
      <EmptyState icon="construct-outline" title="DEKA" message="Screens come after the design is approved." />
    </Screen>
  );
}
