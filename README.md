# Template Generator Web App

This project contains a lightweight template generator that combines a static
front-end with a Node.js backend. Users can select local files, choose an output
name, and receive a generated template archive produced by a server-side
script. The resulting `.tar.gz` package contains a summary, configuration file,
and copies of the uploaded inputs.

The front-end is entirely static so it can be hosted from locations such as a
SharePoint document library. The backend must be running on a server that is
accessible to the users opening the SharePoint-hosted page.

## Project structure

```
.
├── package.json
├── server.js
└── public/
    ├── index.html
    ├── styles.css
    └── app.js
```

## Prerequisites

- Node.js 18 or later
- The `tar` utility (available by default on most UNIX-like systems)

No third-party npm packages are required; the server only uses built-in Node.js
modules and the system `tar` command.

## Getting started

1. Install dependencies (none are required beyond Node.js itself).
2. Start the backend server:

   ```bash
   npm start
   ```

   The server listens on port `3000` by default. Set the `PORT` environment
   variable to use a different port.

3. Open `public/index.html` directly in a browser for local testing or host the
   `public` directory on your preferred static hosting service.
4. If the front-end is served from a different origin (e.g., SharePoint), set
   the backend URL by defining `window.API_BASE_URL` before loading
   `public/app.js`:

   ```html
   <script>
     window.API_BASE_URL = 'https://your-backend.example.com';
   </script>
   <script src="app.js" type="module"></script>
   ```

## Deploying to SharePoint

> ⚠️ SharePoint Online and classic SharePoint sites only serve static files; you
> cannot host the Node.js backend within SharePoint itself. Run `server.js` on a
> separate machine or service (Azure App Service, an on-prem VM, etc.) and make
> it accessible over HTTPS to your SharePoint users.

1. Upload the entire `public` folder to a document library.
2. Share the link to `index.html` with your users.
3. Ensure the backend server is reachable from the users' network and configure
   `window.API_BASE_URL` accordingly if it is not on the same origin.
4. Optionally brand the page by adjusting the styles in `public/styles.css`.

## Endpoint overview

- `POST /generate` – Accepts JSON payloads in the format produced by the front
  end, runs the generation script, and returns a `.tar.gz` archive.
- `GET /health` – Returns a simple JSON payload to confirm the service is
  running.
- Static assets are served from the `public` directory.

## Customising the generation script

The logic that builds the template archive lives in `generateTemplates` inside
`server.js`. You can adjust it to produce the exact files you require (for
example, additional documentation, configuration templates, or project-specific
folder structures).

## Cleaning up temporary files

The server writes incoming files to a temporary directory while building the
archive. Temporary data is automatically removed after each request completes or
if an error occurs during processing.
