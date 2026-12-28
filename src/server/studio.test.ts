// Runs the real queries against a throwaway MongoDB server.
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { MongoClient, type Db } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { QUOTE_MAX_CHARS, checkQuote, isShareId } from "../lib/quote.ts";
import { PIN_LIMITS, forgiveAttempt, reserveAttempt } from "./attemptLimiter.ts";
import { ATTEMPTS, QUOTES, ensureIndexes } from "./collections.ts";
import { QUOTES_PER_PAGE, createQuote, deleteQuote, findQuote, listQuotes } from "./quoteStore.ts";
import {
  SESSION_SECONDS,
  clientKey,
  createSession,
  isSameOrigin,
  pinMatches,
  readSecrets,
  verifySession,
} from "./studioAuth.ts";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;

before(async () => {
  server = await MongoMemoryServer.create();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("test");
  await ensureIndexes(db);
  await ensureIndexes(db); // running it again is harmless
});
after(async () => {
  await client?.close();
  await server?.stop();
});
beforeEach(async () => {
  await db.collection(QUOTES).deleteMany({});
  await db.collection(ATTEMPTS).deleteMany({});
});

const secrets = { pin: "482913", secret: "s".repeat(32) };

test("the studio stays shut unless both secrets are sound", () => {
  const env = { STUDIO_PIN: secrets.pin, SESSION_SECRET: secrets.secret };
  assert.deepEqual(readSecrets(env), secrets);
  for (const bad of [
    {},
    { ...env, STUDIO_PIN: "12345" },
    { ...env, STUDIO_PIN: "12345a" },
    { ...env, SESSION_SECRET: "short" },
  ]) {
    assert.equal(readSecrets(bad), null);
  }
});

test("only the right PIN matches", () => {
  assert.ok(pinMatches(secrets, "482913"));
  assert.ok(!pinMatches(secrets, "482914"));
});

test("a session is signed, expires, and dies with a change of PIN", () => {
  const now = Date.now();
  const token = createSession(secrets, now);
  assert.ok(verifySession(secrets, token, now));
  assert.ok(!verifySession(secrets, token, now + (SESSION_SECONDS + 1) * 1000));
  assert.ok(!verifySession({ ...secrets, pin: "000000" }, token, now));
  assert.ok(!verifySession({ ...secrets, secret: "t".repeat(32) }, token, now));
  const [expires, nonce, signature] = token.split(".");
  assert.ok(!verifySession(secrets, `${Number(expires) + 9999}.${nonce}.${signature}`, now));
  for (const junk of [undefined, "", "a.b.c", `${token}.d`]) {
    assert.ok(!verifySession(secrets, junk, now));
  }
});

test("changes are only accepted from the studio's own origin", () => {
  const from = (headers: Record<string, string>) => isSameOrigin(new Headers(headers));
  assert.ok(from({ host: "bloom.test", origin: "https://bloom.test" }));
  assert.ok(!from({ host: "bloom.test", origin: "https://elsewhere.test" }));
  assert.ok(!from({ host: "bloom.test" }));
  assert.ok(!from({ host: "bloom.test", origin: "null" }));
  assert.ok(!from({ host: "bloom.test", origin: "https://bloom.test", "sec-fetch-site": "cross-site" }));
});

test("rate limit keys do not contain the address", () => {
  const key = clientKey(secrets, new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }));
  assert.ok(!key.includes("203.0.113.7"));
  assert.equal(key, clientKey(secrets, new Headers({ "x-real-ip": "203.0.113.7" })));
});

test("repeated wrong PINs lock the caller out for a while", async () => {
  const now = Date.now();
  const { max, windowMs } = PIN_LIMITS.client;
  for (let i = 0; i < max; i++) assert.ok((await reserveAttempt(db, "a", now + i)).allowed);
  const blocked = await reserveAttempt(db, "a", now + max);
  assert.ok(!blocked.allowed && blocked.retryAfter > 0 && blocked.retryAfter <= windowMs / 1000);
  assert.ok((await reserveAttempt(db, "b", now)).allowed, "others are not locked");
  // Trying while locked does not push the end of the lockout back.
  assert.ok((await reserveAttempt(db, "a", now + windowMs + max)).allowed);
});

