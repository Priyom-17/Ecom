# TechMania

TechMania is a Bangladesh technology storefront with catalog browsing, a
persistent cart, customer accounts, and store management. Customers pay in BDT
on delivery. The courier collects the amount shown on the order.

- [API reference](docs/API.md)
- [Administrator and client handover guide](docs/HANDOVER.md)
- [Delivery checklist and verification](PROJECT_COMPLETION.md)
- [Existing Render preview](https://ecom-preview.onrender.com)

## Installation

Use Node.js 22, npm, and a MongoDB replica set. Atlas clusters and a local MongoDB
8 replica set support the transactions used to reserve and restore inventory.

```sh
npm --prefix client ci
npm --prefix server ci
cp server/.env.example server/.env
```

Set `MONGO_URL` and `JWT_SECRET` in `server/.env`. Generate a secret with
`openssl rand -hex 32`. For a disposable local replica set, you can use Docker:

```sh
docker run -d --name techmania-mongo -p 127.0.0.1:27029:27017 mongo:8.0 --replSet rs0 --bind_ip_all
docker exec techmania-mongo mongosh --quiet --eval 'rs.initiate()'
```

Once MongoDB elects a primary, use
`mongodb://127.0.0.1:27029/techmania?replicaSet=rs0&directConnection=true`
as the local connection string. Set `SEED_PREVIEW_CATALOG=true` on a disposable
local database when you want sample products.

```sh
CI=true npm --prefix client run build
npm --prefix server start
```

Open [the local storefront](http://localhost:8080). The Express service serves
both the React build and API. For live frontend editing, start the server with
`CLIENT_ORIGIN=http://localhost:3000` and run
`REACT_APP_API=http://localhost:8080 npm --prefix client start`.

## Configuration

| Name | Purpose |
| --- | --- |
| `MONGO_URL` | Required runtime connection string with a database name. Use a dedicated service user and a replica set. |
| `JWT_SECRET` | Required signing secret of at least 32 bytes. Rotation invalidates existing sessions. |
| `PORT` | HTTP port, default 8080. Render supplies a service port. |
| `CLIENT_ORIGIN` | Optional exact origin for a separately hosted frontend. Leave blank for same-origin deployment. |
| `REACT_APP_API` | Build-time API origin for a separately hosted frontend. Leave blank for the Docker image. |
| `SEED_PREVIEW_CATALOG` | Optional opt-in for sample products on a preview or disposable database. |
| `EMAIL_USER`, `EMAIL_PASS` | Optional SMTP credentials. Configure both to send order confirmations. |
| `ADMIN_EMAIL` | Optional destination for new-order notifications. |
| `SMTP_HOST`, `SMTP_PORT` | Optional SMTP host and port. Default Gmail on 465. Other ports use STARTTLS. |
| `RENDER_GIT_COMMIT` | Render-provided release revision, returned by the readiness endpoint. |

Store deployment secrets in Render and keep local settings in the ignored
`server/.env`. The browser bundle uses only the public API origin.

## Verification

```sh
CI=true npm --prefix client test -- --watchAll=false --runInBand
TEST_MONGO_URL='mongodb://127.0.0.1:27029/?replicaSet=rs0&directConnection=true' npm --prefix server test
CI=true npm --prefix client run build
docker build -t techmania .
```

The API suite generates its own test database and drops that database after the
run. Always use a dedicated test cluster or local replica set for the suite.
