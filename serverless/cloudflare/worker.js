/*
 * 可选的 Cloudflare Workers 免费层后端。
 * 直接导入主站牌库与抽牌引擎，不维护第二套数据或随机逻辑。
 * GitHub Pages 不执行本文件；上线需要用户自己的 Cloudflare 授权。
 */
import "../../cards.js";
import "../../tarot-engine.js";
import "../../tarot-remote.js";

const SITE_BASE_URL = "https://akiratxd1.github.io/tarot-draw/";
const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type, accept, mcp-protocol-version"
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

function createDraw(argumentsObject = {}) {
  return globalThis.TAROT_REMOTE.createDrawResult({
    count: argumentsObject.count ?? 1,
    allow_reversed: argumentsObject.allow_reversed ?? true,
    base_url: SITE_BASE_URL
  });
}

function toolDefinition() {
  return {
    name: "draw_tarot",
    description: "从静室的同一套 78 张牌中安全随机抽取 1 至 10 张牌；同次不重复，正逆位独立，结果与问题无关。",
    inputSchema: globalThis.TAROT_REMOTE.inputSchema,
    outputSchema: globalThis.TAROT_REMOTE.outputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    }
  };
}

async function handleMcp(request) {
  let message;
  try {
    message = await request.json();
  } catch {
    return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400);
  }

  if (message.method === "notifications/initialized") {
    return new Response(null, { status: 202, headers: JSON_HEADERS });
  }

  const id = message.id ?? null;
  if (message.method === "initialize") {
    return json({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "quiet-tarot", version: "1.0.0" }
      }
    });
  }

  if (message.method === "tools/list") {
    return json({ jsonrpc: "2.0", id, result: { tools: [toolDefinition()] } });
  }

  if (message.method === "tools/call") {
    if (message.params?.name !== "draw_tarot") {
      return json({ jsonrpc: "2.0", id, error: { code: -32602, message: "Unknown tool" } }, 400);
    }
    try {
      const result = createDraw(message.params.arguments || {});
      return json({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(result) }],
          structuredContent: result,
          isError: false
        }
      });
    } catch (error) {
      return json({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: error instanceof Error ? error.message : "抽牌失败。" }],
          isError: true
        }
      }, 400);
    }
  }

  if (message.method === "ping") {
    return json({ jsonrpc: "2.0", id, result: {} });
  }

  return json({ jsonrpc: "2.0", id, error: { code: -32601, message: "Method not found" } }, 404);
}

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: JSON_HEADERS });
    }

    const url = new URL(request.url);
    if (request.method !== "POST") {
      return json({ error: "Use POST." }, 405);
    }

    if (url.pathname === "/api/tarot/draw") {
      try {
        const body = await request.json().catch(() => ({}));
        return json(createDraw(body));
      } catch (error) {
        return json({ error: error instanceof Error ? error.message : "抽牌失败。" }, 400);
      }
    }

    if (url.pathname === "/mcp") {
      return handleMcp(request);
    }

    return json({ error: "Not found." }, 404);
  }
};
