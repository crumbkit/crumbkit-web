import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "./fetch.js";
/**
 * Returns a query client with the shared defaults (APP-12): an answer stays
 * fresh for 30 seconds, and only a network failure is retried, at most
 * twice, because a refused, malformed or late answer does not change on a
 * retry.
 */
export function makeQueryClient() {
    return new QueryClient({
        defaultOptions: {
            queries: {
                staleTime: 30_000,
                retry: (failureCount, error) => failureCount < 2 && error instanceof ApiError && error.failure.kind === "network",
            },
        },
    });
}
