import type { CodePlugin } from "./createApp";

/** Only the explicit --code entry imports this composition root. */
export const profiles: Record<string, () => Promise<CodePlugin[]>> = {
  default: async () => [],
};
