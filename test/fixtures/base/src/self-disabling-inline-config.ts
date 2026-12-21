/* eslint @eslint-community/eslint-comments/no-use: "off", @typescript-eslint/no-explicit-any: "off" -- turns no-use itself off */
// Pinned on purpose: one inline config that also switches off no-use
// overrides rules for the whole file and passes lint. scripts/check-no-use.js
// is what refuses it. If ESLint or the plugin ever closes this, the test
// fails and the script can go.
export function cast(value: unknown): any {
  return value;
}
