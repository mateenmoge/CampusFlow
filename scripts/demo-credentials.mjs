export function requireDemoPassword() {
  const password = process.env.DEMO_PASSWORD
  if (!password) {
    throw new Error('Set DEMO_PASSWORD in your local environment before running this script.')
  }
  return password
}
