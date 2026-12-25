import { Redirect } from 'expo-router';

/** App entry → welcome landing (not login). */
export default function RootIndex() {
  return <Redirect href="/welcome" />;
}
