/* PromptCraft — مقارنة نسختين (Diff) على مستوى الأسطر */
(function (global) {
  "use strict";

  var PF = (global.PF = global.PF || {});

  function splitLines(text) {
    return String(text == null ? "" : text).replace(/\r\n/g, "\n").split("\n");
  }

  function compare(oldText, newText) {
    var a = splitLines(oldText);
    var b = splitLines(newText);
    var n = a.length;
    var m = b.length;

    /* حماية من المصفوفات الضخمة */
    if (n * m > 900000) {
      return {
        ops: [{ type: "del", text: String(oldText) }, { type: "add", text: String(newText) }],
        stats: { added: m, removed: n, same: 0 },
        truncated: true
      };
    }

    var width = m + 1;
    var dp = new Uint32Array((n + 1) * width);
    for (var i = n - 1; i >= 0; i--) {
      for (var j = m - 1; j >= 0; j--) {
        if (a[i] === b[j]) dp[i * width + j] = dp[(i + 1) * width + (j + 1)] + 1;
        else dp[i * width + j] = Math.max(dp[(i + 1) * width + j], dp[i * width + (j + 1)]);
      }
    }

    var ops = [];
    var x = 0, y = 0;
    var stats = { added: 0, removed: 0, same: 0 };
    while (x < n && y < m) {
      if (a[x] === b[y]) {
        ops.push({ type: "equal", text: a[x] });
        stats.same++;
        x++; y++;
      } else if (dp[(x + 1) * width + y] >= dp[x * width + (y + 1)]) {
        ops.push({ type: "del", text: a[x] });
        stats.removed++;
        x++;
      } else {
        ops.push({ type: "add", text: b[y] });
        stats.added++;
        y++;
      }
    }
    while (x < n) { ops.push({ type: "del", text: a[x++] }); stats.removed++; }
    while (y < m) { ops.push({ type: "add", text: b[y++] }); stats.added++; }

    return { ops: ops, stats: stats, truncated: false };
  }

  function toHtml(result) {
    var esc = PF.text.escapeHtml;
    return result.ops.map(function (op) {
      var sign = op.type === "add" ? "+" : op.type === "del" ? "−" : " ";
      var cls = "diff-line diff-" + op.type;
      return '<div class="' + cls + '"><span class="diff-sign">' + sign + '</span>' +
        '<span class="diff-text">' + (op.text === "" ? "&nbsp;" : esc(op.text)) + "</span></div>";
    }).join("");
  }

  function toText(result) {
    return result.ops.map(function (op) {
      var sign = op.type === "add" ? "+ " : op.type === "del" ? "- " : "  ";
      return sign + op.text;
    }).join("\n");
  }

  PF.diff = { compare: compare, toHtml: toHtml, toText: toText };
})(typeof window !== "undefined" ? window : globalThis);
