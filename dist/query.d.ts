import { QueryClient } from "@tanstack/react-query";
/**
 * Returns a query client with the shared defaults (APP-12): an answer stays
 * fresh for 30 seconds, and only a network failure is retried, at most
 * twice, because a refused, malformed or late answer does not change on a
 * retry.
 */
export declare function makeQueryClient(): QueryClient;
