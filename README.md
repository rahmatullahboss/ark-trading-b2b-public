# ARK Trading B2B

Public source snapshot for the ARK Trading website. Astro, React, Hono and Cloudflare Workers.

## Local QA

Node.js 22.12 or newer; run npm ci and npm run ci. For Chromium SEO QA, run npx playwright install chromium and npm run test:e2e:seo.

The public repository is not the production deployment target. Cloudflare binding IDs are local placeholders, and real credentials must be configured privately. Do not deploy against production from this repository. Internal business documents, historical PR data, private operational scripts and local database state are excluded. No additional source-code license is granted by this publication.
