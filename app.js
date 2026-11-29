(() => {
  'use strict';

  const data = window.SHELF_DATA;
  const coverManifest = window.SHELF_COVERS || {};
  const customCoverUrls = new Map();
  let coverDatabase = null;
  let selectedItem = null;

  function currentCover(item) {
    const ownUrl = customCoverUrls.get(item.id);
    return ownUrl ? { url: ownUrl, source: '내 기기에 저장한 이미지', type: 'custom' } : (coverManifest[item.title] || null);
  }

  function updateCoverInfo() {
    if (!selectedItem) return;
    const cover = currentCover(selectedItem);
    document.querySelector('#cover-source').textContent = cover
      ? '표지: ' + cover.source
      : '아직 확인된 표지가 없는 작품이에요.';
    document.querySelector('#clear-cover').hidden = !customCoverUrls.has(selectedItem.id);
  }

  function updateDetailArt() {
    if (!selectedItem) return;
    document.querySelector('#detail-art').replaceChildren(createArt(selectedItem, data.items.indexOf(selectedItem)));
    updateCoverInfo();
  }

  function initSavedCovers() {
    if (!('indexedDB' in window)) return;
    const request = indexedDB.open('webtoon-shelf-local-covers', 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('images')) request.result.createObjectStore('images');
    };
    request.onsuccess = () => {
      coverDatabase = request.result;
      const cursorRequest = coverDatabase.transaction('images', 'readonly').objectStore('images').openCursor();
      cursorRequest.onsuccess = event => {
        const cursor = event.target.result;
        if (!cursor) {
          render();
          updateDetailArt();
          return;
        }
        if (cursor.value instanceof Blob) customCoverUrls.set(cursor.key, URL.createObjectURL(cursor.value));
        cursor.continue();
      };
    };
    request.onerror = () => { /* 개인 이미지 저장소를 사용할 수 없어도 목록은 계속 표시 */ };
  }

  const shelf = document.querySelector('#shelf');
  const filters = document.querySelector('#filters');
  const search = document.querySelector('#search');
  const resultCount = document.querySelector('#result-count');
  const emptyState = document.querySelector('#empty-state');
  const dialog = document.querySelector('#detail-dialog');
  const groups = data.groups;
  const groupById = new Map(groups.map(group => [group.id, group]));
  const state = { group: 'all', query: '', onlyCovers: false, sort: 'covers' };
  let lastOpenedButton = null;

  const normalize = value => value.normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/\s+/g, '');
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  function createArt(item, index) {
    const art = make('div', `card-art palette-${index % 8}${item.title.length > 17 ? ' long-title' : ''}`);
    const cover = currentCover(item);
    if (cover) {
      const image = make('img', 'cover-img');
      image.alt = '';
      image.loading = 'lazy';
      image.decoding = 'async';
      image.referrerPolicy = 'no-referrer';
      image.src = cover.url;
      image.addEventListener('error', () => {
        image.remove();
        art.classList.remove('has-cover');
      });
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
    const index = data.items.indexOf(item);
    const article = make('article', 'shelf-item');
    const button = make('button', 'card-button');
    button.type = 'button';
    button.setAttribute('aria-label', `${item.title}, 크게 보기`);
    button.setAttribute('aria-haspopup', 'dialog');
    button.append(createArt(item, index));
    button.addEventListener('click', () => showDetail(item, index, button));
    const caption = make('div', 'card-caption');
    caption.append(make('strong', 'card-work-title', item.title));
    caption.append(make('span', 'status-label', item.groups.map(id => groupById.get(id).shortLabel || groupById.get(id).label).join(' · ')));
    if (item.note) caption.append(make('span', 'uncertain-marker', '메모'));
    article.append(button, caption);
    return article;
  }

  function createFilters() {
    const options = [{ id: 'all', label: '전체' }, ...groups];
    for (const option of options) {
      const count = option.id === 'all' ? data.items.length : data.items.filter(item => item.groups.includes(option.id)).length;
      const button = make('button', 'filter-button');
      button.type = 'button';
      button.dataset.group = option.id;
      button.setAttribute('aria-pressed', String(state.group === option.id));
      button.append(make('span', '', option.label), make('span', 'filter-count', String(count)));
      button.addEventListener('click', () => {
        state.group = option.id;
        render();
      });
      filters.append(button);
    }
  }

  function render() {
    const query = normalize(state.query);
    const visible = data.items.filter(item =>
      (state.group === 'all' || item.groups.includes(state.group)) && (!state.onlyCovers || Boolean(currentCover(item))) && normalize(item.title).includes(query)
    );
    if (state.sort === 'covers') visible.sort((a, b) => Number(Boolean(currentCover(b))) - Number(Boolean(currentCover(a))));
    shelf.replaceChildren(...visible.map(createCard));
    emptyState.hidden = visible.length !== 0;
    const label = state.group === 'all' ? '전체' : groupById.get(state.group).label;
    resultCount.replaceChildren(document.createTextNode(`${label} `), make('strong', '', `${visible.length}편`));
    if (state.query.trim()) resultCount.append(document.createTextNode(' · 검색 결과'));
    document.querySelector('#cover-count').textContent = '등록된 표지 ' + data.items.filter(item => Boolean(currentCover(item))).length + ' / ' + data.items.length + '편';
    for (const button of filters.children) button.setAttribute('aria-pressed', String(button.dataset.group === state.group));
  }

  function showDetail(item, index, button) {
    lastOpenedButton = button;
    selectedItem = item;
    document.querySelector('#detail-art').replaceChildren(createArt(item, index));
    document.querySelector('#detail-title').textContent = item.title;
    document.querySelector('#detail-groups').replaceChildren(...item.groups.map(id => make('span', 'detail-badge', groupById.get(id).label)));
    const note = document.querySelector('#detail-note');
    note.textContent = item.note || '';
    note.hidden = !item.note;
    updateCoverInfo();
    dialog.showModal();
    document.body.classList.add('dialog-open');
    document.querySelector('#close-dialog').focus();
  }

  document.querySelector('#close-dialog').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    document.body.classList.remove('dialog-open');
    if (lastOpenedButton?.isConnected) lastOpenedButton.focus();
  });
  search.addEventListener('input', () => {
    state.query = search.value;
    render();
  });
  document.querySelector('#reset-search').addEventListener('click', () => {
    state.group = 'all';
    state.query = '';
    search.value = '';
    render();
    search.focus();
  });
  document.querySelector('#sort-order').addEventListener('change', event => {
    state.sort = event.target.value;
    render();
  });

  document.querySelector('#only-covers').addEventListener('change', event => {
    state.onlyCovers = event.target.checked;
    render();
  });

  document.querySelector('#cover-upload').addEventListener('change', event => {
    const file = event.target.files && event.target.files[0];
    if (!file || !selectedItem) return;
    if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) {
      window.alert('8MB 이하 이미지 파일만 선택해 주세요.');
      event.target.value = '';
      return;
    }
    const old = customCoverUrls.get(selectedItem.id);
    if (old) URL.revokeObjectURL(old);
    customCoverUrls.set(selectedItem.id, URL.createObjectURL(file));
    if (coverDatabase) {
      const tx = coverDatabase.transaction('images', 'readwrite');
      tx.objectStore('images').put(file, selectedItem.id);
      tx.onerror = () => window.alert('브라우저에 이미지를 저장하지 못했어요. 새로고침하면 없어질 수 있어요.');
    } else {
      window.alert('현재 브라우저에서는 이미지가 임시로만 표시될 수 있어요.');
    }
    event.target.value = '';
    updateDetailArt();
    render();
  });

  document.querySelector('#clear-cover').addEventListener('click', () => {
    if (!selectedItem) return;
    const current = customCoverUrls.get(selectedItem.id);
    if (current) URL.revokeObjectURL(current);
    customCoverUrls.delete(selectedItem.id);
    if (coverDatabase) coverDatabase.transaction('images', 'readwrite').objectStore('images').delete(selectedItem.id);
    updateDetailArt();
    render();
  });

  document.querySelector('#total-count').textContent = `${data.items.length}편`;
  createFilters();
  render();
  initSavedCovers();
})();
