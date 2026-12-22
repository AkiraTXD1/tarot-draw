/*
 * 静室共用抽牌引擎。
 * 页面抽牌、WebMCP Site Tool 与机器可读入口必须共用这里，避免出现两套随机逻辑。
 */
(function (root) {
  "use strict";

  const UINT32_RANGE = 4294967296;

  /** 返回 [0, maxExclusive) 内均匀分布的整数。 */
  function secureRandomInt(maxExclusive) {
    if (!Number.isInteger(maxExclusive) || maxExclusive < 1 || maxExclusive > UINT32_RANGE) {
      throw new RangeError("随机上限必须是 1 到 2^32 之间的整数。");
    }

    const cryptoSource = root.crypto;
    if (!cryptoSource || typeof cryptoSource.getRandomValues !== "function") {
      throw new Error("当前环境不支持 crypto.getRandomValues()，无法安全抽牌。");
    }

    const randomBuffer = new Uint32Array(1);
    const acceptedRange = UINT32_RANGE - (UINT32_RANGE % maxExclusive);
    let value;

    do {
      cryptoSource.getRandomValues(randomBuffer);
      value = randomBuffer[0];
    } while (value >= acceptedRange);

    return value % maxExclusive;
  }

  /**
   * 先随机选牌并移出临时牌池，再用独立随机读取决定正逆位。
   * allowReversed=false 时不会生成逆位。
   */
  function drawCards({ cards, positions, allowReversed = true }) {
    if (!Array.isArray(cards) || cards.length < 1) {
      throw new TypeError("cards 必须是非空数组。");
    }
    if (!Array.isArray(positions) || positions.length < 1 || positions.length > cards.length) {
      throw new RangeError("positions 数量必须介于 1 与牌库数量之间。");
    }

    const availableCards = [...cards];
    return positions.map((position) => {
      const cardIndex = secureRandomInt(availableCards.length);
      const card = availableCards.splice(cardIndex, 1)[0];
      const isReversed = allowReversed ? secureRandomInt(2) === 1 : false;
      return Object.freeze({ position, card, isReversed });
    });
  }

  function createRecordId(prefix = "reading") {
    const bytes = new Uint8Array(10);
    root.crypto.getRandomValues(bytes);
    const randomPart = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    return `${prefix}-${Date.now()}-${randomPart}`;
  }

  root.TAROT_ENGINE = Object.freeze({
    secureRandomInt,
    drawCards,
    createRecordId
  });
})(typeof window !== "undefined" ? window : globalThis);
