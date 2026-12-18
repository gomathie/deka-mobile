import { Redirect } from 'expo-router';

// The "New" menu opens a sheet over the current screen (see _layout). This
// file only gives the menu its place in the bar; a link straight here goes Home.
export default function New() {
  return <Redirect href="/" />;
}
