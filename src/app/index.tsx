import OnboardingScreen from '@/screens/OnboardingScreen';
import HomeScreen from '@/screens/HomeScreen';
import { useCueTheme } from '@/theme/ThemeProvider';

export default function IndexRoute() {
  const { onboardingComplete } = useCueTheme();
  return onboardingComplete ? <HomeScreen /> : <OnboardingScreen />;
}
