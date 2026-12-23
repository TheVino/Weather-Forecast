/** Runs `job` one at a time. Calls made while it runs collapse into exactly one follow-up run. */
export function coalesce(job: () => Promise<void>): () => Promise<void> {
  let running = false;
  let pending = false;
  return async () => {
    if (running) { pending = true; return; }
    running = true;
    try {
      do {
        pending = false;
        await job();
      } while (pending);
    } finally {
      running = false;
    }
  };
}
