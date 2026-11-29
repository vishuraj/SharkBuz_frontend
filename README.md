# SharkBuz Frontend

[![CI](https://github.com/vishuraj/SharkBuz_frontend/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/vishuraj/SharkBuz_frontend/actions/workflows/ci.yml) [![Deploy](https://github.com/vishuraj/SharkBuz_frontend/actions/workflows/deploy.yml/badge.svg?branch=master)](https://github.com/vishuraj/SharkBuz_frontend/actions/workflows/deploy.yml)

This is the React 18 + TypeScript (Vite) app for SharkBuz: the storefront, the Konva design studio, checkout, customer accounts and the operations portal. The API lives in [SharkBuz_backend](https://github.com/vishuraj/SharkBuz_backend).

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173 (proxies /api to the backend on :8080)
npm run build    # type-check + production build into dist/
```

## Branches and deployment

| Branch | Purpose | GitHub Actions |
|---|---|---|
| `develop` | Feature commits and pushes | `CI` type-checks and builds |
| `master` | Release branch. Merge `develop` into it with a pull request. | `Deploy to Oracle Cloud` runs on merge |

The deploy workflow does the following:

1. Builds `dist/`.
2. Uploads it to `/var/www/sharkbuz/releases/<commit>` on the Oracle Cloud instance.
3. Switches `/var/www/sharkbuz/current` to the new release in one atomic step and keeps the last 5 releases.
4. Smoke-tests the public site.

Nginx serves the files and proxies `/api` to the backend service.

Repository secrets are the same as for the backend: `OCI_HOST`, `OCI_USER`, `OCI_SSH_PRIVATE_KEY` and `OCI_SSH_KNOWN_HOSTS`. The optional repository variable `DEPLOY_DOMAIN` sets the domain for the smoke test (default `finbridge.qrconnect360.com`). Server setup is done once with the backend's `deploy/bootstrap-server.sh`.
