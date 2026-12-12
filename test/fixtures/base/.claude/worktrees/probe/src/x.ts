// A task worktree: full of violations on purpose, and must never be reported.
async function probe(): Promise<void> {}
probe();
const unusedProbe: any = 1;
