(() => {
  'use strict';

  const data = window.SHELF_DATA;
  const shelf = document.querySelector('#shelf');
  const filters = document.querySelector('#filters');
  const search = document.querySelector('#search');
  const resultCount = document.querySelector('#result-count');
  const emptyState = document.querySelector('#empty-state');
  const dialog = document.querySelector('#detail-dialog');
  const groups = data.groups;
  const groupById = new Map(groups.map(group => [group.id, group]));
  const state = { group: 'all', query: '' };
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
      (state.group === 'all' || item.groups.includes(state.group)) && normalize(item.title).includes(query)
    );
    shelf.replaceChildren(...visible.map(createCard));
    emptyState.hidden = visible.length !== 0;
    const label = state.group === 'all' ? '전체' : groupById.get(state.group).label;
    resultCount.replaceChildren(document.createTextNode(`${label} `), make('strong', '', `${visible.length}편`));
    if (state.query.trim()) resultCount.append(document.createTextNode(' · 검색 결과'));
    for (const button of filters.children) button.setAttribute('aria-pressed', String(button.dataset.group === state.group));
  }

  function showDetail(item, index, button) {
    lastOpenedButton = button;
    document.querySelector('#detail-art').replaceChildren(createArt(item, index));
    document.querySelector('#detail-title').textContent = item.title;
    document.querySelector('#detail-groups').replaceChildren(...item.groups.map(id => make('span', 'detail-badge', groupById.get(id).label)));
    const note = document.querySelector('#detail-note');
    note.textContent = item.note || '';
    note.hidden = !item.note;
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
  document.querySelector('#total-count').textContent = `${data.items.length}편`;
  createFilters();
  render();
})();
