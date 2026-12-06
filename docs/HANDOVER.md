# Client handover

## Administrator setup

Register the intended staff email through the storefront. An authorized database
operator should confirm that exact account in the correct database, then promote
it by setting `role: 1` on its record in the `users` collection. Sign out and
back in to expose the management link. Set the role back to 0 when removing
access. The API checks the database role for each administrator request.

## Daily store operations

1. Open **Manage store** at `/manage`. Set a consistent category name, price,
   stock count, and approved HTTPS product image for each listing.
2. Archive discontinued products to hide them from shoppers while keeping order
   history. Set stock explicitly on older listings marked **Stock untracked**.
3. Review new orders and verify the phone, address, delivery fee, and total due.
   Advance orders to **processing**, **shipped**, then **delivered**. Record a
   courier tracking number at shipment when available.
4. Cancel orders before shipment using the order action. The app restores stock
   reserved for that order. Reconcile older orders that predate reservations
   against physical inventory. Handle post-shipment exceptions with the courier.
5. Reconcile delivered orders against the courier's cash collection report.
   My Orders shows the customer the current status and tracking number.

Order email uses the configured SMTP sender. Verify delivery to both a customer
test inbox and the store inbox. SMTP failures appear in server logs and leave
the confirmed order available through the application.

## Render preview release

The existing preview was documented as a Docker web service linked to
`ecom-client-readiness`. In Render, select the verified delivery branch on
that service, confirm the root Dockerfile and `/api/health` health check, and
deploy the verified commit. Keep a separate preview database and test inboxes.
Confirm health returns the full Git commit from Render before testing.

Check the storefront, search and filters, sign-up and sign-in, profile update,
stock decrement, duplicate checkout, customer cancellation, staff access and
fulfillment against designated preview accounts and products. Run one checkout
on a small viewport and one on desktop. Confirm cancellation restores inventory,
and check that a customer receives 403 on the admin API. Record order IDs
and outcomes without collecting addresses, tokens or contact details.

If a release fails, use Render's rollback to a previously successful revision and
verify readiness and catalog reads. Back up MongoDB before migrations and rehearse
restore using a separate database. Keep orders and catalog references during rollback.

## Merchant sign-off

Approve the catalog, image rights, service areas and fees, merchant contact
details, returns policy, and courier settlement procedures. Keep preview seed
data out of the live catalog. Configure backup retention and restricted database
access, and confirm with the repository owner that credentials ever committed in
historical environment files have been rotated. Record ownership of Render,
MongoDB, the SMTP sender and the storefront domain before launch.
