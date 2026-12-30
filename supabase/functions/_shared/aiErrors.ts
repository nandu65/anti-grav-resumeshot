// Turns failures into words a person can act on. Provider details stay in the logs.

/** An error whose message was written for the user. */
export class UserError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

export function describeError(error: unknown): { message: string; status: number } {
  if (error instanceof UserError) return { message: error.message, status: error.status };
  const category = (error as { category?: string } | null)?.category;
  if (category === "rate_limited") {
    return { message: "Our AI is very busy right now. Please try again in a minute.", status: 429 };
  }
  if (category === "timeout") {
    return { message: "That took too long. Please try again.", status: 504 };
  }
  if (category) {
    return { message: "Our AI couldn't answer just now. Please try again in a few minutes.", status: 503 };
  }
  return { message: "Something went wrong. Please try again.", status: 500 };
}

/** Plenty for normal use, and it stops one account from running up the AI bill. */
export const HOURLY_LIMIT_MESSAGE = "You've used this a lot in the last hour. Please try again a little later.";
