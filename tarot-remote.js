/*
 * 面向 AI / 自动化工具的只读抽牌适配层。
 * 不接收或分析问题；只把共用引擎已确定的随机结果序列化。
 */
(function (root) {
  "use strict";

  const MAX_REMOTE_DRAW_COUNT = 10;
  const CANONICAL_IMAGE_THEME = "classic";

  function normalizeCount(value = 1) {
    const count = typeof value === "string" ? Number(value) : value;
    if (!Number.isInteger(count) || count < 1 || count > MAX_REMOTE_DRAW_COUNT) {
      throw new RangeError(`count 必须是 1 至 ${MAX_REMOTE_DRAW_COUNT} 的整数。`);
    }
    return count;
  }

  function normalizeAllowReversed(value = true) {
    if (value === undefined || value === null || value === "") return true;
    if (value === true || value === "true" || value === "1") return true;
    if (value === false || value === "false" || value === "0") return false;
    throw new TypeError("allow_reversed 必须是 true 或 false。");
  }

  function absoluteArtworkUrl(card, baseUrl) {
    const imagePath = card?.image?.[CANONICAL_IMAGE_THEME];
    if (typeof imagePath !== "string" || !imagePath.trim()) return null;
    return new URL(imagePath, baseUrl).href;
  }

  function createDrawResult(options = {}) {
    const count = normalizeCount(options.count ?? 1);
    const allowReversed = normalizeAllowReversed(options.allow_reversed ?? true);
    const cards = root.TAROT_CARDS;
    const engine = root.TAROT_ENGINE;

    if (!Array.isArray(cards) || cards.length !== 78 || !engine) {
      throw new Error("78 张牌库或共用抽牌引擎尚未就绪。");
    }

    const positions = Array.from({ length: count }, (_, index) => `第 ${index + 1} 张`);
    const results = engine.drawCards({ cards, positions, allowReversed });
    const baseUrl = options.base_url || (root.document ? root.document.baseURI : "https://akiratxd1.github.io/tarot-draw/");

    return Object.freeze({
      record_id: engine.createRecordId("remote-draw"),
      drawn_at: new Date().toISOString(),
      count,
      allow_reversed: allowReversed,
      randomness: "crypto.getRandomValues",
      cards: results.map((result, index) => Object.freeze({
        index: index + 1,
        card_id: result.card.id,
        name_zh: result.card.nameZh,
        name_en: result.card.nameEn,
        orientation: result.isReversed ? "逆位" : "正位",
        is_reversed: result.isReversed,
        image_url: absoluteArtworkUrl(result.card, baseUrl)
      }))
    });
  }

  const inputSchema = Object.freeze({
    type: "object",
    additionalProperties: false,
    properties: {
      count: {
        type: "integer",
        minimum: 1,
        maximum: MAX_REMOTE_DRAW_COUNT,
        default: 1,
        description: "抽牌张数，默认 1，最多 10。"
      },
      allow_reversed: {
        type: "boolean",
        default: true,
        description: "是否允许逆位；允许时每张牌独立以 50% 概率决定正逆位。"
      }
    }
  });

  const outputSchema = Object.freeze({
    type: "object",
    required: ["record_id", "drawn_at", "count", "allow_reversed", "randomness", "cards"],
    properties: {
      record_id: { type: "string" },
      drawn_at: { type: "string", format: "date-time" },
      count: { type: "integer" },
      allow_reversed: { type: "boolean" },
      randomness: { type: "string", const: "crypto.getRandomValues" },
      cards: {
        type: "array",
        items: {
          type: "object",
          required: ["index", "card_id", "name_zh", "name_en", "orientation", "is_reversed", "image_url"],
          properties: {
            index: { type: "integer" },
            card_id: { type: "string" },
            name_zh: { type: "string" },
            name_en: { type: "string" },
            orientation: { type: "string", enum: ["正位", "逆位"] },
            is_reversed: { type: "boolean" },
            image_url: { type: ["string", "null"], format: "uri" }
          }
        }
      }
    }
  });

  root.TAROT_REMOTE = Object.freeze({
    createDrawResult,
    inputSchema,
    outputSchema,
    maxCount: MAX_REMOTE_DRAW_COUNT
  });

  async function registerSiteTool() {
    const modelContext = root.document?.modelContext || root.navigator?.modelContext;
    if (!modelContext || typeof modelContext.registerTool !== "function") return;

    try {
      await modelContext.registerTool({
        name: "draw_tarot",
        description: "从静室的同一套 78 张塔罗牌中安全随机抽取 1 至 10 张牌。结果与问题无关、同次不重复；可选择是否允许独立 50% 概率的逆位。",
        inputSchema,
        outputSchema,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
          untrustedContentHint: false
        },
        execute(args = {}) {
          try {
            return createDrawResult(args);
          } catch (error) {
            return { error: error instanceof Error ? error.message : "抽牌失败。" };
          }
        }
      });
    } catch (error) {
      console.warn("draw_tarot Site Tool 注册失败。", error);
    }
  }

  registerSiteTool();
})(typeof window !== "undefined" ? window : globalThis);
