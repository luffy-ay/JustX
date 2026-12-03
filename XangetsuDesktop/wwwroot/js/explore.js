/* ============================================================
   Explore / search + schedule
   ============================================================ */
(function () {
  'use strict';
  const XG = window.XG;

  const GENRES = ['Action', 'Adventure', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Horror', 'Mahou Shoujo', 'Mecha', 'Music', 'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller'];
  const ANIME_FORMATS = [['TV', 'TV Series'], ['MOVIE', 'Movie'], ['OVA', 'OVA'], ['ONA', 'ONA'], ['SPECIAL', 'Special']];
  const ANIME_STATUS = [['RELEASING', 'Airing'], ['FINISHED', 'Finished'], ['NOT_YET_RELEASED', 'Upcoming']];
  const MANGA_TYPES = [['MANGA', 'Manga'], ['MANHWA', 'Manhwa'], ['ONE_SHOT', 'One-shot'], ['NOVEL', 'Novel']];
  const MANGA_STATUS = [['ONGOING', 'Ongoing'], ['COMPLETED', 'Completed'], ['HIATUS', 'Hiatus'], ['CANCELLED', 'Cancelled']];
  const SORTS = [['popular', 'Most popular'], ['trending', 'Trending']];

  function years() {
    const y = new Date().getFullYear() + 1;
    const out = [];
    for (let i = y; i >= 1940; i--) out.push([String(i), String(i)]);
    return out;
  }

  function selectHtml(name, label, value, options, allLabel) {
    let out = '<select class="select" data-filter="' + name + '" aria-label="' + XG.esc(label) + '">';
    out += '<option value="">' + XG.esc(allLabel) + '</option>';
    options.forEach(([v, l]) => {
      out += '<option value="' + XG.esc(v) + '"' + (String(value) === String(v) ? ' selected' : '') + '>' + XG.esc(l) + '</option>';
    });
    return out + '</select>';
  }

  function applyFilter(name, value) {
    const cur = location.hash || '#/home';
    const qi = cur.indexOf('?');
    const path = qi >= 0 ? cur.slice(0, qi) : cur;
    const p = new URLSearchParams(qi >= 0 ? cur.slice(qi + 1) : '');
    if (value) p.set(name, value);
    else p.delete(name);
    p.delete('page');
    const qs = p.toString();
    XG.go(path + (qs ? '?' + qs : ''));
  }

  XG.renderSearch = async function (kind, params, seq) {
    const view = XG.$('#view');
    const manga = kind === 'manga';
    const q = (params.q || '').trim();
    const genre = params.genre || '';
    const format = params.format || '';
    const status = params.status || '';
    const year = params.year || '';
    const sort = params.sort || 'popular';
    const page = Math.max(1, Number(params.page || 1));

    const genreOptions = GENRES.map((g) => [g, g]);
    const formatOptions = manga ? MANGA_TYPES : ANIME_FORMATS;
    const statusOptions = manga ? MANGA_STATUS : ANIME_STATUS;
    const formatLabel = manga ? 'Type' : 'Format';

    view.innerHTML =
      '<div class="search-page">' +
        '<div class="search-head">' +
          '<div><h1>' + (q ? 'Search ' + (manga ? 'manga' : 'anime') : 'Explore ' + (manga ? 'manga' : 'anime')) + '</h1>' +
          '<p>' + (q ? 'Results for “' + XG.esc(q) + '”' : (manga ? 'Thousands of series across every source' : 'Every series, movie and special in the catalogue')) + '</p></div>' +
          '<div class="search-tabs">' +
            '<a class="' + (!manga ? 'active' : '') + '" href="#/search?kind=anime' + (q ? '&q=' + encodeURIComponent(q) : '') + '">Anime</a>' +
            '<a class="' + (manga ? 'active' : '') + '" href="#/search?kind=manga' + (q ? '&q=' + encodeURIComponent(q) : '') + '">Manga</a>' +
          '</div>' +
        '</div>' +
        '<div class="filter-bar">' +
          selectHtml('genre', 'Genre', genre, genreOptions, 'All genres') +
          selectHtml('format', formatLabel, format, formatOptions, 'All ' + formatLabel.toLowerCase()) +
          selectHtml('status', 'Status', status, statusOptions, 'All status') +
          selectHtml('year', 'Year', year, years(), 'All years') +
          selectHtml('sort', 'Sort', sort, SORTS, 'Most popular') +
          '<a class="filter-clear" href="' + (manga ? '#/manga' : '#/anime') + '">Reset</a>' +
        '</div>' +
        '<div id="searchResults"><div class="sk line sm" style="width:130px;margin-bottom:18px"></div>' + XG.skeletonGrid(12) + '</div>' +
        '<div class="load-more" id="loadMoreWrap"></div>' +
      '</div>';

    const resultBox = XG.$('#searchResults');
    const moreBox = XG.$('#loadMoreWrap');

    const fetchPage = async (p) => {
      if (manga) {
        if (q) {
          return XG.api('/manga/search', { params: { q, page: p }, ttl: 120000 });
        }
        return XG.api('/manga/browse', { params: { genre, type: format, status, year, sort, page: p }, ttl: 120000 });
      }
      return XG.api('/search', { params: { q, genre, type: format, status, year, sort, page: p }, ttl: 120000 });
    };

    let state;
    try {
      const data = await fetchPage(page);
      state = {
        kind,
        page,
        results: (data.results || []).map(manga ? XG.normManga : XG.normAnime).filter(Boolean),
        hasNext: manga ? !!(data.pagination && data.pagination.hasNextPage) : !!(data.pageInfo && data.pageInfo.hasNextPage),
      };
    } catch (err) {
      if (seq !== XG.navSeq) return;
      resultBox.innerHTML = XG.errorView(err.message);
      return;
    }
    if (seq !== XG.navSeq) return;

    if (!state.results.length) {
      resultBox.innerHTML = XG.emptyState(
        manga ? 'book' : 'tv',
        'Nothing found',
        'Try a different search term, or loosen the filters.',
        '<a class="btn btn-ghost btn-sm" href="' + (manga ? '#/manga' : '#/anime') + '">Clear filters</a>'
      );
      return;
    }

    resultBox.innerHTML =
      '<div class="section-sub" style="margin-bottom:14px">' + (state.results.length >= 24 ? 'Showing the first 24 results' : state.results.length + ' result' + (state.results.length === 1 ? '' : 's')) + '</div>' +
      '<div class="results-grid" id="searchGrid">' + state.results.map((i) => XG.posterCard(i, kind)).join('') + '</div>';

    const renderMore = () => {
      if (state.hasNext) {
        moreBox.innerHTML = '<button class="btn btn-ghost" id="loadMoreBtn">' + XG.icon('plus') + 'Load more</button>';
        const btn = XG.$('#loadMoreBtn');
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          btn.innerHTML = '<span class="spinner" style="width:16px;height:16px;border-width:2px"></span> Loading…';
          try {
            const nextData = await fetchPage(state.page + 1);
            const next = (nextData.results || []).map(manga ? XG.normManga : XG.normAnime).filter(Boolean);
            if (next.length) {
              const grid = XG.$('#searchGrid');
              grid.insertAdjacentHTML('beforeend', next.map((i) => XG.posterCard(i, kind)).join(''));
              state.page += 1;
              state.hasNext = manga ? !!(nextData.pagination && nextData.pagination.hasNextPage) : !!(nextData.pageInfo && nextData.pageInfo.hasNextPage);
              const count = grid.children.length;
              const sub = resultBox.querySelector('.section-sub');
              if (sub) sub.textContent = 'Showing ' + count + ' results';
            } else {
              state.hasNext = false;
            }
          } catch (e) {
            XG.toast('Could not load more results', 'error');
          }
          renderMore();
        });
      } else {
        moreBox.innerHTML = '';
      }
    };
    renderMore();

    XG.$$('[data-filter]', view).forEach((sel) => {
      sel.addEventListener('change', () => applyFilter(sel.dataset.filter, sel.value));
    });
  };

  /* ============================ Schedule ============================ */

  XG.renderSchedule = async function (params, seq) {
    const view = XG.$('#view');
    const today = new Date();
    const todayIdx = today.getDay();
    let offset = Number(params.day);
    if (!isFinite(offset) || offset < 0 || offset > 6) offset = 0;

    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      days.push({ offset: i, date: d, name: dayNames[d.getDay()] });
    }

    view.innerHTML =
      '<div class="schedule-page">' +
        '<div class="schedule-head"><div><h1>Schedule</h1>' +
        '<p>What is airing this week</p></div>' +
        '<button class="btn btn-ghost btn-sm" id="schedRefresh">' + XG.icon('refresh') + 'Refresh</button></div>' +
        '<div class="day-tabs" id="dayTabs">' +
          days.map((d) =>
            '<a class="day-tab' + (d.offset === offset ? ' active' : '') + '" href="#/schedule?day=' + d.offset + '">' +
              (d.offset === 0 ? 'Today' : d.name.slice(0, 3)) +
              '<span class="day-sub">' + d.date.getDate() + '/' + (d.date.getMonth() + 1) + '</span>' +
            '</a>'
          ).join('') +
        '</div>' +
        '<div id="schedBody"><div class="sk line sm" style="width:140px;margin-bottom:18px"></div>' +
          Array.from({ length: 5 }).map(() => '<div class="sk" style="height:74px;border-radius:12px;margin-bottom:8px"></div>').join('') +
        '</div>' +
      '</div>';

    const body = XG.$('#schedBody');
    const refresh = XG.$('#schedRefresh');
    if (refresh) refresh.addEventListener('click', () => XG.route());

    let data;
    try {
      data = await XG.api('/schedule', { params: { day: offset }, ttl: 0 });
    } catch (err) {
      if (seq !== XG.navSeq) return;
      body.innerHTML = XG.errorView(err.message);
      return;
    }
    if (seq !== XG.navSeq) return;

    const items = (data.schedule || []).slice().sort((a, b) => a.airingAt - b.airingAt);
    const selected = days[offset];

    if (!items.length) {
      body.innerHTML = XG.emptyState('calendar', 'Nothing airing', 'No episodes are scheduled for ' + selected.name + '. Pick another day.', '');
      return;
    }

    const groups = new Map();
    for (const it of items) {
      const d = new Date(it.airingAt * 1000);
      const key = String(d.getHours()).padStart(2, '0') + ':00';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(it);
    }

    body.innerHTML =
      '<div class="sched-date">' + selected.name + ', ' + selected.date.toLocaleDateString(undefined, { month: 'long', day: 'numeric' }) +
        ' <span>· ' + items.length + ' episode' + (items.length === 1 ? '' : 's') + '</span></div>' +
      Array.from(groups.entries()).map(([hour, list]) =>
        '<div class="sched-group">' +
          '<div class="sched-hour">' + XG.icon('clock') + hour + '</div>' +
          '<div class="schedule-list">' +
            list.map((it) => {
              const a = it.anime || {};
              const title = XG.titleOf(a.title);
              const time = new Date(it.airingAt * 1000).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
              const aired = it.airingAt * 1000 < Date.now();
              return (
                '<a class="schedule-row" href="#/anime/' + encodeURIComponent(a.id) + '">' +
                  '<div class="schedule-time">' + XG.esc(time) + '<small>' + (aired ? 'Aired' : 'Airing') + '</small></div>' +
                  '<div class="schedule-anime">' +
                    '<img src="' + XG.esc(XG.img(a.coverImage)) + '" alt="" loading="lazy" onerror="this.style.opacity=0">' +
                    '<div class="t"><b>' + XG.esc(title) + '</b><span>Episode ' + XG.esc(it.episode) + '</span></div>' +
                  '</div>' +
                  '<span class="badge' + (aired ? '' : ' green') + '">' + (aired ? XG.icon('check') + 'Aired' : XG.icon('clock') + 'Upcoming') + '</span>' +
                '</a>'
              );
            }).join('') +
          '</div>' +
        '</div>'
      ).join('');
  };
})();
