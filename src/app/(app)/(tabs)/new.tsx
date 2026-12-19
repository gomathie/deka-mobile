import { Redirect } from 'expo-router';

// The New button opens a sheet over the current screen (see _layout) and
// needs no screen. An old link straight here goes Home.
export default function New() {
  return <Redirect href="/" />;
}
