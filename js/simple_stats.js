/* PromptCraft — إحصائيات مبسطة (Simple Stats)
   يعرض إحصاءات سريعة في شريط الحالة والقوائم.
   لا يعتمد على رسوم بيانية معقدة، بل على نصوص موجزة. */

(function (global) {
  "use strict";

  var PF = (global.PF = global.PF || {});
  var ui = PF.ui;

  /* ================= compute stats ================= */

  function computeStats(items) {
    if (!items || !Array.isArray(items)) return null;
    var out = {
      total: items.length,
      seed: 0,
      user: 0,
      categories: {},
      levels: { simple: 0, advanced: 0, expert: 0 },
      variables: 0,
      byFeature: {}
    };

    items.forEach(function (it) {
      if (it.source === "user") out.user++;
      else out.seed++;

      out.categories[it.category] = (out.categories[it.category] || 0) + 1;

      var l = it.level || "advanced";
      if (l === "simple") out.levels.simple++;
      else if (l === "advanced") out.levels.advanced++;
      else if (l === "expert") out.levels.expert++;

      out.variables += (it.variables && it.variables.length ? it.variables.length : 0);

      var feat = it.feature || "prompt";
      out.byFeature[feat] = (out.byFeature[feat] || 0) + 1;
    });

    return out;
  }

  /* ================= render stats into UI ================= */

  function renderStatsInto(targetSelector, items) {
    var stats = computeStats(items);
    if (!stats) return;

    var html = [];
    html.push('<div class="stats-summary">');
    html.push('   <span class="total">' + stats.total + '</span> إجمالي');
    html.push('   <span class="seed">' + stats.seed + '</span> بذرة');
    html.push('   <span class="user">' + stats.user + '</span> مخصّص');
    html.push('</div>');

    html.push('<div class="stats-breakdown">');
    html.push('   <span class="cat">' + Object.keys(stats.categories).length + '</span> تصنيف');
    html.push('   <span class="var">' + stats.variables + '</span> متغير');
    html.push('</div>');

    // feature breakdown
    html.push('<div class="stats-features">');
    var features = Object.entries(stats.byFeature).sort(function (a, b) { return b[1] - a[1]; });
    features.slice(0, 3).forEach(function (e) {
      var label = PF.bridge && PF.bridge.featureLabels ? PF.bridge.featureLabels[e[0]] || e[0] : e[0];
      html.push('   <span>' + label + ': ' + e[1] + '</span>');
    });
    html.push('</div>');

    // level breakdown
    html.push('<div class="stats-levels">');
    html.push('   <span class="level simple">' + (stats.levels.simple || 0) + '</span> بسيط');
    html.push('   <span class="level advanced">' + (stats.levels.advanced || 0) + '</span> متقدم');
    html.push('   <span class="level expert">' + (stats.levels.expert || 0) + '</span> خبير');
    html.push('</div>');

    var target = $(targetSelector);
    if (target) target.innerHTML = html.join('\n');
  }

  /* ================= integration ================= */

  // expose to global
  PF.simpleStats = {
    compute: computeStats,
    render: renderStatsInto
  };

  // auto-initialize when app loads
  if (typeof window !== "undefined" && PF.app) {
    // run after a delay to let data load
    setTimeout(function () {
      renderStatsInto('#pf-stats-bar', PF.app.state.user);
    }, 800);
  }

})(typeof window !== "undefined" ? window : globalThis);