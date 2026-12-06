# TechMania delivery checklist

Delivery branch `ecom-production-delivery` starts at `eb5183f`, the tip of
`ecom-client-readiness` and a descendant of `master` (`1d9419a`) by 20
commits. `backend` and `frontend` are ancestors of master. `check` and
`frontnew` have separate histories. Original refs are preserved.

| Milestone | Acceptance criteria | Verification |
| --- | --- | --- |
| Catalog and browsing | Product detail, category, search, price and availability filters; admin can manage visibility | Passed Jest search/filter and API catalog/archive tests; Chromium verified category selection and administrator product creation |
| Cart and COD | Persistent quantities; valid delivery; server prices and fees; repeat requests reserve once | Passed Jest cart and API retry/concurrency tests; Chromium placed a COD order |
| Customer accounts | Register, sign in and out, edit profile, list and cancel own orders | Passed API profile isolation, customer authorization and Chromium account/order workflow |
| Fulfillment and stock | Admin-only catalog and order controls; valid status transitions; concurrent orders cannot oversell; cancellation restores once | Passed five MongoDB 8 replica-set integration tests including partial rollback, simultaneous orders and cancellation, stale stock edits, and shipment tracking |
| Notifications | Checkout sends configured customer and store email; order state available in UI | Checkout confirmation and store notification implemented with configurable SMTP; live inbox delivery requires preview SMTP access |
| Security and legacy data | Validate inputs and permissions; preserve old orders; protect configuration; review history and dependencies | Runtime npm audits report zero known vulnerabilities. Request validation, login throttling and authorization tested. Historical environment files were tracked. Rotation needs owner verification. |
| Responsive storefront | Verify browsing and checkout at mobile and desktop sizes | Local Chromium verified customer workflow at 390px and admin workflow at 1440px |
| Automated quality | Frontend Jest, real replica-set API tests, CI build and container build pass | Fixed baseline Axios/Jest and CI lint failures. Two Jest tests, five MongoDB integration tests and CI production client build passed. Docker registry access still being checked. |
| GitHub and Render | Delivery ref matches verified commit; preview serves that revision; run customer/admin workflow against preview data | GitHub branch prepared. Cloud proxy denied requests to the existing Render preview and dashboard. The network settings confirmation did not complete and no Render deployment identity is bound. |
| Handover | Installation, environment, API, operator and release documentation | README, API reference, administrator and client handover guide completed |