test("parallel guesses cannot all slip through", async () => {
  const results = await Promise.all(Array.from({ length: 20 }, () => reserveAttempt(db, "a")));
  assert.equal(results.filter((r) => r.allowed).length, PIN_LIMITS.client.max);
});

test("guesses spread over many addresses are limited too", async () => {
  let allowed = 0;
  for (let i = 0; i < PIN_LIMITS.everyone.max + 10; i++) {
    if ((await reserveAttempt(db, `address-${i}`)).allowed) allowed++;
  }
  assert.equal(allowed, PIN_LIMITS.everyone.max);
});

test("correct PINs never use up the allowance", async () => {
  for (let i = 0; i < PIN_LIMITS.everyone.max * 2; i++) {
    assert.ok((await reserveAttempt(db, "owner")).allowed);
    await forgiveAttempt(db, "owner");
  }
});

test("quotes are checked and tidied before they are stored", () => {
  assert.deepEqual(checkQuote("  “Even infinity blooms.”  "), {
    ok: true,
    quote: "Even infinity blooms.",
  });
  assert.deepEqual(checkQuote("one\r\n\r\n\r\n\r\ntwo\u202E"), { ok: true, quote: "one\n\ntwo" });
  for (const bad of ["", "   \n ", "\u200B\u200B", 42, undefined, "“”"]) {
    assert.equal(checkQuote(bad).ok, false, String(bad));
  }
  assert.ok(checkQuote("🌹".repeat(QUOTE_MAX_CHARS)).ok);
  assert.equal(checkQuote("a".repeat(QUOTE_MAX_CHARS + 1)).ok, false);
  assert.equal(checkQuote("a\n".repeat(7)).ok, false);
});

test("identical text gets separate, unguessable links", async () => {
  const first = await createQuote(db, "Same words.");
  const second = await createQuote(db, "Same words.");
  assert.notEqual(first.shareId, second.shareId);
  assert.ok(isShareId(first.shareId) && isShareId(second.shareId));
});

test("each link finds only its own quote, stored exactly as written", async () => {
  const one = await createQuote(db, "First <script>alert(1)</script>");
  const two = await createQuote(db, "Second'); { $ne: null }\nline two");
  assert.equal(await findQuote(db, one.shareId), one.quote);
  assert.equal(await findQuote(db, two.shareId), two.quote);
  assert.equal(await findQuote(db, "A".repeat(22)), null);
});

test("the database itself refuses a repeated share id", async () => {
  const { shareId } = await createQuote(db, "once");
  await assert.rejects(db.collection(QUOTES).insertOne({ shareId, quote: "twice" }), /E11000/);
});

test("deleting a quote breaks its link and leaves the others", async () => {
  const keep = await createQuote(db, "keep");
  const drop = await createQuote(db, "drop");
  assert.ok(await deleteQuote(db, drop.shareId));
  assert.ok(!(await deleteQuote(db, drop.shareId)));
  assert.equal(await findQuote(db, drop.shareId), null);
  assert.equal(await findQuote(db, keep.shareId), "keep");
});

test("the list is newest first and paged", async () => {
  for (let i = 0; i <= QUOTES_PER_PAGE; i++) await createQuote(db, `quote ${i}`);
  const page = await listQuotes(db);
  assert.equal(page.quotes[0].quote, `quote ${QUOTES_PER_PAGE}`);
  assert.equal(page.quotes.length, QUOTES_PER_PAGE);
  assert.ok(page.more);
  const rest = await listQuotes(db, QUOTES_PER_PAGE);
  assert.deepEqual(rest.quotes.map((q) => q.quote), ["quote 0"]);
  assert.ok(!rest.more);
});
