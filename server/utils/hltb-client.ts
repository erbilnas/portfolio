import { Impit } from "impit";

let client: Impit | null = null;

function getClient(): Impit {
  if (!client) {
    // Chrome TLS fingerprint. Fastly serves an HTML challenge to Node/undici.
    client = new Impit({ browser: "chrome" });
  }
  return client;
}

export async function hltbFetch(
  url: string,
  init?: RequestInit,
): Promise<Response> {
  const headers = new Headers(init?.headers);
  // Impit sets the User-Agent that matches its TLS fingerprint.
  headers.delete("user-agent");
  return getClient().fetch(url, { ...init, headers });
}
