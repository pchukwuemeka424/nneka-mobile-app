/** Session-local flag: auth forms are only reachable after welcome this launch. */
let welcomeSeenThisLaunch = false;

export function markWelcomeSeen() {
  welcomeSeenThisLaunch = true;
}

export function hasSeenWelcomeThisLaunch() {
  return welcomeSeenThisLaunch;
}
