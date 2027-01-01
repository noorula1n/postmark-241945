# POSTMARK | The Letter Nobody Wrote

CS-301L · Individual practical examination

The paper defines the postal laws. The offices, procedures and letters are fictional. Retain this directory, including .github, as the first revision of a private repository.

## First launch

Use Node.js 22.12 or later in the 22 series, or Node.js 24 with npm. Open a terminal in this directory.

    npm ci
    npm run check
    npm run build
    npm test
    npm start

Visit http://127.0.0.1:3000/ and open three separate browser profiles. Use the same hearing identifier in each profile. Choose one to forty lowercase letters, digits or hyphens.

| Desk | Local password | Responsibility |
|---|---|---|
| clerk | clerk-local | Opening and deliveries |
| inspector | inspector-local | Transcript review |
| judge | judge-local | Publication |

Use this single-process SQL.js profile on a private computer. It writes postmark.sqlite locally. The network profile below uses generated credentials, a separate database and the printing press. Use one charter per working database.

## Hearing records

While the service is running, open a second terminal in this directory. Use a fresh hearing identifier on every run.

    npm run smoke
    node scripts/field.cjs data/morning.json harbour
    node scripts/replay.cjs exports/harbour.json 2
    node scripts/replay.cjs exports/harbour.json
    node scripts/ferry.cjs dock-east east
    node scripts/ferry.cjs dock-west west
    npm run load

The field client signs in each desk and writes the accepted journal to exports. The optional integer in replay selects a decision version. The ferry client submits a pair of annotation operations. Import ops/Postmark.postman_collection.json into Postman and set base, role, password and hearing in the collection. Use Sign in after changing desks.

## Second charter

Stop the local server. Set CHARTER_FILE to data/mirror.json and DB_FILE to mirror.sqlite. In Bash run

    CHARTER_FILE=data/mirror.json DB_FILE=mirror.sqlite npm start

In PowerShell run

    $env:CHARTER_FILE="data/mirror.json"
    $env:DB_FILE="mirror.sqlite"
    npm start

In the second terminal use export CHARTER_FILE=data/mirror.json in Bash or $env:CHARTER_FILE="data/mirror.json" in PowerShell before these commands.

    node scripts/field.cjs data/evening.json dusk
    node scripts/replay.cjs exports/dusk.json

Return to fresh shells to restore the default charter. The smoke client uses the morning rehearsal.

## Laboratory

These commands use the built server modules and can run without an HTTP service. Letters follow the order of the selected JSON document. Commands write JSON to standard output.

    node scripts/ruling.cjs data/quay.json rules
    node scripts/ruling.cjs data/quay.json word 00000000
    node scripts/ruling.cjs data/mirror.json summary
    node scripts/ruling.cjs data/quay.json graph A C
    node scripts/ruling.cjs data/quay.json plan

The src directory contains the interpreter, ledger, API and press. The web directory holds the React desk. Rebuild after editing source. The PostgreSQL schema, monitoring files and release script are in ops. Keep private credentials outside version control.

## Network deployment in the lab

Use Docker with Compose v2. In a fresh working copy run these commands.

    node scripts/setup.cjs
    docker build -t postmark:local .
    docker compose up --no-build -d --wait
    docker compose ps

Setup generates an untracked .env file once. Use its role passwords for the network profile. The NGINX address is http://127.0.0.1:8080/. The two services use PostgreSQL and Redis. Open Grafana at http://127.0.0.1:3100/ using admin and GRAFANA_PASSWORD. Open the Postmark dashboard. Prometheus runs at http://127.0.0.1:9090/. PostgreSQL runs ops/schema.sql when its named volume is first created. Stop the stack with docker compose down to retain the database.

Set BASE_URL to http://127.0.0.1:8080 using export BASE_URL=http://127.0.0.1:8080 in bash or $env:BASE_URL="http://127.0.0.1:8080" in PowerShell. Run network clients as follows.

    node --env-file=.env scripts/rehearsal.cjs
    node --env-file=.env scripts/field.cjs
    node --env-file=.env scripts/load.cjs

## Release environment

Retain .github when importing the repository. GitHub Actions uses GHCR on main. Use a private repository with package publishing permission. Configure the tribunal environment with approvals and an isolated trusted Linux runner labelled postmark with Docker Compose, curl and registry pull access. RELEASE_DIR points to a private directory outside the checkout with a separately generated .env. Set ENABLE_RELEASE to yes only on the intended repository. The script uses the postmark Compose project and the local ports above.

Use an isolated lab environment. Exclude private credentials, access tokens, development databases and dependency folders from submissions.

