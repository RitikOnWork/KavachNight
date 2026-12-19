# KavachNight

KavachNight is a frontend/backend monorepo for an autonomous cold-wave and
night-shift incident guardian.

## Repository structure

```text
KavachNight/
  frontend/        React + Vite + TypeScript application
  backend/         AWS backend implementation (planned)
  docs/            Shared API contract, deployment, and demo documentation
  amplify.yml      AWS Amplify Hosting build
  amplify-rewrites.json
  LICENSE
```

## Frontend

The complete frontend is in [`frontend/`](./frontend).

```bash
npm run frontend:install
npm run frontend:dev
```

The root scripts use `npm --prefix frontend`:

```bash
npm run frontend:build
npm run frontend:lint
npm run frontend:format:check
```

See [`frontend/README.md`](./frontend/README.md) for application details.

## Backend

The backend folder is ready for the AWS implementation. Its planned structure
is documented in [`backend/README.md`](./backend/README.md).

Frontend/backend integration is defined in:

- [`docs/API_CONTRACT.md`](./docs/API_CONTRACT.md)
- [`docs/POLLING_STRATEGY.md`](./docs/POLLING_STRATEGY.md)

## Deployment

`amplify.yml` builds `frontend/` and publishes `frontend/dist`.
`amplify-rewrites.json` contains the React Router SPA rewrite rule.

## License

MIT. See [LICENSE](./LICENSE).
