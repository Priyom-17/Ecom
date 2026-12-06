# TechMania · Ecom

Preview: https://ecom-preview.onrender.com
Store management: https://ecom-preview.onrender.com/manage

## Deploy and operate the preview

Render builds the root Dockerfile on branch `ecom-client-readiness`. Configure
`MONGO_URL`, `JWT_SECRET` and `JWT_REFRESH_SECRET` in Render. Use `/api/health`
as the health check. Keep Atlas limited to approved network ranges. Set
`SEED_PREVIEW_CATALOG=true` only for the preview database.

Sign in as the existing administrator and open Manage store. Add or edit catalog
entries, archive demo products, and process orders through processing, shipped and
delivered. When marking an order shipped, enter the courier tracking number if available.
Cancel pending or processing orders from Manage store. New orders restore the stock
recorded as reserved at checkout. Review stock manually for older cancelled orders.
Archived products remain referenced by previous orders.

## Demo catalog sources

Prices are reference snapshots in BDT. Confirm stock, pricing and image usage rights
with the merchant before publishing a commercial catalog.

- Logitech M185: https://www.startech.com.bd/logitech-m185
- TP-Link Archer C6: https://www.startech.com.bd/tp-link-archer-c6-ac1200-gigabit-router
- JBL Go 4: https://www.startech.com.bd/jbl-go-4-portable-bluetooth-speaker
- Kingston NV3: https://www.startech.com.bd/kingston-nv3-500gb-nvme-ssd

## Production handover

Replace preview contact details, catalog and draft terms with approved merchant
information. Verify stock, courier coverage and fulfillment procedures. Checkout is cash on delivery only. Confirm who handles dispatch, delivery disputes
and returns. Configure a verified email provider if email notifications are used,
and confirm the production hosting and database backup arrangements. Run a
browser purchase and administrator fulfillment check before opening to customers.

To roll back, select the previous successful release in Render. Preserve database
records and back up Atlas before any destructive migration.
