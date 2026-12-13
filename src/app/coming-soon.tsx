import { useLocalSearchParams } from 'expo-router';

import ComingSoonScreen from '@/screens/ComingSoonScreen';
import { isCueFeatureId } from '@/features';

export default function ComingSoonRoute() {
  const { feature } = useLocalSearchParams<{ feature?: string }>();
  const featureId = typeof feature === 'string' && isCueFeatureId(feature) ? feature : 'tools';

  return <ComingSoonScreen featureId={featureId} />;
}
