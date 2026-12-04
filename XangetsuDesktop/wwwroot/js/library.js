/* ============================================================
   Library, history and settings
   ============================================================ */
(function () {
  'use strict';
  const XG = window.XG;

  /* ============================ Library ============================ */

  XG.renderLibrary = async function (params, seq) {
    const view = XG.$('#view');
    params = params || {};
    const tab = ['anime', 'manga', 'history'].includes(params.tab) ? params.tab : 'anime';
    const status = params.status || 'all';

    const tabLink = (key, label) =>
      '<a class="' + (tab === key ? 'active' : '') + '" href="#/library?tab=' + key + '">' + label + '</a>';

    let body = '';

    if (tab === 'history') {
      const entries = []
        .concat(XG.historyEntries('anime').map((h) => ({ kind: 'anime', h })))
        .concat(XG.historyEntries('manga').map((h) => ({ kind: 'manga', h })))
        .sort((a, b) => (b.h.updatedAt || 0) - (a.h.updatedAt || 0));

      body = entries.length
        ? '<div class="hist-list">' + entries.map(({ kind, h }) =>
            '<div class="hist-item">' +
              XG.continueCard(kind, h) +
              '<button class="lib-remove" data-remove-history="' + kind + ':' + XG.esc(h.id) + '" title="Remove from history">' + XG.icon('x') + '</button>' +
            '</div>'
          ).join('') + '</div>'
        : XG.emptyState('clock', 'No history yet', 'Anime you watch and manga you read will show up here.', '<a class="btn btn-ghost btn-sm" href="#/home">Start watching</a>');
    } else {
      const entries = Object.values(XG.library[tab] || {})
        .filter((x) => status === 'all' || x.status === status)
        .sort((a, b) => (b.updatedAt || b.addedAt || 0) - (a.updatedAt || a.addedAt || 0));

      const statuses = XG.statusOptions(tab);
      const chips =
        '<button class="status-tab' + (status === 'all' ? ' active' : '') + '" data-status="all">All</button>' +
        statuses.map(([v, label]) => '<button class="status-tab' + (status === v ? ' active' : '') + '" data-status="' + v + '">' + XG.esc(label) + '</button>').join('');

      body =
        '<div class="status-tabs" style="margin-left:0;margin-bottom:18px">' + chips + '</div>' +
        (entries.length
          ? '<div class="results-grid">' + entries.map((x) => {
              const label = (XG.statusOptions(tab).find(([v]) => v === x.status) || [])[1] || x.status;
              return '<div class="lib-card">' +
                XG.posterCard(x, tab, { badge: label }) +
                '<button class="lib-remove" data-remove-lib="' + tab + ':' + XG.esc(x.id) + '" title="Remove from library">' + XG.icon('x') + '</button>' +
              '</div>';
            }).join('') + '</div>'
          : XG.emptyState(tab === 'anime' ? 'tv' : 'book', 'Your library is empty',
              'Add ' + (tab === 'anime' ? 'anime' : 'manga') + ' to keep track of what you are ' + (tab === 'anime' ? 'watching' : 'reading') + '.',
              '<a class="btn btn-ghost btn-sm" href="' + (tab === 'anime' ? '#/anime' : '#/manga') + '">Browse ' + tab + '</a>'));
    }

    view.innerHTML =
      '<div class="library-page">' +
        '<div class="library-head">' +
          '<div><h1>Library</h1><p>' + (tab === 'history' ? 'Everything you have started' : 'Your saved anime and manga') + '</p></div>' +
          '<div class="library-controls" style="margin:0">' +
            (tab === 'history' ? '<button class="btn btn-ghost btn-sm" id="clearHistory">' + XG.icon('trash') + 'Clear history</button>' : '') +
          '</div>' +
        '</div>' +
        '<div class="lib-tabs" style="margin-bottom:20px">' +
          tabLink('anime', 'Anime') + tabLink('manga', 'Manga') + tabLink('history', 'History') +
        '</div>' +
        body +
      '</div>';

    /* status filter */
    XG.$$('.status-tab', view).forEach((b) => {
      b.addEventListener('click', () => {
        XG.go('#/library?tab=' + tab + (b.dataset.status === 'all' ? '' : '&status=' + b.dataset.status));
      });
    });

    /* remove entries */
    XG.$$('[data-remove-lib]', view).forEach((b) => {
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const [kind, id] = b.dataset.removeLib.split(':');
        if (XG.library[kind]) delete XG.library[kind][id];
        XG.saveLibrary();
        XG.toast('Removed from library');
        XG.route();
      });
    });

    XG.$$('[data-remove-history]', view).forEach((b) => {
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const [kind, id] = b.dataset.removeHistory.split(':');
        if (XG.history[kind]) delete XG.history[kind][id];
        XG.saveHistory();
        XG.route();
      });
    });

    const clear = XG.$('#clearHistory');
    if (clear) clear.addEventListener('click', () => {
      const back = XG.modal(
        '<h3>Clear history?</h3><p>This removes all watch and reading progress. Your library is not affected.</p>' +
        '<div class="modal-actions"><button class="btn btn-danger btn-sm" id="confirmClear">' + XG.icon('trash') + 'Clear history</button>' +
        '<button class="btn btn-ghost btn-sm" data-modal-close>Cancel</button></div>'
      );
      if (!back) return;
      back.querySelector('#confirmClear').addEventListener('click', () => {
        XG.clearHistory();
        XG.closeModal();
        XG.toast('History cleared');
        XG.route();
      });
    });
  };

  /* ============================ Settings ============================ */

  function settingRow(label, help, control) {
    return '<div class="setting-row"><div><div class="setting-label">' + XG.esc(label) + '</div>' +
      (help ? '<div class="setting-help">' + XG.esc(help) + '</div>' : '') + '</div>' +
      '<div class="setting-control">' + control + '</div></div>';
  }

  function selectSetting(key, value, options) {
    return '<select class="select" data-setting="' + key + '">' + options.map(([v, l]) =>
      '<option value="' + XG.esc(v) + '"' + (String(value) === String(v) ? ' selected' : '') + '>' + XG.esc(l) + '</option>'
    ).join('') + '</select>';
  }

  function toggleSetting(key, on) {
    return '<button class="switch' + (on ? ' on' : '') + '" data-toggle-setting="' + key + '" role="switch" aria-checked="' + (on ? 'true' : 'false') + '"></button>';
  }

  XG.renderSettings = async function (params, seq) {
    const view = XG.$('#view');
    const s = XG.settings;

    view.innerHTML =
      '<div class="settings-page">' +
        '<div class="settings-head"><h1>Settings</h1><p>Make JustX feel like yours.</p></div>' +

        '<div class="about-card">' +
          '<img src="/assets/images/xangetsu-mark.svg" alt="">' +
          '<div><h3>JustX <span class="badge" data-app-version="badge">' + (XG.appVersion ? 'PC ' + XG.esc(XG.appVersion) : 'PC') + '</span></h3>' +
          '<p>A forked PC adaptation of Xangetsu, rebuilt with a native Windows shell and custom JustX branding.</p></div>' +
        '</div>' +

        '<div class="settings-group">' +
          '<h2>Appearance</h2>' +
          settingRow('Title language', 'Preferred language for anime and manga titles.', selectSetting('language', s.language, [['english', 'English'], ['romaji', 'Romaji'], ['native', 'Native']])) +
          settingRow('Subtitle size', 'Text size for captions in the player.', selectSetting('subSize', s.subSize, [['small', 'Small'], ['normal', 'Normal'], ['large', 'Large'], ['xl', 'Extra large']])) +
        '</div>' +

        '<div class="settings-group">' +
          '<h2>Playback</h2>' +
          settingRow('Preferred audio', 'Sub, dub or Hindi when available.', selectSetting('audio', s.audio, [['sub', 'Sub'], ['dub', 'Dub'], ['hindi', 'Hindi']])) +
          settingRow('Preferred server', 'Auto tries the fastest available server first.', selectSetting('server', s.server, [['auto', 'Auto'], ['momo', 'Momo'], ['onyx', 'Onyx'], ['calm', 'Calm'], ['gigi', 'Gigi'], ['nami', 'Nami'], ['revo', 'Revo'], ['tara', 'Tara'], ['veda', 'Veda']])) +
          settingRow('Autoplay next episode', 'Start the next episode automatically when one finishes.', toggleSetting('autoplay', !!s.autoplay)) +
          settingRow('Skip intros automatically', 'Jump over opening credits when the stream reports an intro.', toggleSetting('skipIntro', !!s.skipIntro)) +
        '</div>' +

        '<div class="settings-group">' +
          '<h2>Reader defaults</h2>' +
          settingRow('Page width', 'How much of the window a manga page fills.', '<div class="range-control"><input type="range" data-range-setting="readerWidth" min="30" max="100" step="1" value="' + s.readerWidth + '"><span id="setWidthVal">' + s.readerWidth + '%</span></div>') +
          settingRow('Page gap', 'Space between pages in long-strip mode.', '<div class="range-control"><input type="range" data-range-setting="readerGap" min="0" max="40" step="1" value="' + s.readerGap + '"><span id="setGapVal">' + s.readerGap + 'px</span></div>') +
          settingRow('Background', 'Colour behind and between pages.', selectSetting('readerBg', s.readerBg, [['#000000', 'Black'], ['#141416', 'Slate'], ['#f4f4f4', 'White']])) +
        '</div>' +

        '<div class="settings-group">' +
          '<h2>Data</h2>' +
          settingRow('Watch and reading history', 'Clear every saved position and continue entry.', '<button class="btn btn-ghost btn-sm" data-danger="history">' + XG.icon('trash') + 'Clear</button>') +
          settingRow('Library', 'Remove every saved anime and manga entry.', '<button class="btn btn-ghost btn-sm" data-danger="library">' + XG.icon('trash') + 'Clear</button>') +
          settingRow('Reset JustX', 'Clear settings, library and history, then restart the UI.', '<button class="btn btn-danger btn-sm" data-danger="all">' + XG.icon('refresh') + 'Reset</button>') +
        '</div>' +

        '<div class="settings-group">' +
          '<h2>About</h2>' +
          settingRow('Original app', 'Forked from Xangetsu by ProjectJust.', '<a class="btn btn-ghost btn-sm" href="https://projectjust.xyz" target="_blank" rel="noreferrer">' + XG.icon('external') + 'Xangetsu</a>') +
          settingRow('Built with', 'WPF · WebView2 · hls.js — native Windows, no browser needed.', '<span class="badge">.NET 8</span>') +
          settingRow('Catalogue', 'Data and streams are provided by JustAnime / ProjectJust.', '<a class="btn btn-ghost btn-sm" href="https://justanime.to" target="_blank" rel="noreferrer">' + XG.icon('external') + 'justanime.to</a>') +
          settingRow('Project', 'Follow ProjectJust for updates and the original app.', '<a class="btn btn-ghost btn-sm" href="https://projectjust.xyz" target="_blank" rel="noreferrer">' + XG.icon('external') + 'projectjust.xyz</a>') +
          '<div class="settings-legal">JustX is an unofficial client. All content belongs to its respective owners. This app does not host any media.</div>' +
        '</div>' +
      '</div>';

    /* selects */
    XG.$$('[data-setting]', view).forEach((sel) => {
      sel.addEventListener('change', () => {
        const key = sel.dataset.setting;
        XG.settings[key] = sel.value;
        XG.saveSettings();
        if (key === 'language') {
          XG.toast('Language preference saved');
          XG.route();
        } else {
          XG.toast('Setting saved');
        }
      });
    });

    /* toggles */
    XG.$$('[data-toggle-setting]', view).forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.toggleSetting;
        XG.settings[key] = !XG.settings[key];
        XG.saveSettings();
        btn.classList.toggle('on', !!XG.settings[key]);
        btn.setAttribute('aria-checked', XG.settings[key] ? 'true' : 'false');
      });
    });

    /* ranges */
    XG.$$('[data-range-setting]', view).forEach((inp) => {
      inp.addEventListener('input', () => {
        const key = inp.dataset.rangeSetting;
        XG.settings[key] = Number(inp.value);
        XG.saveSettings();
        const label = key === 'readerWidth' ? XG.$('#setWidthVal') : XG.$('#setGapVal');
        if (label) label.textContent = key === 'readerWidth' ? XG.settings[key] + '%' : XG.settings[key] + 'px';
      });
    });

    /* danger zone */
    XG.$$('[data-danger]', view).forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.danger;
        const copy = kind === 'history' ? 'Clear all watch and reading progress?' :
          kind === 'library' ? 'Remove every title from your library?' :
          'Reset settings, library and history?';
        const back = XG.modal(
          '<h3>' + XG.esc(copy) + '</h3><p>This cannot be undone.</p>' +
          '<div class="modal-actions"><button class="btn btn-danger btn-sm" id="confirmDanger">' + XG.icon('trash') + 'Confirm</button>' +
          '<button class="btn btn-ghost btn-sm" data-modal-close>Cancel</button></div>'
        );
        if (!back) return;
        back.querySelector('#confirmDanger').addEventListener('click', () => {
          if (kind === 'history') {
            XG.clearHistory();
            XG.toast('History cleared');
          } else if (kind === 'library') {
            XG.library = { anime: {}, manga: {} };
            XG.saveLibrary();
            XG.toast('Library cleared');
          } else {
            try {
              localStorage.removeItem('xg.settings.v1');
              localStorage.removeItem('xg.library.v1');
              localStorage.removeItem('xg.history.v1');
              localStorage.removeItem('xg.searchKind.v1');
            } catch {}
            location.reload();
            return;
          }
          XG.closeModal();
          XG.route();
        });
      });
    });
  };
})();
