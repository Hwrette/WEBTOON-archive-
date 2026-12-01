/* Faceted catalogue matching. A category uses OR; separate categories use AND. */
(() => {
  'use strict';
  const categories = Object.freeze([
    { id: 'status', label: '연재 현황', kind: 'select' },
    { id: 'author', label: '작가', kind: 'select' },
    { id: 'brand', label: '출판 브랜드', kind: 'select' },
    { id: 'genre', label: '장르', kind: 'tags' },
    { id: 'setting', label: '배경·소재', kind: 'tags' },
    { id: 'relationship', label: '관계', kind: 'tags' },
    { id: 'mood', label: '분위기', kind: 'tags' },
    { id: 'personality', label: '인물 성격', kind: 'tags' },
  ]);
  const keyOf = text => text.normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/\s+/g, '');

  function create(classification = {}) {
    const items = classification.items || {};
    const definitions = new Map(categories.map(category => [category.id, category]));
    const options = new Map(categories.map(category => [category.id, new Map()]));
    const values = new Map();
    for (const [id, item] of Object.entries(items)) {
      const row = Object.fromEntries(categories.map(category => [category.id, new Set()]));
      const add = (category, label) => {
        if (typeof label !== 'string' || !label.trim() || !options.has(category)) return;
        const value = keyOf(label);
        if (row[category].has(value)) return;
        row[category].add(value);
        const entries = options.get(category);
        if (!entries.has(value)) entries.set(value, { value, label: label.trim(), count: 0 });
        entries.get(value).count += 1;
      };
      add('status', item.serialization?.state);
      for (const author of item.creators || []) add('author', author.name);
      for (const brand of item.brands || []) add('brand', brand.name);
      for (const tag of item.tags || []) add(tag.category, tag.label);
      values.set(id, row);
    }

    const statusOrder = ['연재중', '휴재중', '본편완결', '완결', '확인필요'];
    const optionsFor = category => Array.from(options.get(category)?.values() || []).sort((a, b) => {
      if (category === 'status') return statusOrder.indexOf(a.label) - statusOrder.indexOf(b.label);
      if (category === 'author' || category === 'brand') return a.label.localeCompare(b.label, 'ko-KR');
      return b.count - a.count || a.label.localeCompare(b.label, 'ko-KR');
    });
    const clean = input => {
      const result = {};
      if (!input || typeof input !== 'object' || Array.isArray(input)) return result;
      for (const category of categories) {
        if (!Array.isArray(input[category.id])) continue;
        const allowed = options.get(category.id);
        const selected = Array.from(new Set(input[category.id].filter(value => typeof value === 'string' && allowed.has(value))));
        if (selected.length) result[category.id] = category.kind === 'select' ? selected.slice(0, 1) : selected;
      }
      return result;
    };
    const matches = (id, selection = {}, omittedCategory = null) => {
      const row = values.get(id);
      return categories.every(category => category.id === omittedCategory ||
        !selection[category.id]?.length ||
        selection[category.id].some(value => row?.[category.id].has(value)));
    };
    const toggle = (selection, category, value) => {
      const result = clean(selection);
      if (!options.get(category)?.has(value)) return result;
      const previous = result[category] || [];
      if (previous.includes(value)) result[category] = previous.filter(entry => entry !== value);
      else result[category] = definitions.get(category).kind === 'select' ? [value] : [...previous, value];
      if (!result[category].length) delete result[category];
      return result;
    };
    const select = (selection, category, value) => {
      const result = clean(selection);
      if (!value) delete result[category];
      else if (options.get(category)?.has(value)) result[category] = [value];
      return result;
    };
    const hasValue = (id, category, value) => Boolean(values.get(id)?.[category]?.has(value));
    const counts = (selection = {}, ids = values.keys()) => {
      const result = Object.fromEntries(categories.map(category => [category.id, new Map()]));
      const candidates = Array.from(ids);
      for (const category of categories) {
        for (const id of candidates) {
          if (!matches(id, selection, category.id)) continue;
          for (const value of values.get(id)?.[category.id] || []) {
            result[category.id].set(value, (result[category.id].get(value) || 0) + 1);
          }
        }
      }
      return result;
    };
    const labelFor = (category, value) => options.get(category)?.get(value)?.label || value;
    const count = selection => Object.values(selection || {}).reduce((total, selected) => total + selected.length, 0);
    const tagCategories = categories.filter(category => category.kind === 'tags');
    const tagOptions = tagCategories.flatMap(category => optionsFor(category.id).map(option => ({ ...option, category: category.id, categoryLabel: category.label })));
    const popularOrder = (a, b) => b.count - a.count || a.label.localeCompare(b.label, 'ko-KR') || a.category.localeCompare(b.category);
    const browse = ({ category = 'popular', query = '', sort = 'popular' } = {}) => {
      const valid = category === 'all' || category === 'popular' || tagCategories.some(entry => entry.id === category);
      const current = valid ? category : 'popular';
      const keyword = keyOf(typeof query === 'string' ? query : '');
      let result = tagOptions.filter(option => (current === 'popular' || current === 'all' || option.category === current) && (!keyword || keyOf(option.label).includes(keyword)));
      result.sort(popularOrder);
      if (current === 'popular') result = result.slice(0, 12);
      if (sort === 'alpha') result.sort((a, b) => a.label.localeCompare(b.label, 'ko-KR') || a.category.localeCompare(b.category));
      return result;
    };
    return Object.freeze({ categories, optionsFor, clean, matches, toggle, select, hasValue, counts, labelFor, count, keyOf, browse });
  }
  window.ShelfFacets = Object.freeze({ create, categories });
})();
