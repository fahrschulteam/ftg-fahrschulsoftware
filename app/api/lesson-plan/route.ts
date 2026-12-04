import { sharedLocations } from '@/lib/shared-core/native';
import { parseLessonPlan, PLAN_SOURCE } from '@/lib/lesson-plan';
import snapshot from '@/lib/lesson-plan-snapshot.json';

export async function GET() {
  try {
    const response = await fetch(PLAN_SOURCE, { signal: AbortSignal.timeout(8000), headers: { Accept: 'text/html' } });
    if (!response.ok) throw Error('Plan unavailable');
    const plan = parseLessonPlan(await response.text());
    return Response.json({ plan: await sharedLocations(plan), source: PLAN_SOURCE, fetchedAt: new Date().toISOString(), fallback: false }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.warn('Unterrichtsplan: using saved copy:', error instanceof Error ? error.message : 'Fetch failed');
    return Response.json({ plan: await sharedLocations(snapshot.plan), source: PLAN_SOURCE, fetchedAt: snapshot.importedAt, fallback: true }, { headers: { 'Cache-Control': 'no-store' } });
  }
}
