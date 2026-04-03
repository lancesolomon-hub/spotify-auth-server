import http from "node:http";

const port = Number(process.env.PORT || 3000);
const spotifyClientID = process.env.SPOTIFY_CLIENT_ID || "";
const spotifyClientSecret = process.env.SPOTIFY_CLIENT_SECRET || "";
const spotifyRedirectURI = process.env.SPOTIFY_REDIRECT_URI || "";

function json(response, statusCode, body) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(body));
}

function readFormBody(request) {
  return new Promise((resolve, reject) => {
    let rawBody = "";

    request.on("data", chunk => {
      rawBody += chunk.toString("utf8");
      if (rawBody.length > 50_000) {
        reject(new Error("Request body too large."));
      }
    });

    request.on("end", () => {
      resolve(new URLSearchParams(rawBody));
    });

    request.on("error", reject);
  });
}

async function exchangeWithSpotify(params) {
  if (!spotifyClientID || !spotifyClientSecret || !spotifyRedirectURI) {
    throw new Error("Server is missing Spotify environment variables.");
  }

  const authHeader = Buffer
    .from(`${spotifyClientID}:${spotifyClientSecret}`, "utf8")
    .toString("base64");

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${authHeader}`
    },
    body: new URLSearchParams(params)
  });

  const text = await response.text();
  let payload;

  try {
    payload = JSON.parse(text);
  } catch {
    payload = { error: "invalid_spotify_response", details: text };
  }

  if (!response.ok) {
    const message = payload.error_description || payload.error || "Spotify token exchange failed.";
    const error = new Error(message);
    error.statusCode = response.status;
    error.payload = payload;
    throw error;
  }

  return payload;
}

async function handleTokenSwap(request, response) {
  const form = await readFormBody(request);
  const code = form.get("code")?.trim();

  if (!code) {
    json(response, 400, { error: "missing_code", message: "Expected a form field named code." });
    return;
  }

  const spotifyPayload = await exchangeWithSpotify({
    grant_type: "authorization_code",
    code,
    redirect_uri: spotifyRedirectURI
  });

  json(response, 200, {
    access_token: spotifyPayload.access_token,
    expires_in: spotifyPayload.expires_in,
    refresh_token: spotifyPayload.refresh_token
  });
}

async function handleTokenRefresh(request, response) {
  const form = await readFormBody(request);
  const refreshToken = form.get("refresh_token")?.trim();

  if (!refreshToken) {
    json(response, 400, { error: "missing_refresh_token", message: "Expected a form field named refresh_token." });
    return;
  }

  const spotifyPayload = await exchangeWithSpotify({
    grant_type: "refresh_token",
    refresh_token: refreshToken
  });

  json(response, 200, {
    access_token: spotifyPayload.access_token,
    expires_in: spotifyPayload.expires_in
  });
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);

    if (request.method === "GET" && url.pathname === "/health") {
      json(response, 200, { ok: true });
      return;
    }

    if (request.method === "POST" && url.pathname === "/api/token") {
      await handleTokenSwap(request, response);
      return;
    }

    if (request.method === "POST" && url.pathname === "/api/refresh") {
      await handleTokenRefresh(request, response);
      return;
    }

    json(response, 404, { error: "not_found" });
  } catch (error) {
    json(response, error.statusCode || 500, {
      error: "server_error",
      message: error.message
    });
  }
});

server.listen(port, () => {
  console.log(`Spotify auth server listening on http://localhost:${port}`);
});
