import { RPC_ERROR_MESSAGES } from "@/types/app";

/**
 * Maps a Postgres error raised by a checked function ("CCxxx: detail") to a
 * safe, user-facing message. Unknown errors pass through their message —
 * those never contain secrets.
 */
export function describeRpcError(error: { message: string } | null | undefined): string {
  if (!error?.message) return "Something went wrong. Please try again.";
  const match = /^(CC\d{3}):/.exec(error.message);
  if (!match) return error.message;
  const code = match[1] as keyof typeof RPC_ERROR_MESSAGES;
  const friendly = RPC_ERROR_MESSAGES[code];
  const detail = error.message.slice(match[0].length).trim();
  return detail ? `${friendly} (${detail})` : friendly;
}
