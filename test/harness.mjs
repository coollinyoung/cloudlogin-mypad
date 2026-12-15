import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { createHash, randomBytes } from "node:crypto";
import { generateKeyPair, SignJWT } from "jose";
import { makeService } from "../src/worker.mjs";
import { localHandler } from "../src/lan-handler.mjs";

export const site = "https://mypad-lab.test",
  school = "https://lan.test:8943";
export const client = "1234-unittest.apps.googleusercontent.com";
const keys = await generateKeyPair("RS256");
export const testKey = keys.publicKey;
export const sign = (nonce, claims = {}) =>
  new SignJWT({
    iss: "https://accounts.google.com",
    aud: client,
    sub: "simulated-id",
    nonce,
    ...claims,
  })
    .setProtectedHeader({ alg: "RS256" })
    .setIssuedAt()
    .setExpirationTime("2m")
    .sign(keys.privateKey);
export const callbackData = (flow, token, csrf = "test-csrf") => ({
  method: "POST",
  headers: { Cookie: "__Host-mypad_lab=" + flow + "; g_csrf_token=test-csrf" },
  body: new URLSearchParams({ credential: token, g_csrf_token: csrf }),
});
export const form = (params, headers = {}) => ({
  method: "POST",
  body: new URLSearchParams(params),
  headers: { Origin: site, ...headers },
});
export function fixture(testOrigin = site, schoolOrigin = school) {
  const sql = new DatabaseSync(":memory:");
  sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
  const DB = {
    prepare(q) {
      const stmt = sql.prepare(q);
      const statement = (args) => ({
        bind: (...params) => statement(params),
        first: async () => stmt.get(...args),
        all: async () => ({results:stmt.all(...args)}),
        run: async () => ({ meta: stmt.run(...args) }),
      });
      return statement([]);
    },
  };
  const key = randomBytes(32).toString("base64url");
  const env = {
    DB,
    PUBLIC_ORIGIN: testOrigin,
    GOOGLE_CLIENT_ID: client,
    LAB_KEY_SHA256: createHash("sha256").update(key).digest("base64url"),
  };
  const worker = makeService(keys.publicKey);
  const cloud = (path, init) =>
    worker.fetch(new Request(new URL(path, testOrigin), init), env);
  const lan = localHandler(schoolOrigin, testOrigin, key, cloud);
  const lab = (path, fields = {}) =>
    cloud("/lab/" + path, form(fields, { Authorization: "Bearer " + key }));
  async function begin(start) {
    const res = await cloud(
      "/begin",
      form(start ? { start } : { mode: "direct" }),
    );
    const flow = res.headers.get("set-cookie").split(";")[0].split("=")[1],
      body = await res.text();
    return { res, flow, body, nonce: body.match(/data-nonce="([^"]+)"/)?.[1] };
  }
  const callback = (flow, jwt, csrf) =>
    cloud("/auth/google/callback", callbackData(flow, jwt, csrf));
  return { env, sql, worker, lab, lan, cloud, begin, callback };
}
