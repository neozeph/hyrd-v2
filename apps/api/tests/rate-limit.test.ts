import type { NextFunction, Request, Response } from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRateLimit, resetRateLimiters } from "../src/middleware/rate-limit.js";

function makeRequest(ip: string) {
  const response = {
    setHeader: vi.fn(),
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
  const next = vi.fn();
  return {
    request: { ip } as Request,
    response,
    next,
  };
}

describe("rate-limit bucket cleanup", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetRateLimiters();
  });

  afterEach(() => {
    resetRateLimiters();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("evicts an expired IP even when that IP never sends another request", () => {
    const deleteSpy = vi.spyOn(Map.prototype, "delete");
    const limiter = createRateLimit({ keyPrefix: "cleanup", limit: 1, windowMs: 1_000 });
    const { request, response, next } = makeRequest("192.0.2.1");
    limiter(request, response as unknown as Response, next as NextFunction);

    vi.advanceTimersByTime(60_000);

    expect(deleteSpy).toHaveBeenCalledWith("cleanup:192.0.2.1");
    expect(next).toHaveBeenCalledOnce();
  });

  it("keeps active limits during cleanup and allows requests after expiry", () => {
    const limiter = createRateLimit({ keyPrefix: "active", limit: 1, windowMs: 120_000 });
    const { request, response, next } = makeRequest("192.0.2.2");
    limiter(request, response as unknown as Response, next as NextFunction);

    vi.advanceTimersByTime(60_000);
    limiter(request, response as unknown as Response, next as NextFunction);
    expect(response.status).toHaveBeenCalledWith(429);
    expect(next).toHaveBeenCalledOnce();

    vi.advanceTimersByTime(60_000);
    limiter(request, response as unknown as Response, next as NextFunction);
    expect(next).toHaveBeenCalledTimes(2);
  });

  it("shares a single cleanup timer and clears it when limiters reset", () => {
    const limiter = createRateLimit({ keyPrefix: "timer", limit: 2, windowMs: 1_000 });
    for (const ip of ["192.0.2.3", "192.0.2.4"]) {
      const { request, response, next } = makeRequest(ip);
      limiter(request, response as unknown as Response, next as NextFunction);
    }
    expect(vi.getTimerCount()).toBe(1);
    resetRateLimiters();
    expect(vi.getTimerCount()).toBe(0);
  });
});
