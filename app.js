(() => {
  'use strict';

  const data = window.SHELF_DATA;
  const coverManifest = window.SHELF_COVERS || {};
  const profiles = window.SHELF_PROFILES || {};
  const classification = window.SHELF_CLASSIFICATION || { items: {} };
  const facetModel = window.ShelfFacets?.create(classification);
  const groups = data.groups;
  const groupById = new Map(groups.map(group => [group.id, group]));
  const originalIndex = new Map(data.items.map((item, index) => [item.id, index]));
  const itemById = new Map(data.items.map(item => [item.id, item]));
  const shelf = document.querySelector('#shelf');
  const filters = document.querySelector('#filters');
  const search = document.querySelector('#search');
  const clearSearch = document.querySelector('#clear-search');
  const resultCount = document.querySelector('#result-count');
  const emptyState = document.querySelector('#empty-state');
  const dialog = document.querySelector('#detail-dialog');
  const detailArt = document.querySelector('#detail-art');
  const previousWork = document.querySelector('#previous-work');
  const nextWork = document.querySelector('#next-work');
  const zoomCover = document.querySelector('#zoom-cover');
  const onlyCovers = document.querySelector('#only-covers');
  const sortOrder = document.querySelector('#sort-order');
  const backToTop = document.querySelector('#back-to-top');
  const toast = document.querySelector('#toast');
  const facetPanel = document.querySelector('#facet-panel');
  const facetSearch = document.querySelector('#facet-search');
  const facetSort = document.querySelector('#facet-sort');
  const selectedFacets = document.querySelector('#selected-facets');
  const facetButtons = [];
  const facetSelects = [];
  const facetCategoryButtons = [];
  let facetBrowseSignature = '';
  const customCoverUrls = new Map();
  const failedCoverUrls = new Set();
  const locallyTouchedIds = new Set();
  const uploadRequests = new Map();
  const mutationVersions = new Map();
  const preferenceKey = 'webtoon-shelf.preferences.v1';
  const allowedSorts = new Set(['covers', 'source', 'title']);
  const allowedDensities = new Set(['comfortable', 'compact']);
  const state = { group: 'all', query: '', onlyCovers: false, sort: 'covers', density: 'comfortable', facets: {}, tagBrowser: { category: 'popular', sort: 'popular', open: true } };
  const browseCategories = new Set(['popular', 'all', ...(facetModel?.categories.filter(category => category.kind === 'tags').map(category => category.id) || [])]);
  let coverDatabase = null;
  let selectedItem = null;
  let visibleItems = [];
  let detailItems = [];
  let detailIndex = -1;
  let focusReturnItemId = null;
  let renderQueued = false;
  let toastTimer;
  let swipeStart = null;

  const normalize = value => value.normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/\s+/g, '');
  // Motion is optional: browsing and saved images remain usable if effects are unavailable.
  function motion(method, ...args) {
    try { return window.ShelfMotion?.[method]?.(...args); }
    catch (_) { return null; }
  }
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  function loadPreferences() {
    try {
      const saved = JSON.parse(localStorage.getItem(preferenceKey));
      if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return;
      if (saved.group === 'all' || groupById.has(saved.group)) state.group = saved.group;
      if (typeof saved.query === 'string') state.query = saved.query.slice(0, 500);
      if (typeof saved.onlyCovers === 'boolean') state.onlyCovers = saved.onlyCovers;
      if (allowedSorts.has(saved.sort)) state.sort = saved.sort;
      if (allowedDensities.has(saved.density)) state.density = saved.density;
      state.facets = facetModel?.clean(saved.facets) || {};
      if (saved.tagBrowser && typeof saved.tagBrowser === 'object') {
        if (browseCategories.has(saved.tagBrowser.category)) state.tagBrowser.category = saved.tagBrowser.category;
        if (['popular', 'alpha'].includes(saved.tagBrowser.sort)) state.tagBrowser.sort = saved.tagBrowser.sort;
        if (typeof saved.tagBrowser.open === 'boolean') state.tagBrowser.open = saved.tagBrowser.open;
      }
    } catch (_) { /* Storage can be unavailable in private or restricted browsers. */ }
  }

  function savePreferences() {
    try { localStorage.setItem(preferenceKey, JSON.stringify(state)); }
    catch (_) { /* Browsing remains available without saved preferences. */ }
  }

  function notify(message, tone = 'info') {
    if (!toast) return;
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.dataset.tone = tone;
    toast.hidden = false;
    toast.classList.add('is-visible');
    toastTimer = setTimeout(() => {
      toast.classList.remove('is-visible');
      toast.hidden = true;
    }, 4800);
  }

  function currentCover(item) {
    const cover = coverManifest[item.title];
    if (cover?.shared === true) {
      return typeof cover.url === 'string' && !failedCoverUrls.has(cover.url) ? cover : null;
    }
    const ownUrl = customCoverUrls.get(item.id);
    if (ownUrl && !failedCoverUrls.has(ownUrl)) {
      return { url: ownUrl, source: '내 기기에 저장한 이미지', type: 'custom' };
    }
    return cover && typeof cover.url === 'string' && !failedCoverUrls.has(cover.url) ? cover : null;
  }

  function updateCoverInfo() {
    if (!selectedItem) return;
    const cover = currentCover(selectedItem);
    const shared = coverManifest[selectedItem.title]?.shared === true;
    document.querySelector('#cover-source').textContent = cover
      ? '표지: ' + cover.source
      : shared ? '공통 표지를 불러오지 못했어요. 페이지를 새로고침해 주세요.' : '아직 표지를 등록하지 않은 작품이에요.';
    document.querySelector('.detail-cover-actions').hidden = shared;
    document.querySelector('.detail-storage-hint').textContent = shared
      ? '이 작품은 폰과 패드에서 같은 공통 표지를 사용해요.'
      : '선택한 사진은 이 브라우저에만 저장돼요. GitHub 저장소에는 자동 업로드되지 않아요.';
    document.querySelector('#cover-upload').disabled = shared;
    document.querySelector('#clear-cover').hidden = shared || !customCoverUrls.has(selectedItem.id);
    document.querySelector('#clear-cover').disabled = shared;
  }

  function updateDetailArt() {
    if (!selectedItem || !dialog.open) return;
    detailArt.replaceChildren(createArt(selectedItem, originalIndex.get(selectedItem.id), true));
    updateCoverInfo();
  }

  function queueRender() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      render();
      updateDetailArt();
    });
  }

  function handleImageError(event) {
    const image = event.target;
    if (image.tagName !== 'IMG' || !image.dataset.coverUrl) return;
    const url = image.dataset.coverUrl;
    image.closest('.card-art')?.classList.remove('has-cover');
    image.remove();
    if (failedCoverUrls.has(url)) return;
    failedCoverUrls.add(url);
    queueRender();
  }

  function createArt(item, index, detail = false) {
    const art = make('div', `card-art palette-${index % 8}${item.title.length > 17 ? ' long-title' : ''}`);
    const cover = currentCover(item);
    if (cover) {
      const image = make('img', 'cover-img');
      image.alt = '';
      image.loading = detail ? 'eager' : 'lazy';
      image.decoding = 'async';
      image.dataset.coverUrl = cover.url;
      if (Number.isFinite(cover.width) && cover.width > 0 && Number.isFinite(cover.height) && cover.height > 0) {
        image.width = cover.width;
        image.height = cover.height;
      }
      image.src = cover.revision ? `${cover.url}?v=${encodeURIComponent(cover.revision)}` : cover.url;
      art.classList.add('has-cover');
      art.append(image);
    }
    const top = make('div', 'card-topline');
    top.append(make('span', '', 'MY BOOKSHELF'));
    const bookmark = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    bookmark.setAttribute('viewBox', '0 0 16 20');
    bookmark.setAttribute('fill', 'none');
    bookmark.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M3 2h10v16l-5-3-5 3V2Z');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.2');
    path.setAttribute('stroke-linejoin', 'round');
    bookmark.append(path);
    top.append(bookmark);
    const bottom = make('div', 'card-bottomline');
    bottom.append(make('span', 'card-imprint', '이야기를 담아두다'), make('span', 'card-symbol', ['✳', '✦', '◒', '✧'][index % 4]));
    art.append(top, make('div', 'card-title', item.title), bottom);
    return art;
  }

  function createCard(item) {
    const article = make('article', 'shelf-item');
    const button = make('button', 'card-button');
    button.type = 'button';
    button.dataset.itemId = item.id;
    button.title = item.title;
    button.setAttribute('aria-label', `${item.title}, 크게 보기`);
    button.setAttribute('aria-haspopup', 'dialog');
    button.append(createArt(item, originalIndex.get(item.id)));
    button.addEventListener('click', () => showDetail(item));
    const caption = make('div', 'card-caption');
    caption.append(make('strong', 'card-work-title', item.title));
    caption.append(make('span', 'status-label', item.groups.map(id => groupById.get(id).shortLabel || groupById.get(id).label).join(' · ')));
    if (item.note) caption.append(make('span', 'uncertain-marker', '메모'));
    article.append(button, caption);
    return article;
  }

  function createFilters() {
    for (const option of [{ id: 'all', label: '전체' }, ...groups]) {
      const count = option.id === 'all' ? data.items.length : data.items.filter(item => item.groups.includes(option.id)).length;
      const button = make('button', 'filter-button');
      button.type = 'button';
      button.dataset.group = option.id;
      button.setAttribute('aria-pressed', String(state.group === option.id));
      button.append(make('span', '', option.label), make('span', 'filter-count', String(count)));
      button.addEventListener('click', () => {
        state.group = option.id;
        savePreferences();
        render();
      });
      filters.append(button);
    }
  }

  function cardForId(id) {
    return Array.from(shelf.querySelectorAll('.card-button')).find(button => button.dataset.itemId === id);
  }

  function matchesBasicFilters(item) {
    const query = normalize(state.query);
    const metadata = classification.items[item.id];
    const terms = [item.title, ...(item.aliases || []),
      ...(metadata?.creators || []).map(author => author.name),
      ...(metadata?.tags || []).map(tag => tag.label),
      ...(metadata?.brands || []).map(brand => brand.name)];
    return (state.group === 'all' || item.groups.includes(state.group)) &&
      (!state.onlyCovers || Boolean(currentCover(item))) &&
      (terms.some(term => normalize(term).includes(query)) ||
        (item.exactAliases || []).some(term => normalize(term) === query));
  }

  function changeFacet(category, value, single = false) {
    if (!facetModel) return;
    state.facets = single ? facetModel.select(state.facets, category, value) : facetModel.toggle(state.facets, category, value);
    savePreferences();
    render();
  }

  function createFacetControls() {
    if (!facetPanel || !facetModel || !Object.keys(classification.items).length) {
      if (facetPanel) facetPanel.hidden = true;
      return;
    }
    facetPanel.open = state.tagBrowser.open;
    document.querySelector('#collection').classList.toggle('is-browsing-tags', facetPanel.open);
    facetPanel.addEventListener('toggle', () => {
      state.tagBrowser.open = facetPanel.open;
      document.querySelector('#collection').classList.toggle('is-browsing-tags', facetPanel.open);
      updateBackToTop();
      savePreferences();
    });
    document.querySelector('#facet-verification-note').textContent = `최근 자료 추가·확인: ${classification.updatedAt || classification.checkedAt}. 작품별 확인일과 본편·외전 기준은 상세 정보에서 볼 수 있어요.`;
    const navigation = [
      { id: 'popular', label: '많이 쓰인 태그' },
      ...facetModel.categories.filter(category => category.kind === 'tags'),
      { id: 'all', label: '모든 태그' },
    ];
    for (const category of navigation) {
      const button = make('button', 'facet-category', category.label);
      button.type = 'button';
      button.dataset.category = category.id;
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => {
        state.tagBrowser.category = category.id;
        facetSearch.value = '';
        savePreferences();
        updateFacetControls();
      });
      document.querySelector('#facet-category-nav').append(button);
      facetCategoryButtons.push({ category: category.id, label: category.label, button });
    }
    for (const category of facetModel.categories) {
      const options = facetModel.optionsFor(category.id);
      if (!options.length) continue;
      if (category.kind === 'select') {
        const label = make('label', 'facet-select-label', category.label);
        const select = make('select', '');
        select.setAttribute('aria-label', category.label);
        const all = make('option', '', '전체');
        all.value = '';
        select.append(all);
        for (const option of options) {
          const node = make('option', '', option.label);
          node.value = option.value;
          select.append(node);
        }
        select.addEventListener('change', () => changeFacet(category.id, select.value, true));
        label.append(select);
        document.querySelector('#facet-selects').append(label);
        facetSelects.push({ category: category.id, select });
      } else {
        for (const option of options) {
          const button = make('button', 'facet-option', option.label);
          button.type = 'button';
          button.dataset.category = category.id;
          button.dataset.value = option.value;
          button.setAttribute('aria-pressed', 'false');
          const check = make('span', 'facet-option-check', '+');
          check.setAttribute('aria-hidden', 'true');
          button.prepend(check);
          const count = make('span', 'facet-option-count', String(option.count));
          const kind = make('small', 'facet-option-kind', category.label);
          button.append(count, kind);
          button.addEventListener('click', () => changeFacet(category.id, option.value));
          document.querySelector('#facet-options').append(button);
          facetButtons.push({ category: category.id, option, button, count, kind, check });
        }
      }
    }
    facetSort.value = state.tagBrowser.sort;
    facetSort.addEventListener('change', () => {
      state.tagBrowser.sort = facetSort.value === 'alpha' ? 'alpha' : 'popular';
      savePreferences();
      updateFacetControls();
    });
    facetSearch.addEventListener('input', () => {
      if (facetSearch.value.trim()) state.tagBrowser.category = 'all';
      savePreferences();
      updateFacetControls();
    });
    document.querySelector('#facet-show-results').addEventListener('click', () => {
      facetPanel.open = false;
      state.tagBrowser.open = false;
      document.querySelector('#collection').classList.remove('is-browsing-tags');
      updateBackToTop();
      savePreferences();
      resultCount.focus({ preventScroll: true });
      const headerHeight = document.querySelector('.site-header')?.getBoundingClientRect().height || 0;
      const controlsHeight = document.querySelector('.browse-controls')?.getBoundingClientRect().height || 0;
      const resultTop = resultCount.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: Math.max(0, resultTop - headerHeight - controlsHeight - 18), behavior: 'auto' });
    });
  }

  function updateFacetControls() {
    if (!facetModel || !facetPanel || facetPanel.hidden) return;
    const base = data.items.filter(matchesBasicFilters);
    const counts = facetModel.counts(state.facets, base.map(item => item.id));
    const matchingCount = (category, value) => counts[category]?.get(value) || 0;
    const options = facetModel.browse({ category: state.tagBrowser.category, query: facetSearch.value, sort: state.tagBrowser.sort });
    const signature = `${state.tagBrowser.category}/${state.tagBrowser.sort}/${facetSearch.value}`;
    if (signature !== facetBrowseSignature) {
      const visible = new Set(options.map(option => `${option.category}/${option.value}`));
      const byKey = new Map(facetButtons.map(control => [`${control.category}/${control.option.value}`, control]));
      for (const control of facetButtons) control.button.hidden = !visible.has(`${control.category}/${control.option.value}`);
      for (const option of options) document.querySelector('#facet-options').append(byKey.get(`${option.category}/${option.value}`).button);
      facetBrowseSignature = signature;
    }
    const broadView = ['popular', 'all'].includes(state.tagBrowser.category);
    for (const control of facetButtons) {
      const selected = Boolean(state.facets[control.category]?.includes(control.option.value));
      const count = matchingCount(control.category, control.option.value);
      control.button.setAttribute('aria-pressed', String(selected));
      control.button.setAttribute('aria-label', `${control.option.label}, 다른 조건에 맞는 작품 ${count}편`);
      control.button.classList.toggle('has-no-matches', count === 0);
      control.check.textContent = selected ? '✓' : '+';
      control.kind.hidden = !broadView;
      control.count.textContent = String(count);
    }
    for (const control of facetSelects) {
      control.select.value = state.facets[control.category]?.[0] || '';
      for (const option of control.select.options) {
        if (!option.value) continue;
        const count = matchingCount(control.category, option.value);
        option.textContent = `${facetModel.labelFor(control.category, option.value)} (${count})`;
        option.disabled = !option.selected && count === 0;
      }
    }
    for (const control of facetCategoryButtons) control.button.setAttribute('aria-pressed', String(control.category === state.tagBrowser.category));
    const activeCategory = facetCategoryButtons.find(control => control.category === state.tagBrowser.category);
    document.querySelector('#facet-browse-title').textContent = facetSearch.value.trim() ? '태그 검색 결과' : activeCategory.label;
    document.querySelector('#facet-browse-count').textContent = state.tagBrowser.category === 'popular'
      ? `책장에 자주 쓰인 태그 ${options.length}개`
      : `${options.length}개 태그 · 다시 누르면 선택을 해제해요`;
    document.querySelector('#facet-no-tags').hidden = options.length > 0;
    const selectedCount = facetModel.count(state.facets);
    const extraCount = ['status', 'author', 'brand'].reduce((total, category) => total + (state.facets[category]?.length || 0), 0);
    document.querySelector('#facet-selection-count').textContent = selectedCount ? `${selectedCount}개 조건 선택` : '';
    document.querySelector('#facet-more-count').textContent = extraCount ? `선택 ${extraCount}개` : '';
    document.querySelector('#facet-show-results').textContent = `${visibleItems.length}편 보기`;
    document.querySelector('#facet-show-results').setAttribute('aria-label', `현재 조건의 작품 ${visibleItems.length}편 보기`);
    document.querySelector('#facet-result-hint').textContent = !visibleItems.length
      ? (selectedCount ? '함께 맞는 작품이 없어요. 선택 조건을 하나씩 빼보세요.' : '검색어나 읽기 분류를 바꾸어 다른 작품도 살펴보세요.')
      : selectedCount ? `${selectedCount}개 조건으로 책장을 골랐어요.` : '마음에 드는 태그를 눌러보세요.';
    selectedFacets.replaceChildren();
    selectedFacets.hidden = !selectedCount;
    let index = 0;
    for (const category of facetModel.categories) {
      for (const value of state.facets[category.id] || []) {
        const button = make('button', 'selected-facet', `${category.label}: ${facetModel.labelFor(category.id, value)}`);
        const position = index++;
        button.type = 'button';
        button.setAttribute('aria-label', `${category.label} ${facetModel.labelFor(category.id, value)} 조건 빼기`);
        const mark = make('span', 'remove-mark', '×');
        mark.setAttribute('aria-hidden', 'true');
        button.append(mark);
        button.addEventListener('click', () => {
          changeFacet(category.id, value);
          const remaining = selectedFacets.querySelectorAll('button');
          (remaining[Math.min(position, remaining.length - 1)] || facetPanel.querySelector('summary')).focus({ preventScroll: true });
        });
        selectedFacets.append(button);
      }
    }
  }

  function render() {
    const motionSnapshot = motion('capture', shelf);
    const focusedId = document.activeElement?.closest('.card-button')?.dataset.itemId;
    visibleItems = data.items.filter(item => matchesBasicFilters(item) && (!facetModel || facetModel.matches(item.id, state.facets)));
    if (state.sort === 'covers') {
      visibleItems.sort((a, b) => Number(Boolean(currentCover(b))) - Number(Boolean(currentCover(a))) || originalIndex.get(a.id) - originalIndex.get(b.id));
    } else if (state.sort === 'title') {
      visibleItems.sort((a, b) => a.title.localeCompare(b.title, 'ko-KR', { numeric: true }) || originalIndex.get(a.id) - originalIndex.get(b.id));
    }
    shelf.replaceChildren(...visibleItems.map(createCard));
    motion('play', shelf, motionSnapshot);
    if (focusedId) (cardForId(focusedId) || search).focus({ preventScroll: true });
    emptyState.hidden = visibleItems.length !== 0;
    const label = state.group === 'all' ? '전체' : groupById.get(state.group).label;
    resultCount.replaceChildren(document.createTextNode(`${label} `), make('strong', '', `${visibleItems.length}편`));
    if (state.query.trim()) resultCount.append(document.createTextNode(' · 검색 결과'));
    if (facetModel?.count(state.facets)) resultCount.append(document.createTextNode(` · 분류 조건 ${facetModel.count(state.facets)}개`));
    document.querySelector('#cover-count').textContent = '이미지 등록 ' + data.items.filter(item => Boolean(currentCover(item))).length + ' / ' + data.items.length + '편';
    for (const button of filters.children) button.setAttribute('aria-pressed', String(button.dataset.group === state.group));
    if (clearSearch) clearSearch.hidden = !state.query;
    updateFacetControls();
  }

  function setZoom(zoomed) {
    dialog.classList.toggle('is-zoomed', zoomed);
    if (zoomCover) {
      zoomCover.setAttribute('aria-pressed', String(zoomed));
      zoomCover.textContent = zoomed ? '기본 크기' : '크게 보기';
    }
  }

  function renderProfile(item) {
    const container = document.querySelector('#detail-profile');
    if (!container) return;
    const profile = profiles[item.id];
    container.replaceChildren();
    container.hidden = !profile;
    if (!profile) return;

    const metadata = classification.items[item.id];
    if (metadata) {
      const catalogue = make('div', 'profile-catalogue');
      const creators = make('div', 'profile-creators');
      for (const author of metadata.creators || []) {
        const credit = make('span', '');
        credit.append(make('span', 'profile-creator-role', author.role), make('strong', '', author.name));
        if (author.scope) credit.append(make('span', 'profile-creator-role', ` (${author.scope})`));
        creators.append(credit);
      }
      const serialization = metadata.serialization;
      const statusBasis = serialization.confidence === 'reference' ? '참고자료 기준' : serialization.confidence === 'unknown' ? '현재 상태 미확인' : '공식 정보 기준';
      catalogue.append(creators, make('span', 'profile-status', serialization.state),
        make('p', 'profile-status-detail', serialization.detail),
        make('p', 'profile-status-detail', `${serialization.scope} · ${serialization.checkedAt} 확인 · ${statusBasis}`));
      container.append(catalogue);
    }
    const tags = make('div', 'profile-tags');
    if (metadata && facetModel) {
      for (const tag of metadata.tags || []) {
        const button = make('button', 'profile-tag', tag.label);
        button.type = 'button';
        button.setAttribute('aria-label', `${tag.label} 분류로 책장 보기`);
        button.addEventListener('click', () => {
          const value = facetModel.keyOf(tag.label);
          if (!state.facets[tag.category]?.includes(value)) state.facets = facetModel.toggle(state.facets, tag.category, value);
          state.tagBrowser.category = tag.category;
          if (facetSearch) facetSearch.value = '';
          savePreferences();
          render();
          focusReturnItemId = null;
          dialog.close();
          requestAnimationFrame(() => document.querySelector('#collection').scrollIntoView({ block: 'start', behavior: 'auto' }));
        });
        tags.append(button);
      }
    } else {
      for (const tag of profile.tags || []) tags.append(make('span', 'profile-tag', tag));
    }
    const introduction = make('div', 'profile-introduction');
    introduction.append(make('h3', '', '이야기 소개'), make('p', '', profile.synopsis));

    const characters = make('div', 'profile-block');
    const characterList = make('ul', 'profile-characters');
    for (const character of profile.characters || []) {
      const row = make('li', '');
      row.append(make('strong', '', character.name), make('span', '', character.role));
      characterList.append(row);
    }
    characters.append(make('h3', '', '주요 인물'), characterList);
    const setting = make('div', 'profile-block');
    setting.append(make('h3', '', '배경과 설정'), make('p', '', profile.setting));

    const plot = make('details', 'profile-plot');
    plot.append(make('summary', '', '줄거리 더 보기'), make('p', '', profile.plot));
    container.append(tags, introduction, characters, setting, plot);
    if (profile.researchNote && profile.confidence === 'limited') {
      container.append(make('p', 'profile-research-note', profile.researchNote));
    }

    const attribution = make('details', 'profile-sources');
    attribution.append(make('summary', '', '소개 출처'));
    const sourceList = make('ul', '');
    const sourceKeys = new Set();
    for (const source of [...(profile.sources || []), ...(metadata?.sources || [])]) {
      const sourceKey = `${source.domain}/${source.documentId || source.label}`;
      if (sourceKeys.has(sourceKey)) continue;
      sourceKeys.add(sourceKey);
      const row = make('li', '');
      const label = source.label.includes(source.site) ? source.label : `${source.site} · ${source.label}`;
      row.append(make('span', '', label));
      row.append(make('small', 'profile-source-reference', source.domain + (source.documentId ? ` · ${source.documentId}` : '')));
      sourceList.append(row);
    }
    attribution.append(sourceList, make('p', 'profile-checked', `공개 작품 소개 기준 · ${profile.checkedAt}`));
    if (metadata?.researchNote) attribution.append(make('p', 'profile-checked', metadata.researchNote));
    container.append(attribution);
  }

  function selectDetail(index) {
    if (index < 0 || index >= detailItems.length) return;
    const wasOpen = dialog.open;
    detailIndex = index;
    selectedItem = detailItems[index];
    focusReturnItemId = selectedItem.id;
    detailArt.replaceChildren(createArt(selectedItem, originalIndex.get(selectedItem.id), true));
    document.querySelector('#detail-title').textContent = selectedItem.title;
    document.querySelector('#detail-groups').replaceChildren(...selectedItem.groups.map(id => make('span', 'detail-badge', groupById.get(id).label)));
    const note = document.querySelector('#detail-note');
    note.textContent = selectedItem.note || '';
    note.hidden = !selectedItem.note;
    renderProfile(selectedItem);
    document.querySelector('#cover-upload').value = '';
    const focusedNavigation = document.activeElement;
    if (previousWork) previousWork.disabled = detailIndex === 0;
    if (nextWork) nextWork.disabled = detailIndex === detailItems.length - 1;
    if (focusedNavigation === previousWork && previousWork.disabled) {
      (nextWork && !nextWork.disabled ? nextWork : document.querySelector('#close-dialog')).focus({ preventScroll: true });
    } else if (focusedNavigation === nextWork && nextWork.disabled) {
      (previousWork && !previousWork.disabled ? previousWork : document.querySelector('#close-dialog')).focus({ preventScroll: true });
    }
    dialog.scrollTop = 0;
    const position = document.querySelector('#detail-position');
    if (position) position.textContent = `${detailIndex + 1} / ${detailItems.length}`;
    updateCoverInfo();
    if (wasOpen) motion('detail', detailArt);
  }

  function showDetail(item) {
    const origin = cardForId(item.id)?.querySelector('.card-art')?.getBoundingClientRect();
    detailItems = visibleItems.slice();
    selectDetail(detailItems.findIndex(candidate => candidate.id === item.id));
    setZoom(false);
    dialog.showModal();
    motion('open', dialog, detailArt, origin);
    document.body.classList.add('dialog-open');
    document.querySelector('#close-dialog').focus({ preventScroll: true });
  }

  function resetFilters() {
    state.group = 'all';
    state.query = '';
    state.onlyCovers = false;
    state.facets = {};
    state.tagBrowser.category = 'popular';
    if (facetSearch) facetSearch.value = '';
    search.value = '';
    onlyCovers.checked = false;
    savePreferences();
    render();
  }

  function setDensity(density) {
    if (!allowedDensities.has(density)) return;
    const motionSnapshot = motion('capture', shelf);
    state.density = density;
    document.documentElement.dataset.density = density;
    for (const button of document.querySelectorAll('[data-density]')) {
      if (button === document.documentElement) continue;
      button.setAttribute('aria-pressed', String(button.dataset.density === density));
    }
    motion('play', shelf, motionSnapshot);
  }

  function nextMutation(id) {
    const version = (mutationVersions.get(id) || 0) + 1;
    mutationVersions.set(id, version);
    locallyTouchedIds.add(id);
    return version;
  }

  function applyCustomCover(id, url) {
    const old = customCoverUrls.get(id);
    if (url) customCoverUrls.set(id, url);
    else customCoverUrls.delete(id);
    if (old && old !== url) {
      URL.revokeObjectURL(old);
      failedCoverUrls.delete(old);
    }
    render();
    updateDetailArt();
  }

  function initSavedCovers() {
    return new Promise(resolve => {
      if (!('indexedDB' in window)) { resolve(null); return; }
      let request;
      try { request = indexedDB.open('webtoon-shelf-local-covers', 1); }
      catch (_) { resolve(null); return; }
      let settled = false;
      const settle = value => {
        if (!settled) { settled = true; resolve(value); }
      };
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains('images')) request.result.createObjectStore('images');
      };
      request.onblocked = () => settle(null);
      request.onerror = () => settle(null);
      request.onsuccess = () => {
        coverDatabase = request.result;
        coverDatabase.onversionchange = () => {
          coverDatabase.close();
          coverDatabase = null;
        };
        settle(coverDatabase);
        let transaction;
        try { transaction = coverDatabase.transaction('images', 'readonly'); }
        catch (_) { return; }
        const cursorRequest = transaction.objectStore('images').openCursor();
        cursorRequest.onsuccess = event => {
          const cursor = event.target.result;
          if (!cursor) return;
          const id = String(cursor.key);
          if (itemById.has(id) && !locallyTouchedIds.has(id) && !customCoverUrls.has(id) && cursor.value instanceof Blob) {
            customCoverUrls.set(id, URL.createObjectURL(cursor.value));
          }
          cursor.continue();
        };
        transaction.oncomplete = () => { render(); updateDetailArt(); };
      };
    });
  }

  function writeStoredCover(id, file) {
    return new Promise((resolve, reject) => {
      if (!coverDatabase) { resolve(false); return; }
      let transaction;
      try {
        transaction = coverDatabase.transaction('images', 'readwrite');
        const store = transaction.objectStore('images');
        if (file) store.put(file, id);
        else store.delete(id);
      } catch (error) { reject(error); return; }
      transaction.oncomplete = () => resolve(true);
      transaction.onabort = () => reject(transaction.error || new Error('Storage transaction aborted'));
      transaction.onerror = () => { /* The abort event reports the final failed transaction. */ };
    });
  }

  async function decodedImageUrl(file) {
    const url = URL.createObjectURL(file);
    const image = new Image();
    try {
      if (typeof image.decode === 'function') {
        image.src = url;
        await image.decode();
      } else {
        await new Promise((resolve, reject) => {
          image.onload = resolve;
          image.onerror = reject;
          image.src = url;
        });
      }
      if (!image.naturalWidth || !image.naturalHeight) throw new Error('Empty image');
      return url;
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
  }

  loadPreferences();
  search.value = state.query;
  search.maxLength = 500;
  onlyCovers.checked = state.onlyCovers;
  sortOrder.value = state.sort;
  setDensity(state.density);

  shelf.addEventListener('error', handleImageError, true);
  detailArt.addEventListener('error', handleImageError, true);
  document.querySelector('#close-dialog').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog || event.detail === 0) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    document.body.classList.remove('dialog-open');
    setZoom(false);
    selectedItem = null;
    detailItems = [];
    detailIndex = -1;
    requestAnimationFrame(() => (cardForId(focusReturnItemId) || search).focus({ preventScroll: true }));
  });
  previousWork?.addEventListener('click', () => selectDetail(detailIndex - 1));
  nextWork?.addEventListener('click', () => selectDetail(detailIndex + 1));
  zoomCover?.addEventListener('click', () => setZoom(!dialog.classList.contains('is-zoomed')));

  detailArt.style.touchAction = 'pan-y pinch-zoom';
  detailArt.addEventListener('touchstart', event => {
    if (event.touches.length !== 1) { swipeStart = null; return; }
    const touch = event.touches[0];
    swipeStart = { x: touch.clientX, y: touch.clientY, time: performance.now() };
  }, { passive: true });
  detailArt.addEventListener('touchend', event => {
    if (!swipeStart || event.changedTouches.length !== 1) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - swipeStart.x;
    const dy = touch.clientY - swipeStart.y;
    const duration = performance.now() - swipeStart.time;
    swipeStart = null;
    if (duration < 900 && Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) selectDetail(detailIndex + (dx < 0 ? 1 : -1));
  }, { passive: true });
  detailArt.addEventListener('touchcancel', () => { swipeStart = null; }, { passive: true });

  search.addEventListener('input', () => {
    state.query = search.value;
    savePreferences();
    render();
  });
  clearSearch?.addEventListener('click', () => {
    state.query = '';
    search.value = '';
    savePreferences();
    render();
    search.focus({ preventScroll: true });
  });
  search.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || dialog.open || !state.query) return;
    event.preventDefault();
    state.query = '';
    search.value = '';
    savePreferences();
    render();
  });
  document.querySelector('#reset-search')?.addEventListener('click', () => {
    resetFilters();
    search.focus({ preventScroll: true });
  });
  sortOrder.addEventListener('change', event => {
    if (!allowedSorts.has(event.target.value)) return;
    state.sort = event.target.value;
    savePreferences();
    render();
  });
  onlyCovers.addEventListener('change', event => {
    state.onlyCovers = event.target.checked;
    savePreferences();
    render();
  });
  for (const button of document.querySelectorAll('button[data-density]')) {
    button.addEventListener('click', () => { setDensity(button.dataset.density); savePreferences(); });
  }

  document.addEventListener('keydown', event => {
    const target = event.target;
    const editable = target instanceof Element && (target.isContentEditable || Boolean(target.closest('input, textarea, select, [contenteditable="true"]')));
    if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || editable) return;
    if (dialog.open) {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        selectDetail(detailIndex + (event.key === 'ArrowRight' ? 1 : -1));
      }
      return;
    }
    if (event.key === '/') {
      event.preventDefault();
      search.focus();
    }
  });

  function updateBackToTop() {
    if (backToTop) backToTop.hidden = window.scrollY < 650 || Boolean(facetPanel?.open);
  }
  window.addEventListener('scroll', updateBackToTop, { passive: true });
  backToTop?.addEventListener('click', () => {
    const collection = document.querySelector('#collection');
    const top = collection.getBoundingClientRect().top + window.scrollY - 20;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelector('#collection-title').focus({ preventScroll: true });
    window.scrollTo({ top: Math.max(0, top), behavior: reducedMotion ? 'auto' : 'smooth' });
  });

  const databaseReady = initSavedCovers();
  document.querySelector('#cover-upload').addEventListener('change', async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !selectedItem) return;
    const item = selectedItem;
    if (coverManifest[item.title]?.shared === true) return;
    if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) {
      notify('8MB 이하 이미지 파일만 선택해 주세요.', 'error');
      return;
    }
    const requestVersion = (uploadRequests.get(item.id) || 0) + 1;
    uploadRequests.set(item.id, requestVersion);
    let url;
    try { url = await decodedImageUrl(file); }
    catch (_) { notify('이미지를 열 수 없어요. 다른 이미지 파일을 선택해 주세요.', 'error'); return; }
    if (uploadRequests.get(item.id) !== requestVersion) { URL.revokeObjectURL(url); return; }
    await databaseReady;
    if (uploadRequests.get(item.id) !== requestVersion) { URL.revokeObjectURL(url); return; }
    const version = nextMutation(item.id);
    try {
      const persisted = await writeStoredCover(item.id, file);
      if (mutationVersions.get(item.id) !== version) { URL.revokeObjectURL(url); return; }
      applyCustomCover(item.id, url);
      notify(persisted ? '이 브라우저에 이미지를 저장했어요.' : '이미지를 임시로 표시했어요. 이 브라우저에서는 저장할 수 없어요.', persisted ? 'success' : 'info');
    } catch (_) {
      URL.revokeObjectURL(url);
      notify('이미지를 저장하지 못했어요. 기존 이미지는 그대로 유지했어요.', 'error');
    }
  });

  document.querySelector('#clear-cover').addEventListener('click', async () => {
    if (!selectedItem) return;
    const item = selectedItem;
    if (coverManifest[item.title]?.shared === true) return;
    uploadRequests.set(item.id, (uploadRequests.get(item.id) || 0) + 1);
    await databaseReady;
    const version = nextMutation(item.id);
    try {
      const persisted = await writeStoredCover(item.id, null);
      if (mutationVersions.get(item.id) !== version) return;
      applyCustomCover(item.id, null);
      notify(persisted ? '내 이미지를 지웠어요.' : '임시 이미지를 지웠어요.', 'success');
    } catch (_) {
      notify('저장된 이미지를 지우지 못했어요. 다시 시도해 주세요.', 'error');
    }
  });

  document.querySelector('#total-count').textContent = `${data.items.length}편`;
  createFilters();
  createFacetControls();
  render();
  updateBackToTop();
})();
