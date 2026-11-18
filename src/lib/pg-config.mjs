// Postgres connection settings shared by the app, the seed and the scripts (plain JS so `node scripts/*.mjs` can use it).
//
// Supabase signs its database certificates with its own root CA, which is not in Node's public list. node-postgres
// treats `sslmode=require` as "verify against the public list", so the connection would fail. Set DATABASE_CA_CERT to
// Supabase's CA certificate (PEM text, from Database → Settings → SSL configuration) and the server is verified
// against that instead: encrypted and authenticated, never `rejectUnauthorized: false`.

/**
 * @param {string} url
 * @param {Record<string, string | undefined>} [env]
 * @returns {{ connectionString: string, ssl?: { ca: string, rejectUnauthorized: true } }}
 */
export function pgConfig(url, env = process.env) {
  const ca = env.DATABASE_CA_CERT?.replace(/\\n/g, "\n").trim();
  if (!ca || isLocalUrl(url)) return { connectionString: url };
  if (!ca.includes("BEGIN CERTIFICATE")) throw new Error("DATABASE_CA_CERT must be the PEM text of the certificate");
  // SSL options in the URL would override the `ssl` object, so they are removed.
  const u = new URL(url);
  for (const k of ["sslmode", "sslrootcert", "sslcert", "sslkey", "uselibpqcompat"]) u.searchParams.delete(k);
  return { connectionString: u.toString(), ssl: { ca, rejectUnauthorized: true } };
}

/** A database on this machine (restore tests, local dev): the hosted CA does not apply. */
function isLocalUrl(url) {
  try {
    return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

/** True for Supabase-hosted databases (direct or pooler). */
export function isSupabaseUrl(url) {
  try {
    return /(^|\.)supabase\.(co|com)$/.test(new URL(url).hostname);
  } catch {
    return false;
  }
}
