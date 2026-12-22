(function () {
  "use strict";

  const output = document.getElementById("result");

  try {
    const params = new URLSearchParams(window.location.search);
    const options = {};
    if (params.has("count")) options.count = params.get("count");
    if (params.has("allow_reversed")) options.allow_reversed = params.get("allow_reversed");

    const result = window.TAROT_REMOTE.createDrawResult(options);
    output.textContent = JSON.stringify(result, null, 2);
    output.dataset.recordId = result.record_id;
  } catch (error) {
    const result = {
      error: error instanceof Error ? error.message : "抽牌失败。",
      drawn_at: new Date().toISOString()
    };
    output.textContent = JSON.stringify(result, null, 2);
    document.title = "静室 · 抽牌参数错误";
  }
})();
