import assert from "node:assert/strict";
import test from "node:test";
import { csrfProtection, issueCsrfToken } from "../csrf";

function makeResponse() {
  const state: { statusCode: number; body?: unknown; cookies: Record<string, { value: string; options: unknown }> } = {
    statusCode: 200,
    cookies: {},
  };
  const res: any = {
    cookie(name: string, value: string, options: unknown) {
      state.cookies[name] = { value, options };
      return res;
    },
    status(code: number) {
      state.statusCode = code;
      return res;
    },
    json(body: unknown) {
      state.body = body;
      return res;
    },
  };
  return { res, state };
}

test("issues a CSRF token on safe requests", () => {
  const req: any = { method: "GET", path: "/api/v1/auth/csrf", session: {}, headers: {} };
  const { res, state } = makeResponse();
  let nextCalled = false;

  csrfProtection(req, res, () => { nextCalled = true; });

  assert.equal(nextCalled, true);
  assert.equal(state.cookies["XSRF-TOKEN"]?.value.length > 0, true);
});

test("rejects unsafe requests without a valid CSRF header", () => {
  const req: any = { method: "POST", path: "/api/v1/auth/login", session: { csrfSecret: "test-session-secret" }, headers: {} };
  const { res, state } = makeResponse();
  let nextCalled = false;

  csrfProtection(req, res, () => { nextCalled = true; });

  assert.equal(state.statusCode, 403);
  assert.deepEqual(state.body, { message: "Invalid or missing CSRF token" });
  assert.equal(nextCalled, false);
});

test("accepts an unsafe request with its session-bound token", () => {
  const req: any = { method: "POST", path: "/api/v1/auth/login", session: { csrfSecret: "test-session-secret" }, headers: {} };
  const { res, state } = makeResponse();
  const token = issueCsrfToken(req, res);
  req.headers["x-csrf-token"] = token;
  let nextCalled = false;

  csrfProtection(req, res, () => { nextCalled = true; });

  assert.equal(nextCalled, true);
  assert.equal(state.statusCode, 200);
});

test("allows signed-webhook endpoints without browser CSRF tokens", () => {
  const req: any = { method: "POST", path: "/api/v1/stripe/webhook", session: {}, headers: {} };
  const { res } = makeResponse();
  let nextCalled = false;

  csrfProtection(req, res, () => { nextCalled = true; });

  assert.equal(nextCalled, true);
});
