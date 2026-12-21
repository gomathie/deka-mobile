import { Redirect } from 'expo-router';

// An unknown address (an old link, a push for a screen not built yet) opens Home.
export default function NotFound() {
  return <Redirect href="/" />;
}
