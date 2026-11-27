# Deployment and maintenance

## GitHub Pages

The public GitHub repository supports free static hosting. After pushing the portfolio to `main`:

1. Open the repository's **Settings → Pages**.
2. Set **Source** to **Deploy from a branch**.
3. Choose `main` and `/(root)`, then save.
4. GitHub publishes the site at <https://lgupta-15.github.io/Portfolio/>. The first publish can take a few minutes; later pushes to `main` update it automatically.

The `.nojekyll` file keeps GitHub Pages from applying Jekyll processing. The contact form on `github.io` opens the visitor's email app with the message addressed to Lakshita. The visitor must review and send it there; GitHub Pages does not store the form message.

## Docker Compose (optional)

1. Install Docker Engine or Docker Desktop with the Compose plugin.
2. In this directory, run `docker compose up --build -d`.
3. Visit `http://localhost:4173` and confirm the page loads. Compose checks `/healthz` and keeps the `portfolio-messages` volume when the app container is rebuilt.
4. Put a reverse proxy with HTTPS in front of the service before exposing it publicly. Keep the app port private behind that proxy where possible.

Change the public/local host port by setting `PORT` in the shell or a local `.env` file. Compose reads `.env` for the port mapping. For a direct local Node run, set `HOST`, `PORT`, and `DATA_DIR` in the shell or hosting settings; Node does not load `.env` files automatically. `.env` is ignored by Git; do not put secrets in committed files. The current app does not need secrets.

## Update the website

1. Edit copy, links, and sections in `index.html`.
2. Add or replace public images in `assets/`, then update their paths and alt text in the page.
3. Adjust visual styles in `styles.css` or contact and theme styles in `contact.css`.
4. Push changes to `main` to publish them on GitHub Pages. For Docker, rebuild and restart with `docker compose up --build -d`.

No package installation or asset build is needed. Keep image filenames descriptive. If a future build tool is introduced, document its Node version and build command here and in the README.

## Contact submissions and backups

When the Node server is running locally or through Docker, API messages are appended to `DATA_DIR/messages.ndjson`. This file is private and is not part of the public static-file routes. Local runs default to `data/`; Compose mounts a named volume at `/app/data` so container replacement does not remove submissions. Back up that volume using the host's normal volume backup process, and restrict access to the backup because it contains names, email addresses, and message contents.

The GitHub Pages form uses an email draft instead of storing submissions. The Node API stores messages but does not email them or provide an admin page. Configure a mail delivery or private review process before relying on server-stored messages. Do not mount `DATA_DIR` inside `assets/`.

The built-in rate limit is per process and uses the connecting peer's address. With multiple instances or a reverse proxy that masks visitors' addresses, configure shared rate limiting at the hosting layer.

## Environment

| Variable | Default | Purpose |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Network interface for the Node server. Use `0.0.0.0` inside a container or when the host requires it. |
| `PORT` | `4173` | HTTP port. Managed hosts commonly provide this value. |
| `DATA_DIR` | `data` | Private directory for contact submissions. Relative paths resolve from the project directory; use persistent mounted storage in production. |

The server listens over plain HTTP. Use HTTPS at the managed hosting layer or reverse proxy; do not expose a plain HTTP connection directly to the public internet.
