import { Redirect } from 'expo-router';

/** Auth group entry → welcome landing (login is opt-in from welcome). */
export default function AuthIndex() {
  return <Redirect href="/welcome" />;
}
