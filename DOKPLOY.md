# Deploy STEM Dialogue with Dokploy

The root `docker-compose.dokploy.yml` builds the whole site: SQL Server,
a one-off migration job, the ASP.NET API, and Angular served by Nginx.
Dokploy provides the public HTTPS endpoint. SQL and uploaded media use named
volumes; no database or API port is published on the server.

## Step by step

1. Use an x86-64 Linux server with Dokploy installed. Allow enough memory for
   SQL Server (at least 2 GB for SQL alone) and the Angular/.NET builds; 4 GB or
   more total is a practical starting point. Allow inbound ports 80 and 443.
2. Push this repository, including the new Docker files, to your Git provider.
   Keep real secrets out of Git.
3. Open Dokploy, create a project, and add a **Docker Compose** service.
   Choose **Docker Compose**, not **Stack**, because this file builds images.
4. In **General**, connect the Git repository and select the branch containing
   these files. Set **Compose Path** to `./docker-compose.dokploy.yml` and save.
   Use the Git source, rather than pasting only the YAML: the Docker builds
   need the frontend and backend source files.
5. Open **Environment**, paste the root `.env.example`, and replace every value:

   ```dotenv
   MSSQL_SA_PASSWORD=YOUR_LONG_UNIQUE_SQL_PASSWORD
   JWT_KEY=YOUR_INDEPENDENT_RANDOM_SECRET_AT_LEAST_32_BYTES
   BOOTSTRAP_EMAIL=you@example.org
   BOOTSTRAP_PASSWORD=YOUR_STRONG_INITIAL_ADMIN_PASSWORD
   PUBLIC_BASE_URL=https://your-domain.com
   ```

   Generate JWT_KEY with `openssl rand -hex 32`, or a password manager's random
   generator. Use a SQL password with uppercase, lowercase, digits and
   punctuation; avoid `$`, double quotes, backslashes and semicolons so it can
   safely pass through dotenv, the health check and the connection string.
   Set PUBLIC_BASE_URL to your actual HTTPS address without a trailing slash.
   Save the environment. These variables are explicitly referenced by Compose.
6. Point your domain's DNS **A** record to the server's public IPv4 address.
   Only add an AAAA record if the server also accepts traffic on that IPv6 address.
7. Open **Domains** in the Compose service and add:

   | Setting | Value |
   | --- | --- |
   | Host | Your domain, for example `stemdialogue.com` |
   | Path | `/` |
   | Service | `web` |
   | Container port | `80` |
   | HTTPS | Enabled, with Let's Encrypt |

   If a separate HTTPS redirect option is available, enable it. Route the entire
   domain to `web`; Nginx routes `/api/`, `/media/`, `/sitemap.xml` and `/health`
   internally. No separate API domain or CORS setting is needed.
8. Use **Preview Compose** to check that `web` has Dokploy's routing labels and
   still shares the `default` network with `api`. Click **Deploy**. Redeploy
   after changing domain settings so routing changes take effect.
9. Check deployment and service logs. SQL becomes healthy first, `migrate`
   applies the schema and creates the initial administrator, then `api` and
   `web` start. The migration container exiting with code **0** is expected.
10. Verify:
    - `https://your-domain.com/` redirects to `/projects/school2university`.
    - `https://your-domain.com/health` returns `{"status":"ok"}`.
    - Refresh a nested page to confirm the Angular fallback works.
    - Open `/projects/school2university/admin` and sign in with the bootstrap
      email/password. Check uploading a file and loading it after a redeploy.
11. After the first successful login, clear BOOTSTRAP_PASSWORD in Dokploy and
    redeploy. The existing administrator remains in the database.

## Updates, storage and troubleshooting

- Push changes and deploy again. Before schema updates, back up SQL and media.
  Confirm the migration job runs on each deployment; if Dokploy reuses its
  previous completed container, use a deployment that recreates it before
  starting the updated API.
- Keep the same Dokploy service/project so the named volumes stay attached.
  Never use `docker compose down -v` or delete volumes to perform an update.
- Back up SQL Server using SQL database backups and back up the media volume.
  Keep copies off the server and verify restoration.
- This initial setup uses SQL `sa` for both migrations and API, matching the
  existing backend Compose file. For a hardened deployment, provision a separate
  restricted runtime login and give only the migration job schema privileges.
- SQL unhealthy: check memory, SQL password policy and SQL container logs.
  Changing MSSQL_SA_PASSWORD does not reset the password in an existing database
  volume; rotate the SQL login and update the environment together.
- Migration failed: inspect `migrate` logs before retrying. The API waits for it.
- 502: verify `api` is running and `web`/`api` share the default network.
- Certificate failure: check DNS and reachability of ports 80/443.
- Login/session failure: use HTTPS; refresh cookies require a secure connection.
- If using a domain other than stemdialogue.com, also review the frontend's
  `siteUrl` in `frontend/src/environments/environment.ts` before rebuilding.

## Optional local Docker check

With Docker installed, from the repository root:

```powershell
Copy-Item .env.example .env
# Edit .env and replace all placeholder values first.
docker compose -f docker-compose.dokploy.yml config --quiet
docker compose -f docker-compose.dokploy.yml build
```

This Compose file exposes no host ports; public access is supplied by Dokploy.
The existing `backend/docker-compose.yml` is still available for API-only local use.

References: [Dokploy Compose](https://docs.dokploy.com/docs/core/docker-compose),
[Compose domains](https://docs.dokploy.com/docs/core/docker-compose/domains),
[domain settings](https://docs.dokploy.com/docs/core/domains).
