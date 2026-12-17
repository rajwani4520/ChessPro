import { Capacitor } from '@capacitor/core';
import Layout from './components/Layout';
import Dashboard from './screens/Dashboard';
import Play from './screens/Play';
import Puzzles from './screens/Puzzles';
import Lessons from './screens/Lessons';
import Openings from './screens/Openings';
import Review from './screens/Review';
import History from './screens/History';
import Statistics from './screens/Statistics';
import Achievements from './screens/Achievements';
import Settings from './screens/Settings';
import About from './screens/About';
import Onboarding from './components/Onboarding';
import { useApp } from './core/store';
import AndroidApp from './android/AndroidApp';
import { isAndroidPlatform } from './android/navigation';

export default function App() {
  const { screen, settings } = useApp();
  const androidPlatform = isAndroidPlatform(
    Capacitor.isNativePlatform(),
    Capacitor.getPlatform(),
  );

  if (androidPlatform) {
    return <AndroidApp />;
  }

  return (
    <Layout>
      {screen === 'play' && <Play />}
      {screen === 'puzzles' && <Puzzles />}
      {screen === 'lessons' && <Lessons />}
      {screen === 'openings' && <Openings />}
      {screen === 'review' && <Review />}
      {screen === 'history' && <History />}
      {screen === 'statistics' && <Statistics />}
      {screen === 'achievements' && <Achievements />}
      {screen === 'settings' && <Settings />}
      {screen === 'about' && <About />}
      {screen === 'dashboard' && <Dashboard />}
      {!settings.onboardingCompleted && <Onboarding />}
    </Layout>
  );
}
