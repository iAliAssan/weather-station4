// default open-next.config.ts file created for @opennextjs/cloudflare
//
// No incrementalCache override: the R2 incremental cache was removed along
// with every other R2 binding (free-tier-only deployment). The app has no
// ISR/`revalidate` usage — all routes are dynamic — so the default no-op
// incremental cache is sufficient and nothing is lost.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({});
