/** Shared helpers for load-bot-picture tests. */

/** Runs `run` with console.error captured, and returns what was logged. */
export async function loggedErrors(
  run: () => Promise<void>,
): Promise<Array<string>> {
  const realError = console.error;
  const logged: Array<string> = [];
  console.error = (...args: Array<unknown>) => {
    logged.push(args.join(" "));
  };

  try {
    await run();
  } finally {
    console.error = realError;
  }
  return logged;
}

/** A local server answering every request with `respond`; counts the requests it got. */
export function localServer(respond: () => Response) {
  const state = { requests: 0 };
  const server = Deno.serve({ port: 0, onListen: () => {} }, () => {
    state.requests += 1;
    return respond();
  });
  return {
    state,
    url: `http://localhost:${server.addr.port}`,
    stop: () => server.shutdown(),
  };
}
