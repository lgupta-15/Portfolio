# Lakshita Gupta — Portfolio

A responsive, no-build portfolio site with a small Node.js server for its contact form. The site has no third-party runtime packages.

## Run locally

Install Node.js 18 or newer, then run:

```sh
node server.js
```

Open <http://127.0.0.1:4173>. On Windows, `start-portfolio.cmd` starts the same server. Set `PORT` to use another port and `HOST` to control which network interface it listens on. The local default is `127.0.0.1`.

## Deploy with GitHub Pages

This is a static site and can be hosted directly from the public `Portfolio` repository. After the files are pushed to `main`, open the repository's **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/(root)`, then save. GitHub publishes the site at <https://lgupta-15.github.io/Portfolio/>. The included `.nojekyll` file keeps GitHub Pages from applying Jekyll processing. Later pushes to `main` update the site.

On GitHub Pages, the contact form opens the visitor's email app with a message addressed to Lakshita. The visitor reviews and sends it there. The Pages site does not store or send submissions by itself.

## Run the Node server or deploy with Docker

The optional Node server supports local preview and stores contact messages in `data/`. Docker and the Docker Compose plugin are required for the container setup. From this folder:

```sh
docker compose up --build -d
```

Open <http://localhost:4173>. Compose binds the container to all interfaces, runs as the unprivileged Node user, adds a health check, and stores API contact messages in a named persistent volume. Set `PORT` in your shell or an untracked `.env` file to change the host port. See [DEPLOYMENT.md](DEPLOYMENT.md) for updates, backups, and hosting options.

## Keep it easy to update

- `index.html` — profile copy, project case studies, recognition, links, and contact details.
- `assets/` — portrait, project screenshots, and other public images. Use descriptive filenames and update the matching image reference in `index.html`.
- `styles.css` and `contact.css` — layout, responsive rules, theme colors, and contact-form styling.
- `script.js` — menu, theme toggle, and form behavior.
- `server.js` — static-file allowlist, contact validation, storage, and HTTP security headers.
- `compose.yaml` and `Dockerfile` — reproducible container deployment.

The page is plain HTML, CSS, and JavaScript, so copy and styling changes do not require a build step. Keep private files, credentials, and submitted messages out of `assets/` and source control.

## Contact form behavior

The form validates entries and saves messages as newline-delimited JSON in `DATA_DIR` (default: `data/`). The server does not send email notifications. For a public deployment, use durable storage and arrange a way to review or forward those messages; do not deploy to an ephemeral filesystem expecting messages to persist. The Docker Compose setup includes a persistent volume.

## Helpful endpoints and settings

- `GET /healthz` returns a small health response for container and host checks.
- `GET /` serves the portfolio; only the page files and `assets/` are public.
- `POST /api/contact` accepts the contact form JSON.
- `HOST`, `PORT`, and `DATA_DIR` are configurable environment variables. `DATA_DIR` can be an absolute path; a relative path is resolved from this project folder.

For reverse-proxy or managed hosting, terminate HTTPS at the host, set `HOST=0.0.0.0`, provide the host's `PORT`, and mount persistent storage for `DATA_DIR`. The in-memory form rate limit is per server process, so use the hosting provider's protection or a shared rate limiter for multi-instance deployments.
