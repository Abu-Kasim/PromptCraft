/* PromptCraft — الوصفات الجاهزة والتصنيفات */
(function (global) {
  "use strict";

  var PF = (global.PF = global.PF || {});

  var state = {
    categories: [],
    recipes: [],
    catById: Object.create(null),
    recipeById: Object.create(null)
  };

  function setData(categories, recipes) {
    state.categories = Array.isArray(categories) ? categories.slice() : [];
    state.recipes = Array.isArray(recipes) ? recipes.slice() : [];
    state.catById = Object.create(null);
    state.recipeById = Object.create(null);
    state.categories.forEach(function (c) { state.catById[c.id] = c; });
    state.recipes.forEach(function (r) { state.recipeById[r.id] = r; });
    return state;
  }

  function category(id) {
    return state.catById[id] || state.catById.custom || { id: "custom", label: "مخصّص", icon: "✳" };
  }

  function categoryLabel(id) {
    return category(id).label;
  }

  function recipe(id) {
    return state.recipeById[id] || null;
  }

  function apply(recipeId, current) {
    var r = recipe(recipeId);
    if (!r || !r.defaults) return current;
    var blocks = PF.composer.normalizeBlocks(r.defaults);
    /* القيم الفارغة في الوصفة لا تمحو ما كتبه المستخدم */
    if (current) {
      var cur = PF.composer.normalizeBlocks(current);
      PF.composer.BLOCK_META.forEach(function (meta) {
        if (PF.composer.isBlank(blocks[meta.key]) && !PF.composer.isBlank(cur[meta.key])) {
          blocks[meta.key] = cur[meta.key];
        }
      });
    }
    var enabled = PF.composer.allEnabled(true);
    PF.composer.BLOCK_META.forEach(function (meta) {
      if (PF.composer.isBlank(blocks[meta.key])) enabled[meta.key] = false;
    });
    return { blocks: blocks, enabled: enabled, recipe: r };
  }

  function forCategory(categoryId) {
    return state.recipes.filter(function (r) { return r.category === categoryId; });
  }

  function grouped() {
    var out = [];
    state.categories.forEach(function (c) {
      var items = forCategory(c.id);
      if (items.length) out.push({ category: c, recipes: items });
    });
    return out;
  }

  PF.recipes = {
    setData: setData,
    list: function () { return state.recipes.slice(); },
    categories: function () { return state.categories.slice(); },
    category: category,
    categoryLabel: categoryLabel,
    get: recipe,
    apply: apply,
    forCategory: forCategory,
    grouped: grouped
  };

  PF.categories = {
    all: function () { return state.categories.slice(); },
    get: category,
    label: categoryLabel
  };
})(typeof window !== "undefined" ? window : globalThis);
