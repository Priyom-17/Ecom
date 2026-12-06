# HTTP API

The API serves JSON under `/api`. Use `Authorization: Bearer <accestoken>`
for protected endpoints. Sessions expire after one day. The login response
retains the existing `accestoken` field for client compatibility.

| Method and path | Access | Description |
| --- | --- | --- |
| GET /api/health | Public | Pings MongoDB and returns readiness and the deployed revision. Returns 503 if unavailable. |
| GET /api/v1/products/productData | Public | Active products with price, category, and known stock. |
| POST /api/v1/auth/register | Public | Create a customer from name, email, password, phone, and optional address. |
| POST /api/v1/auth/login | Public | Authenticate by email and password. |
| GET /api/v1/auth/profile | Customer | Read the account name, email, phone, and address. |
| PATCH /api/v1/auth/profile | Customer | Update name, phone, and address. |
| GET /api/v1/auth/orders | Customer | List the caller's orders, most recent first. |
| POST /api/v1/auth/confirm-order | Customer | Create or replay an order with cash on delivery. |
| POST /api/v1/auth/orders/:id/cancel | Owner | Cancel a pending or processing order. |
| GET /api/v1/auth/product-stats | Public | Aggregated delivered units by product. |
| GET /api/v1/admin/products | Admin | List products, including archived items. |
| POST /api/v1/admin/products | Admin | Create a product from name, description, price and optional image, category, and stock. |
| PUT /api/v1/admin/products/:id | Admin | Update the specified product fields. |
| PATCH /api/v1/admin/products/:id | Admin | Set `archived` to a boolean. |
| GET /api/v1/admin/orders | Admin | Read the most recent 100 orders with customer and delivery details. |
| PATCH /api/v1/admin/orders/:id | Admin | Advance to processing, shipped, or delivered. An optional tracking number may accompany shipment. |
| POST /api/v1/admin/orders/:id/cancel | Admin | Cancel a pending or processing order. |

An example checkout request:

```json
{
  "checkoutKey": "5f45d514-273b-457a-825a-9c724b98ae3f",
  "paymentMethod": "cod",
  "delivery": {"zone": "dhaka", "address": "12 Example Road, Dhaka", "phone": "01700000000"},
  "order": {"items": [{"productId": "000000000000000000000104", "quantity": 1}]}
}
```

Use a fresh UUID per checkout and reuse it for retries of the same request.
Checkout returns 201 when created, 200 on replay, and 409 for a changed replay
or unavailable items. Prices come from the catalog. Delivery costs ৳60 in
`dhaka` and ৳120 in `nationwide`. Invalid inputs return 400, missing or
invalid sessions return 401, and customers calling admin endpoints receive 403.
The authentication endpoints return 429 when the attempt limit is exceeded.
