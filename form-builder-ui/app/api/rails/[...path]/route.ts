import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

const RAILS_API_BASE_URL = (process.env.RAILS_API_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");

async function proxy(request: NextRequest, params: { path: string[] }) {
  try {
    const upstreamPath = (params.path || []).join("/");
    const targetUrl = new URL(`${RAILS_API_BASE_URL}/${upstreamPath}`);
    targetUrl.search = request.nextUrl.search;

    const headers = new Headers();
    ["authorization", "content-type", "x-form-session-token"].forEach((name) => {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    });

    const init: RequestInit = {
      method: request.method,
      headers,
      cache: "no-store"
    };

    if (request.method !== "GET" && request.method !== "HEAD") {
      const raw = await request.text();
      if (raw) {
        init.body = raw;
        if (!headers.has("content-type")) headers.set("content-type", "application/json");
      }
    }

    const response = await fetch(targetUrl.toString(), init);
    const body = await response.text();

    const responseHeaders = new Headers();
    responseHeaders.set("content-type", response.headers.get("content-type") || "application/json");

    return new Response(body, {
      status: response.status,
      headers: responseHeaders
    });
  } catch {
    return new Response(
      JSON.stringify({
        success: false,
        data: {},
        meta: {},
        errors: [
          {
            message: "Could not connect to the backend. Please try again."
          }
        ]
      }),
      {
        status: 502,
        headers: {
          "content-type": "application/json"
        }
      }
    );
  }
}

export async function GET(request: NextRequest, context: { params: { path: string[] } }) {
  return proxy(request, context.params);
}

export async function POST(request: NextRequest, context: { params: { path: string[] } }) {
  return proxy(request, context.params);
}

export async function PATCH(request: NextRequest, context: { params: { path: string[] } }) {
  return proxy(request, context.params);
}

export async function PUT(request: NextRequest, context: { params: { path: string[] } }) {
  return proxy(request, context.params);
}

export async function DELETE(request: NextRequest, context: { params: { path: string[] } }) {
  return proxy(request, context.params);
}
