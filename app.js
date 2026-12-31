/* Pickdi Talent Pool - renders into <div id="pt-root">. Config comes from window.PICKDI_TALENT. */
(function () {
  var CFG = window.PICKDI_TALENT || {};
  var API_URL = CFG.apiUrl || '';
  var FORM_URL = CFG.formUrl || 'https://docs.google.com/forms/d/1aotWFrVq6xxBkds3F635iThq-APoGi8uvk5B9d1tvZk/viewform?usp=pp_url&entry.2100853585=';
  var root = document.getElementById('pt-root');
  if (!root) return;

  var state = { all: [], q: '', group: new Set(), field: new Set(), tier: new Set(), now: false, channel: new Set(), lang: new Set(),
                industry: new Set(), market: new Set(), tool: new Set(), toolsMore: false, sort: 'score', open: null,
                ids: null, pick: false, picked: new Set(), isNew: false, keep: [] };   // isNew: cold-mail visitor (?from=new), keep: from/utm params kept in the URL
  var CONSULT_URL = 'https://www.pickdi.co.kr/consult';
  function consultUrl(place, id) {
    var q = ['utm_source=talentpool', 'utm_medium=' + place];
    var camp = state.keep.filter(function (kv) { return /^utm_campaign=/.test(kv); })[0];
    if (camp) q.push(camp);
    if (id) q.push('talent=' + encodeURIComponent(id));
    return CONSULT_URL + '?' + q.join('&');
  }   // ids: shortlist from ?ids=, pick: staff selection mode (?pick=1)
  var TIER_ORDER = { '신입': 1, '스탠다드': 2, '프로': 3 };
  // 직군 → 세부 직무 (Settings J:L 과 같은 목록, 순서대로 표시)
  var TAXONOMY = [
    ['마케팅', ['인플루언서 시딩·섭외', '어필리에이트', '퍼포먼스 광고', 'SNS 콘텐츠·운영', '카피라이팅', '해외 영업·B2B']],
    ['이커머스·운영', ['마켓플레이스 운영', 'CS', '데이터·리포팅']],
    ['디자인', ['이커머스 그래픽 디자인', '브랜딩', 'UX/UI', '일러스트', '3D']],
    ['영상', ['숏폼 편집', '광고 영상', '모션 그래픽', 'AI 영상']]
  ];
  var GROUP_OF = {};
  TAXONOMY.forEach(function (g) { g[1].forEach(function (s) { GROUP_OF[s] = g[0]; }); });
  function groupsOf(p) {
    var g = list(p.field_tags).map(function (t) { return GROUP_OF[t]; }).filter(Boolean).concat(list(p.field_groups));
    return g.filter(function (x, i) { return g.indexOf(x) === i; });
  }
  // 선택한 직군·세부 직무 → 실제로 찾을 세부 직무 목록 (직군만 고르면 그 직군 전체)
  function fieldTargets() {
    var t = new Set();
    state.group.forEach(function (g) {
      var subs = (TAXONOMY.filter(function (x) { return x[0] === g; })[0] || [g, []])[1];
      var picked = subs.filter(function (s) { return state.field.has(s); });
      (picked.length ? picked : subs).forEach(function (s) { t.add(s); });
    });
    state.field.forEach(function (s) { if (!state.group.has(GROUP_OF[s])) t.add(s); });
    return t;
  }
  // 티어별 월 서비스 이용료 (부가세 별도, 월 21일·168시간 기준)
  var TIER_PRICE = [['신입', '99만원'], ['스탠다드', '139만원'], ['프로', '189만원']];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function list(s) { return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
  // 툴 필터: 같은 회사의 변형·비슷한 툴은 하나의 칩으로 합침 (상세 화면에는 원래 툴 이름을 그대로 표시)
  var TOOL_GROUPS = [
    ['Meta 애드', ['Meta Ads', 'Meta Ads Manager', 'Meta Business Suite', 'Facebook Ads', 'Facebook Ads Manager']],
    ['Google 애드', ['Google Ads', 'DV360', 'Display & Video 360']],
    ['TikTok 애드', ['TikTok Ads', 'TikTok Ads Manager']],
    ['TikTok Shop', ['TikTok Shop', 'TikTok Shop Seller Center', 'TikTok Seller Center', 'TikTok Shop Affiliate Center', 'TikTok Affiliate Center', 'TikTok Creator Marketplace']],
    ['틱톡샵 분석·아웃리치', ['FastMoss', 'Kalodata', 'Euka', 'Cruva']],
    ['인플루언서 발굴', ['Upfluence', 'Exolyt', 'SeekSocial', 'Nox Influencer', 'Modash', 'HypeAuditor']],
    ['Shopee', ['Shopee', 'Shopee Seller Center', 'Shopee Seller Centre', 'Shopee Ads']],
    ['Amazon', ['Amazon', 'Amazon Seller Central', 'Amazon Attribution', 'Amazon Ads']],
    ['Shopify', ['Shopify', 'Shopify Analytics']],
    ['멀티채널 커머스 운영', ['Haravan', 'Omisell', 'Powersell', 'SOTA', 'Sapo']],
    ['Google Analytics', ['Google Analytics', 'GA4', 'Google Tag Manager', 'Histats']],
    ['BI·대시보드', ['Power BI', 'Looker Studio', 'Google Data Studio', 'Metabase', 'Tableau']],
    ['Excel·Google Sheets', ['Excel', 'Microsoft Excel', 'Google Sheets']],
    ['MS Office', ['MS Office', 'Microsoft Office', 'Microsoft 365', 'Word', 'Microsoft Word', 'PowerPoint', 'Microsoft PowerPoint']],
    ['Google Workspace', ['Google Workspace', 'Google Drive', 'Gmail', 'Google Docs', 'Google Slides']],
    ['ChatGPT·Claude·Gemini', ['ChatGPT', 'Claude', 'Gemini', 'Google Gemini', 'Grok', 'Perplexity', 'Copilot']],
    ['AI 영상·이미지 생성', ['Kling', 'Dreamina', 'Google Flow', 'Google Veo', 'Veo', 'Seedance', 'Wan', 'Higgsfield', 'Flux', 'Nano Banana', 'ComfyUI', 'Qwen', 'Midjourney', 'Runway', 'Hailuo', 'Sora', 'Leonardo']],
    ['보이스·음악', ['ElevenLabs', 'Supertone', 'Typecast', 'Speechify', 'Suno', 'Epidemic Sound', 'Artlist']],
    ['Premiere Pro·Final Cut', ['Premiere Pro', 'Adobe Premiere Pro', 'Final Cut Pro', 'DaVinci Resolve', 'Camtasia']],
    ['Photoshop·Lightroom', ['Photoshop', 'Adobe Photoshop', 'Lightroom', 'Adobe Lightroom']],
    ['After Effects', ['After Effects', 'Adobe After Effects']],
    ['Illustrator·InDesign', ['Illustrator', 'Adobe Illustrator', 'InDesign', 'Adobe InDesign']],
    ['CapCut', ['CapCut', 'VITA']],
    ['3D (Blender·C4D)', ['Blender', 'Cinema 4D', 'C4D', 'SketchUp', '3ds Max', 'Maya']],
    ['이메일 마케팅', ['Klaviyo', 'MailerLite', 'Mailchimp']],
    ['SEO', ['Ahrefs', 'SEMrush']],
    ['협업·업무 툴', ['Notion', 'Slack', 'Asana', 'Jira', 'Airtable', 'Trello', 'ClickUp', 'Pipedrive', 'Tally Form', 'Zalo']],
    ['자동화 (n8n 등)', ['n8n', 'Zapier', 'Make', 'PhantomBuster', 'OpenClaw']]
  ];
  var TOOL_KEY = {}, TOOL_MEMBERS = {};
  function toolNorm(s) { return String(s || '').toLowerCase().replace(/[\s._-]+/g, ''); }
  TOOL_GROUPS.forEach(function (g) {
    TOOL_KEY[toolNorm(g[0])] = g[0];
    g[1].forEach(function (t) { TOOL_KEY[toolNorm(t)] = g[0]; });
  });
  function toolCanon(t) { return TOOL_KEY[toolNorm(t)] || t; }
  // 사람 1명의 툴 → 합친 칩 이름 (중복 제거)
  function toolsOf(p) {
    var out = [];
    list(p.tools).forEach(function (t) { var c = toolCanon(t); if (out.indexOf(c) < 0) out.push(c); });
    return out;
  }
  function indexTools(all) {
    TOOL_MEMBERS = {};
    all.forEach(function (p) {
      p._tools = toolsOf(p);
      list(p.tools).forEach(function (t) { var c = toolCanon(t); (TOOL_MEMBERS[c] = TOOL_MEMBERS[c] || []); if (TOOL_MEMBERS[c].indexOf(t) < 0) TOOL_MEMBERS[c].push(t); });
    });
  }
  function lines(s) { return String(s || '').split('\n').map(function (x) { return x.replace(/^\s*[-•]\s*/, '').trim(); }).filter(Boolean); }
  function num(s) { var n = parseFloat(s); return isNaN(n) ? null : n; }
  function safeUrl(u) { u = String(u || '').trim(); return /^https?:\/\//i.test(u) ? u : ''; }
  function isNow(p) { return /즉시/.test(p.availability_label || ''); }
  // Google Analytics (GA4): events only carry Member ID and UI values, never names or contacts
  function track(name, params) { try { if (window.gtag) window.gtag('event', name, params || {}); } catch (err) {} }
  function profileParams(id) { var p = state.all.filter(function (x) { return x.member_id === id; })[0] || {}; return { member_id: id, tier: p.tier || '', job_title: p.job_title || '' }; }
  var searchTimer = null;
  function slug(id) { return String(id || '').toLowerCase().replace(/_/g, '-'); }
  function idFromSlug(s) { s = String(s || '').replace(/^#/, ''); return s.toUpperCase().replace(/^MEM-/, 'MEM_'); }

  function years(p) { var n = num(p.total_experience); return n ? '경력 ' + n + '년' : ''; }
  function months(p) {
    var n = num(p.months_at_pickdi); if (n == null) return '';
    if (n < 1) return '픽디 1개월 미만';
    if (n >= 12) { var y = Math.floor(n / 12), m = Math.round(n % 12); return '픽디 ' + y + '년' + (m ? ' ' + m + '개월' : ''); }
    return '픽디 ' + Math.round(n) + '개월';
  }

  /* ---------- load ---------- */
  // Data: 1) this browser's last copy (instant)  2) data.json snapshot on the same server (fast)
  //       3) live API in the background (always the latest; quietly refreshes the list when it differs)
  var CACHE_KEY = 'pt_data_v1';
  function valid(j) { return j && j.profiles && j.profiles.length ? j : null; }
  function readCache() { try { var c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); return c && Date.now() - c.t < 7 * 864e5 ? valid(c.d) : null; } catch (err) { return null; } }
  function writeCache(j) { try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), d: j })); } catch (err) {} }
  function getJson(url) { return fetch(url, { redirect: 'follow', cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(valid); }
  function loadLive() { return CFG.data ? Promise.resolve(CFG.data) : getJson(API_URL); }
  function loadSnapshot() { return CFG.data ? Promise.resolve(null) : getJson('data.json').catch(function () { return null; }); }

  function counts(key, splitter) {
    var m = {};
    state.all.forEach(function (p) { splitter(p[key]).forEach(function (v) { m[v] = (m[v] || 0) + 1; }); });
    return Object.keys(m).sort(function (a, b) { return m[b] - m[a] || a.localeCompare(b, 'ko'); }).map(function (k) { return [k, m[k]]; });
  }

  function filtered() {
    var q = state.q.trim().toLowerCase();
    var res = state.all.filter(function (p) {
      if (state.ids && state.ids.indexOf(p.member_id) < 0) return false;
      if (state.group.size || state.field.size) {
        var ft = fieldTargets();
        if (!list(p.field_tags).some(function (f) { return ft.has(f); }) && !(state.group.size && !state.field.size && groupsOf(p).some(function (g) { return state.group.has(g); }))) return false;
      }
      if (state.industry.size && !list(p.client_industries).some(function (c) { return state.industry.has(c); })) return false;
      if (state.market.size && !list(p.markets).some(function (c) { return state.market.has(c); })) return false;
      if (state.tool.size && !(p._tools || toolsOf(p)).some(function (c) { return state.tool.has(c); })) return false;
      if (state.tier.size && !state.tier.has(p.tier)) return false;
      if (state.channel.size && !list(p.channels).some(function (c) { return state.channel.has(c); })) return false;
      if (state.lang.size && !list(p.work_languages).some(function (c) { return state.lang.has(c); })) return false;
      if (state.now && !isNow(p)) return false;
      if (q) {
        var hay = [p.job_title, p.field_tags, p.field_groups, p.career_summary, p.client_history, p.self_intro, p.past_tasks, p.key_achievements, p.tools, (p._tools || []).join(' '), p.channels, p.client_industries, p.markets, p.name_en].join(' ').toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    var upd = function (p) { return String(p.availability_confirmed_on || p.last_updated || '').slice(0, 10); };
    var byRecent = function (a, b) { return upd(b).localeCompare(upd(a)); };
    // 업무 시작: 즉시 가능 먼저, 그다음 시작일 빠른 순, 날짜 없으면 맨 뒤
    var startKey = function (p) { return isNow(p) ? '0' : (/^\d{4}-\d{2}-\d{2}/.test(String(p.available_from || '')) ? '1' + p.available_from : '9'); };
    var byStart = function (a, b) { return startKey(a).localeCompare(startKey(b)); };
    var by = {
      score: function (a, b) { return (score(b) || 0) - (score(a) || 0) || byStart(a, b) || byRecent(a, b); },
      recent: function (a, b) { return byRecent(a, b) || (score(b) || 0) - (score(a) || 0); },
      avail: function (a, b) { return String(a.available_from).localeCompare(String(b.available_from)); },
      exp: function (a, b) { return (num(b.total_experience) || 0) - (num(a.total_experience) || 0); },
      pickdi: function (a, b) { return (num(b.months_at_pickdi) || 0) - (num(a.months_at_pickdi) || 0); },
      tier: function (a, b) { return (TIER_ORDER[b.tier] || 0) - (TIER_ORDER[a.tier] || 0); }
    }[state.sort];
    return res.sort(by);
  }

  /* ---------- render ---------- */
  function chips(key, entries, set) {
    return entries.map(function (e) {
      return '<button type="button" class="pt-chip" data-k="' + key + '" data-v="' + esc(e[0]) + '" aria-pressed="' + set.has(e[0]) + '"' + (e[2] ? ' title="' + esc(e[2]) + '"' : '') + '>' +
        esc(e[0]) + '<span class="pt-n">' + e[1] + '</span></button>';
    }).join('');
  }
  function chipGroup(title, key, entries, set, extra) {
    if (!entries.length) return '';
    return '<div class="pt-fgroup"><h3>' + esc(title) + '</h3><div class="pt-chips">' + chips(key, entries, set) + (extra || '') + '</div></div>';
  }
  // 분야: 직군을 고르면 그 아래에 세부 직무가 열림
  function fieldGroup() {
    var gm = {}, sm = {};
    state.all.forEach(function (p) {
      groupsOf(p).forEach(function (g) { gm[g] = (gm[g] || 0) + 1; });
      list(p.field_tags).forEach(function (t) { sm[t] = (sm[t] || 0) + 1; });
    });
    var groups = TAXONOMY.map(function (g) { return g[0]; }).filter(function (g) { return gm[g]; });
    Object.keys(gm).forEach(function (g) { if (groups.indexOf(g) < 0) groups.push(g); });
    if (!groups.length) return chipGroup('분야', 'field', counts('field_tags', list), state.field);
    var html = '<div class="pt-fgroup"><h3>분야</h3><div class="pt-chips">' + chips('group', groups.map(function (g) { return [g, gm[g]]; }), state.group) + '</div>';
    groups.forEach(function (g) {
      if (!state.group.has(g)) return;
      var subs = ((TAXONOMY.filter(function (x) { return x[0] === g; })[0] || [g, []])[1]).filter(function (s) { return sm[s]; });
      if (subs.length) html += '<div class="pt-subchips" aria-label="' + esc(g) + ' 세부 직무"><span class="pt-sub-l">' + esc(g) + '</span><div class="pt-chips">' + chips('field', subs.map(function (s) { return [s, sm[s]]; }), state.field) + '</div></div>';
    });
    return html + '</div>';
  }
  var TOOL_TOP = 10;
  function toolGroup() {
    var m = {};
    state.all.forEach(function (p) { (p._tools || toolsOf(p)).forEach(function (t) { m[t] = (m[t] || 0) + 1; }); });
    var all = Object.keys(m).sort(function (a, b) { return m[b] - m[a] || a.localeCompare(b, 'ko'); }).map(function (k) {
      var mem = TOOL_MEMBERS[k] || [];
      return [k, m[k], mem.length > 1 || (mem.length === 1 && mem[0] !== k) ? mem.join(', ') : ''];
    });
    if (!all.length) return '';
    var shown = state.toolsMore ? all : all.slice(0, TOOL_TOP);
    all.forEach(function (e) { if (state.tool.has(e[0]) && shown.indexOf(e) < 0) shown.push(e); });   // 고른 툴은 접혀 있어도 보이게
    var more = all.length > TOOL_TOP ? '<button type="button" class="pt-chip pt-chip-more" data-k="toolsmore" aria-expanded="' + state.toolsMore + '">' + (state.toolsMore ? '접기' : '더보기 +' + (all.length - shown.length)) + '</button>' : '';
    return chipGroup('툴', 'tool', shown, state.tool, more);
  }

  function render() {
    var res = filtered();
    var nowCount = state.all.filter(isNow).length;
    var anyFilter = state.q || activeCount();
    var filtersHtml =
      '<input class="pt-search" id="pt-q" type="search" placeholder="직무, 툴, 업종 등으로 검색" value="' + esc(state.q) + '" aria-label="검색">' +
      '<div class="pt-fgroup"><h3>업무 시작</h3><div class="pt-chips"><button type="button" class="pt-chip" data-k="now" aria-pressed="' + state.now + '">즉시 가능<span class="pt-n">' + nowCount + '</span></button></div></div>' +
      chipGroup('등급', 'tier', counts('tier', function (v) { return v ? [v] : []; }).sort(function (a, b) { return (TIER_ORDER[a[0]] || 9) - (TIER_ORDER[b[0]] || 9); }), state.tier) +
      chipGroup('업무 가능 언어', 'lang', counts('work_languages', list).filter(function (x) { return x[0] !== '베트남어'; }), state.lang) +
      fieldGroup() +
      chipGroup('산업 경험', 'industry', counts('client_industries', list), state.industry) +
      chipGroup('시장 경험', 'market', counts('markets', list), state.market) +
      chipGroup('채널 경험', 'channel', counts('channels', list), state.channel) +
      toolGroup() +
      (anyFilter ? '<button type="button" class="pt-reset" data-k="reset">필터 초기화</button>' : '');

    var rows = res.length ? res.map(function (p) { return state.pick ? pickWrap(p) : rowHtml(p); }).join('') :
      (state.all.length ? '<div class="pt-empty">조건에 맞는 인재가 없습니다. 필터를 줄여 보세요.</div>' : '<div class="pt-empty">현재 소개 가능한 인재를 준비하고 있습니다. 곧 업데이트됩니다.</div>');

    var lastUpdate = state.updated || state.all.map(function (x) { return String(x.last_updated || ''); }).sort().pop() || '';
    root.innerHTML =
      '<div class="pt-wrap">' +
        (state.isNew && !state.newbarClosed ? '' : '<div class="pt-topbar"><a class="pt-consult" data-consult="top" href="' + esc(consultUrl('top')) + '" target="_blank" rel="noopener">픽디가 처음이신가요? <b>도입 상담</b> →</a></div>') +
        (state.isNew && !state.newbarClosed ? '<div class="pt-shortlist pt-newbar"><div><b>픽디가 처음이신가요?</b>' +
          '<span>마음에 드는 인재를 둘러보신 뒤, 도입 상담에서 필요한 인재와 이용 방법을 안내받으세요.</span></div>' +
          '<span class="pt-newbar-actions"><a class="pt-btn pt-btn-primary" data-consult="banner" href="' + esc(consultUrl('banner')) + '" target="_blank" rel="noopener">픽디 도입 상담 신청</a>' +
          '<button type="button" class="pt-newbar-x" data-newbar-close="1" aria-label="배너 닫기">×</button></span></div>' : '') +
        (state.ids ? '<div class="pt-shortlist"><div><b>픽디가 추천드리는 인재 ' + res.length + '명</b>' +
          '<span>요청하신 조건에 맞춰 골랐습니다. 마음에 드는 인재의 상세 화면에서 ' + (state.isNew ? '상담을' : '매칭을') + ' 신청해 주세요.</span></div>' +
          '<a href="' + esc(location.pathname) + '" data-all="1">전체 인재 보기</a></div>' : '') +
        '<header class="pt-head"><div><p class="pt-eyebrow">PICKDI TALENT POOL</p>' +
          '<h1 class="pt-title">픽디 탤런트 풀</h1>' +
          '<p class="pt-lead">매칭 가능한 픽디 인력 풀을 소개합니다. 모두 픽디를 통해 한국 고객사와 실제로 업무한 경험이 있습니다. 고객사에 적합한 인재를 찾고, ' + (state.isNew ? '도입 상담을' : '매칭을') + ' 신청해 보세요.</p>' +
          '<p class="pt-disclaimer">' + (lastUpdate ? '최종 업데이트 ' + esc(lastUpdate.replace(/-/g, '.')) + ' · ' : '') + '최종 가능 여부와 일정은 ' + (state.isNew ? '상담' : '매칭 신청') + ' 후 다시 확인해드립니다.</p></div>' +
          '<div class="pt-facts"><div class="pt-fact"><b>' + state.all.length + '</b><span>등록 인재</span></div>' +
          '<div class="pt-fact"><b>' + nowCount + '</b><span>즉시 가능</span></div></div></header>' +
        '<div class="pt-grid">' +
          '<aside class="pt-filters" aria-label="필터">' + mobileWrap(filtersHtml) + '</aside>' +
          '<section aria-label="인재 목록"><div class="pt-bar"><span><b>' + res.length + '</b>명</span>' +
            '<label>정렬 <select id="pt-sort">' +
              opt('score', '별점 높은 순') + opt('recent', '최신 업데이트 순') + opt('avail', '업무 가능일 빠른 순') + opt('exp', '경력 많은 순') + opt('pickdi', '픽디 경력 많은 순') + opt('tier', '등급 높은 순') +
            '</select></label></div><div class="pt-list">' + rows + '</div></section>' +
        '</div>' +
      '</div>' + (state.pick ? pickBar() : '') + (state.open ? detailHtml(state.open) : '') +
      '<div class="pt-toast" role="status" aria-live="polite"></div>';
    syncUrl();
  }

  /* ---------- URL: filters, shortlist, pick mode (no buttons; the address bar is the share link) ---------- */
  var SEP = '~';
  function syncUrl() {
    var q = [];
    if (state.ids) q.push('ids=' + state.ids.join(','));
    if (state.pick) q.push('pick=1');
    [['group', state.group], ['field', state.field], ['industry', state.industry], ['market', state.market], ['tool', state.tool], ['tier', state.tier], ['lang', state.lang], ['channel', state.channel]].forEach(function (x) {
      if (x[1].size) q.push(x[0] + '=' + encodeURIComponent(Array.from(x[1]).join(SEP)));
    });
    if (state.now) q.push('now=1');
    if (state.q.trim()) q.push('q=' + encodeURIComponent(state.q.trim()));
    if (state.sort !== 'score') q.push('sort=' + state.sort);
    q = q.concat(state.keep);
    var url = location.pathname + (q.length ? '?' + q.join('&') : '') + (state.open ? '#' + slug(state.open) : '');
    if (url !== location.pathname + location.search + location.hash) { try { history.replaceState(null, '', url); } catch (err) {} }
  }
  function readUrl() {
    var p = {};
    location.search.replace(/^\?/, '').split('&').forEach(function (kv) { if (!kv) return; var i = kv.indexOf('='); p[kv.slice(0, i < 0 ? kv.length : i)] = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); });
    if (p.ids) state.ids = p.ids.toUpperCase().split(/[,\s]+/).filter(function (x) { return /^MEM_/.test(x); });
    if (state.ids && !state.ids.length) state.ids = null;
    state.pick = p.pick === '1';
    ['group', 'field', 'industry', 'market', 'tool', 'tier', 'lang', 'channel'].forEach(function (k) { if (p[k]) p[k].split(SEP).forEach(function (v) { if (v) state[k].add(k === 'tool' ? toolCanon(v) : v); }); });
    state.now = p.now === '1';
    if (p.q) state.q = p.q;
    if (/^(score|recent|avail|exp|pickdi|tier)$/.test(p.sort || '')) state.sort = p.sort;
    // cold-mail visitors: ?from=new (remembered in this browser); keep from/utm_* in the address for analytics
    state.keep = location.search.replace(/^\?/, '').split('&').filter(function (kv) { return /^(from|utm_[a-z]+)=/.test(kv); });
    try { if (p.from === 'new') localStorage.setItem('pt_new_visitor', '1'); state.isNew = p.from === 'new' || localStorage.getItem('pt_new_visitor') === '1'; }
    catch (err) { state.isNew = p.from === 'new'; }
    try { state.newbarClosed = localStorage.getItem('pt_newbar_closed') === '1'; } catch (err) {}
    if (p.from === 'existing') { state.isNew = false; try { localStorage.removeItem('pt_new_visitor'); } catch (err) {} }
    return p;
  }

  /* ---------- staff pick mode (?pick=1): choose people, copy a shortlist link ---------- */
  function pickWrap(p) {
    var on = state.picked.has(p.member_id);
    return '<div class="pt-pickwrap' + (on ? ' pt-picked' : '') + '"><button type="button" class="pt-pick" data-pick="' + esc(p.member_id) + '" aria-pressed="' + on + '" aria-label="' + esc(p.name_en) + ' 선택">' + (on ? '✓' : '') + '</button>' + rowHtml(p) + '</div>';
  }
  function pickBar() {
    var n = state.picked.size;
    return '<div class="pt-pickbar"><span><b>' + n + '명</b> 선택 · 추천 링크 만들기</span>' +
      '<span><button type="button" class="pt-x" data-pickclear="1"' + (n ? '' : ' disabled') + '>선택 해제</button>' +
      '<button type="button" class="pt-btn pt-btn-primary" data-pickcopy="1"' + (n ? '' : ' disabled') + '>링크 복사</button></span></div>';
  }
  function shortlistUrl() { return location.origin + location.pathname + '?ids=' + Array.from(state.picked).join(','); }
  function copyText(text, msg) {
    var done = function () { toast(msg); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    else fallback();
    function fallback() { var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (err) { window.prompt('링크를 복사하세요', text); } document.body.removeChild(ta); }
  }
  var toastTimer = null;
  function toast(msg) {
    var el = root.querySelector('.pt-toast'); if (!el) return;
    el.textContent = msg; el.classList.add('pt-toast-on');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.classList.remove('pt-toast-on'); }, 2200);
  }
  function shareProfile(id) {
    var p = state.all.filter(function (x) { return x.member_id === id; })[0] || {};
    var url = location.origin + location.pathname + '#' + slug(id);
    track('share_profile', profileParams(id));
    var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (touch && navigator.share) {
      navigator.share({ title: (p.job_title || '픽디 인재') + ' · 픽디 탤런트 풀', url: url }).catch(function () {});
    } else {
      copyText(url, '링크가 복사되었습니다');
    }
  }
  function opt(v, label) { return '<option value="' + v + '"' + (state.sort === v ? ' selected' : '') + '>' + label + '</option>'; }
  function activeCount() { return state.group.size + state.field.size + state.industry.size + state.market.size + state.tool.size + state.tier.size + state.channel.size + state.lang.size + (state.now ? 1 : 0); }
  function mobileWrap(html) {
    return window.matchMedia('(max-width: 860px)').matches
      ? '<details' + (state.mobileOpen ? ' open' : '') + ' id="pt-fdetails"><summary><span class="pt-sum-l"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>필터' + (activeCount() ? ' <b class="pt-sum-n">' + activeCount() + '</b>' : '') + '</span><span class="pt-sum-r"><span class="pt-sum-closed">분야·산업·툴 선택</span><span class="pt-sum-open">접기</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></span></summary><div style="display:flex;flex-direction:column;gap:18px;margin-top:14px">' + html + '</div></details>'
      : html;
  }

  function langText(p) {
    var w = list(p.work_languages), s = list(p.speaking_languages);
    var parts = [];
    if (w.length) parts.push('업무 ' + w.join(', '));
    if (s.length) parts.push('회의 ' + s.join(', '));
    if (parts.length) return parts.join(' · ');
    return String(p.language_notes || '').split(/[.。]/)[0];
  }
  function careerLines(p) {
    var pickdi = String(p.client_history || '').split('|').map(function (s) { return s.trim(); }).filter(Boolean)
      .map(function (h) { return '픽디 고객사 ' + h.replace(/\s+(\d{4}\.\d{2})\s*–\s*(\d{4}\.\d{2})$/, ' ($1~$2)'); });
    return pickdi.concat(lines(p.career_summary).map(function (s) { return String(s).replace(/^[\s·•\-–]+/, ''); }).filter(Boolean));
  }
  function langs(v) { return list(v).join(', '); }
  // 카드용 주요 업무 3줄: 검색어가 들어간 줄 먼저, 이전 경력 줄은 뒤로
  function taskLines(p) {
    var q = state.q.trim().toLowerCase();
    var l = lines(p.past_tasks).map(function (x, i) {
      var prev = /^\(이전 경력\)/.test(x);
      return { t: x, k: (q && x.toLowerCase().indexOf(q) >= 0 ? 0 : 2) + (prev ? 1 : 0), i: i };
    });
    l.sort(function (a, b) { return a.k - b.k || a.i - b.i; });
    return l.slice(0, 3).map(function (x) { return x.t; });
  }
  // 인재 정보 마지막 업데이트일 (Profiles Z열, 없으면 상태 변경일)
  function updatedOn(p) {
    var d = String(p.availability_confirmed_on || p.last_updated || '').slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.replace(/-/g, '.') : '';
  }
  // 픽디 추천 점수 (0.0–5.0) → 별점
  function score(p) { var n = parseFloat(p.pickdi_score); return isFinite(n) && n > 0 ? Math.min(5, Math.round(n * 10) / 10) : null; }
  function stars(p, big) {
    var n = score(p); if (n === null) return '';
    return '<span class="pt-stars' + (big ? ' pt-stars-lg' : '') + '" role="img" aria-label="픽디 추천 점수 5점 만점에 ' + n.toFixed(1) + '점" title="픽디 추천 점수">' +
      '<span class="pt-stars-bg" aria-hidden="true">★★★★★<span class="pt-stars-fg" style="width:' + (n / 5 * 100) + '%">★★★★★</span></span>' +
      '<b>' + n.toFixed(1) + '</b></span>';
  }
  function busy(p) { return String(p.in_discussion).toUpperCase() === 'TRUE'; }
  function availBadge(p) { return '<span class="pt-badge pt-badge-ok">' + esc(p.availability_label || '') + '</span>'; }
  function tierBadge(p) { return p.tier ? '<span class="pt-badge pt-badge-tier pt-tier-' + (TIER_ORDER[p.tier] || 0) + '" title="픽디 추천 등급">' + esc(p.tier) + '</span>' : ''; }

  function rowHtml(p) {
    var tags = list(p.field_tags).map(function (t) { return '<span class="pt-tag pt-tag-strong">' + esc(t) + '</span>'; }).join('') +
      list(p.channels).slice(0, 4).map(function (t) { return '<span class="pt-tag">' + esc(t) + '</span>'; }).join('');
    var exp = [num(p.total_experience) ? '총 ' + p.total_experience + '년' : '', months(p)].filter(Boolean).join(' · ');
    var tasks = taskLines(p);
    var facts =
      '<div class="pt-facts-row">' +
        (exp ? '<div><dt>경력</dt><dd>' + esc(exp) + '</dd></div>' : '') +
        '<div><dt>업무 가능 언어</dt><dd>' + (langs(p.work_languages) ? esc(langs(p.work_languages)) : '베트남어') + '</dd></div>' +
        '<div><dt>회화 가능 언어</dt><dd>' + (langs(p.speaking_languages) ? esc(langs(p.speaking_languages)) : '베트남어') + '</dd></div>' +
      '</div>' +
      (tasks.length ? '<div class="pt-career"><dt>주요 업무</dt><dd><ul>' + tasks.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul></dd></div>' : '');
    return '<button type="button" class="pt-row" data-open="' + esc(p.member_id) + '">' +
      '<div class="pt-row-top"><div class="pt-row-head"><p class="pt-row-title">' + esc(p.job_title) + '</p>' + tierBadge(p) + '</div>' + availBadge(p) + '</div>' +
      '<span class="pt-row-name">' + esc(p.name_en) + (p.name_vn ? ' · ' + esc(p.name_vn) : '') + '</span>' + '<div class="pt-row-sub">' + stars(p) + '</div>' +
      '<dl class="pt-rowfacts">' + facts + '</dl>' +
      '<div class="pt-meta">' + tags + '</div>' +
      '<span class="pt-row-more">프로필 자세히 보기<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></span>' +
    '</button>';
  }

  function tierInfo(p) {
    if (!p.tier) return '';
    var rows = TIER_PRICE.map(function (t) {
      return '<li' + (t[0] === p.tier ? ' class="pt-on"' : '') + '><span>' + esc(t[0]) + '</span><b>월 ' + esc(t[1]) + '</b></li>';
    }).join('');
    return '<span class="pt-tip"><button type="button" class="pt-tip-btn" aria-label="등급별 서비스 이용료 보기" aria-expanded="false" data-tip="1">i</button>' +
      '<span class="pt-tip-pop" role="tooltip"><strong>등급별 월 서비스 이용료</strong><ul>' + rows + '</ul>' +
      '<small>부가세 별도 · 월 21일(168시간) 기준 · 실제 근무 시간만큼 청구</small></span></span>';
  }

  function sec(title, body, cls) { return body ? '<section class="pt-sec' + (cls ? ' ' + cls : '') + '"><h3>' + esc(title) + '</h3>' + body + '</section>' : ''; }
  function ul(s) { var l = lines(s); return l.length ? '<ul>' + l.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : ''; }
  function para(s) { return s ? '<p>' + esc(s) + '</p>' : ''; }
  // "- " / "• " 로 시작하는 줄은 동그라미 목록으로, 나머지는 문단으로
  function rich(s) {
    if (!s) return '';
    var out = '', items = [];
    String(s).split(/\n/).forEach(function (line) {
      var m = line.match(/^\s*[-•·*]\s+(.*)$/);
      if (m) { items.push(m[1]); return; }
      if (items.length) { out += '<ul>' + items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; items = []; }
      if (line.trim()) out += '<p>' + esc(line) + '</p>';
    });
    if (items.length) out += '<ul>' + items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    return out;
  }
  function file(url, label, sub, ga) { url = safeUrl(url); return url ? '<a class="pt-file" data-ga="' + esc(ga || 'file') + '" href="' + esc(url) + '" target="_blank" rel="noopener"><span><b>' + esc(label) + '</b>' + (sub ? '<br><small>' + esc(sub) + '</small>' : '') + '</span><span aria-hidden="true">↗</span></a>' : ''; }

  function detailHtml(id) {
    var p = state.all.filter(function (x) { return x.member_id === id; })[0];
    if (!p) return '';
    var isBusy = busy(p);
    var history = String(p.client_history || '').split('|').map(function (s) { return s.trim(); }).filter(Boolean).map(function (h) {
      var m = h.match(/^(.*?)\s+(\d{4}\.\d{2}\s*–\s*\d{4}\.\d{2})$/);
      return '<li><span>' + esc(m ? m[1] : h) + '</span><span>' + esc(m ? m[2] : '') + '</span></li>';
    }).join('');
    var kv = [
      ['등급', p.tier], ['업무 시작', p.availability_label, updatedOn(p) ? updatedOn(p) + ' 업데이트' : ''],
      ['총 경력', num(p.total_experience) ? p.total_experience + '년' : ''], ['픽디 협업', months(p).replace('픽디 ', '')],
      ['업무 가능 언어', langs(p.work_languages) || '베트남어'], ['회화 가능 언어', langs(p.speaking_languages) || '베트남어'],
      ['툴', p.tools], ['채널 경험', p.channels], ['산업 경험', p.client_industries], ['시장 경험', p.markets]
    ].filter(function (x) { return x[1]; }).map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + (x[2] ? ' <small class="pt-kv-sub">' + esc(x[2]) + '</small>' : '') + '</dd></div>'; }).join('');
    var files = file(p.cv_url, '이력서 보기', '개인 연락처는 가려져 있습니다', 'cv') +
      file(p.portfolio_url, '포트폴리오', '', 'portfolio') +
      String(p.extra_portfolio || '').split(/[\s,]+/).map(function (u, i) { return file(u, '추가 포트폴리오' + (i ? ' ' + (i + 1) : ''), '', 'extra_portfolio'); }).join('') +
      '';
    var pf = safeUrl(p.portfolio_url) || String(p.extra_portfolio || '').split(/[\s,]+/).map(safeUrl).filter(Boolean)[0] || '';
    var hireFiles = file(p.assignment_url, p.assignment_title || '채용 과제', '픽디 채용 과정 과제', 'assignment') +
      file(p.interview_url, p.interview_title || '면접 기록', '픽디 채용 과정 면접', 'interview');

    return '<div class="pt-scrim" data-close="1"></div>' +
      '<aside class="pt-sheet" role="dialog" aria-modal="true" aria-labelledby="pt-d-title">' +
        '<div class="pt-sheet-top"><span></span><span class="pt-top-actions">' +
          '<button type="button" class="pt-x pt-share" data-share="' + esc(p.member_id) + '" aria-label="이 인재 링크 공유">' +
            '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v13"/></svg>공유</button>' +
          '<button type="button" class="pt-x" data-close="1">닫기</button></span></div>' +
        '<div class="pt-sheet-body">' +
          '<div class="pt-d-head"><div class="pt-row-top"><div class="pt-meta">' +
            list(p.field_tags).map(function (t) { return '<span class="pt-tag pt-tag-strong">' + esc(t) + '</span>'; }).join('') +
          '</div>' + availBadge(p) + '</div><div class="pt-row-head"><h2 id="pt-d-title">' + esc(p.job_title) + '</h2>' + tierBadge(p) + tierInfo(p) + '</div>' +
          '<div class="pt-d-name">' + esc(p.name_en) + (p.name_vn ? ' · ' + esc(p.name_vn) : '') + '</div>' +
          '<div class="pt-cta">' + (state.isNew
            ? '<a class="pt-btn pt-btn-primary" data-consult="detail" href="' + esc(consultUrl('detail', p.member_id)) + '" target="_blank" rel="noopener">픽디 도입 상담 신청</a>'
            : '<a class="pt-btn pt-btn-primary" data-ga="match_request" href="' + esc(FORM_URL + encodeURIComponent(p.member_id)) + '" target="_blank" rel="noopener">이 인재로 매칭 신청</a>') +
            (safeUrl(p.cv_url) ? '<a class="pt-btn" data-ga="cv" href="' + esc(safeUrl(p.cv_url)) + '" target="_blank" rel="noopener">이력서 보기</a>' : '') +
            (pf ? '<a class="pt-btn" data-ga="portfolio" href="' + esc(pf) + '" target="_blank" rel="noopener">포트폴리오 보기</a>' : '') + '</div>' +
          '<p class="pt-note" style="margin-top:10px">' + (updatedOn(p) ? esc(updatedOn(p)) + ' 기준의 정보입니다. ' : '') + '최종 가능 여부와 일정은 ' + (state.isNew ? '상담' : '매칭 신청') + ' 후 다시 확인해드립니다.</p>' +
          (isBusy ? '<p class="pt-hurry">다른 고객사도 검토 중이니, 서둘러 신청하세요.</p>' : '') +
          '</div>' +
          '<dl class="pt-kv">' + kv + '</dl>' +
          sec('자기소개', rich(p.self_intro), 'pt-intro') +
          sec('픽디 코멘트', (score(p) !== null ? '<p class="pt-score-line">픽디 추천 점수 <b>' + score(p).toFixed(1) + '점</b> <small>/ 5점</small> ' + stars(p, true) + '</p>' : '') + rich(p.pickdi_comment), 'pt-quote') +
          sec('주요 경력', ul(careerLines(p).join('\n'))) +
          sec('주요 업무', ul(p.past_tasks)) +
          sec('주요 성과', ul(p.key_achievements)) +
          sec('언어 추가 정보', rich(p.language_notes)) +
          sec('이전 계약 종료 사유', para(p.end_reason)) +
          sec('이력서·포트폴리오', files ? '<div class="pt-files">' + files + '</div>' : '', 'pt-card') +
          sec('채용 정보', (para(p.hiring_eval_summary) + (hireFiles ? '<div class="pt-files" style="margin-top:12px">' + hireFiles + '</div>' : '')), 'pt-card') +
          '<p class="pt-note">최근 업데이트 ' + esc(p.last_updated) + ' · 고객사명은 일부 가려서 표시합니다.</p>' +
        '</div></aside>';
  }

  /* ---------- events ---------- */
  root.addEventListener('click', function (e) {
    var tip = e.target.closest('[data-tip]');
    if (tip) { var w = tip.parentNode; var on = !w.classList.contains('pt-tip-open'); w.classList.toggle('pt-tip-open', on); tip.setAttribute('aria-expanded', on); if (on) track('tier_price_open', profileParams(state.open)); return; }
    var sh = e.target.closest('[data-share]');
    if (sh) return shareProfile(sh.dataset.share);
    var pk = e.target.closest('[data-pick]');
    if (pk) { var pid = pk.dataset.pick; state.picked.has(pid) ? state.picked.delete(pid) : state.picked.add(pid); return render(); }
    if (e.target.closest('[data-pickclear]')) { state.picked.clear(); return render(); }
    if (e.target.closest('[data-pickcopy]')) { track('shortlist_link_copy', { count: state.picked.size }); return copyText(shortlistUrl(), state.picked.size + '명 추천 링크가 복사되었습니다'); }
    if (e.target.closest('[data-all]')) { e.preventDefault(); state.ids = null; track('shortlist_view_all', {}); return render(); }
    if (e.target.closest('[data-newbar-close]')) {
      state.newbarClosed = true; try { localStorage.setItem('pt_newbar_closed', '1'); } catch (err) {}
      track('consult_banner_close', {}); return render();
    }
    var cs = e.target.closest('a[data-consult]');
    if (cs) { var cp = state.open ? profileParams(state.open) : {}; cp.placement = cs.dataset.consult; cp.visitor = state.isNew ? 'new' : 'default'; track('consult_click', cp); return; }
    var ga = e.target.closest('a[data-ga]');
    if (ga) {
      var params = profileParams(state.open);
      if (ga.dataset.ga === 'match_request') track('match_request_click', params);
      else { params.file_type = ga.dataset.ga; track('file_open', params); }
      return;
    }
    var t = e.target.closest('[data-k],[data-open],[data-close]');
    if (!t) return;
    if (t.dataset.open) return openDetail(t.dataset.open);
    if (t.dataset.close) return openDetail(null);
    var k = t.dataset.k, v = t.dataset.v;
    var d = root.querySelector('#pt-fdetails'); state.mobileOpen = d ? d.open : false;
    track('filter_use', { filter_type: k, filter_value: v || '' });
    if (k === 'reset') { state.q = ''; ['group', 'field', 'industry', 'market', 'tool', 'tier', 'channel', 'lang'].forEach(function (x) { state[x].clear(); }); state.now = false; }
    else if (k === 'now') state.now = !state.now;
    else if (k === 'toolsmore') state.toolsMore = !state.toolsMore;
    else if (k === 'group' && state.group.has(v)) {   // 직군을 끄면 그 아래 세부 직무 선택도 해제
      state.group.delete(v);
      ((TAXONOMY.filter(function (x) { return x[0] === v; })[0] || [v, []])[1]).forEach(function (s) { state.field.delete(s); });
    }
    else { var set = state[k]; set.has(v) ? set.delete(v) : set.add(v); }
    render();
  });
  root.addEventListener('input', function (e) {
    if (e.target.id !== 'pt-q') return;
    state.q = e.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () { if (state.q.trim()) track('search', { search_term: state.q.trim() }); }, 1200);
    var pos = e.target.selectionStart;
    render();
    var q = root.querySelector('#pt-q'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (err) {} }
  });
  root.addEventListener('change', function (e) {
    if (e.target.id === 'pt-sort') { state.sort = e.target.value; track('sort_change', { sort_by: state.sort }); render(); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && state.open) openDetail(null); });

  function openDetail(id) {
    state.open = id;
    if (id) track('view_profile', Object.assign(profileParams(id), { source: 'list' }));
    document.documentElement.style.overflow = id ? 'hidden' : '';
    render();
    if (id) { var x = root.querySelector('.pt-x'); if (x) x.focus(); }
  }
  window.addEventListener('hashchange', function () {
    var id = location.hash ? idFromSlug(location.hash) : null;
    if (id !== state.open) { state.open = id && state.all.some(function (p) { return p.member_id === id; }) ? id : null; render(); }
  });

  function skeleton() {
    var card = '<div class="pt-sk-card"><div class="pt-sk pt-sk-l" style="width:30%"></div><div class="pt-sk pt-sk-h" style="width:55%"></div><div class="pt-sk pt-sk-l" style="width:40%"></div><div class="pt-sk pt-sk-l" style="width:85%"></div><div class="pt-sk pt-sk-l" style="width:70%"></div></div>';
    return '<div class="pt-wrap pt-sk-wrap" aria-busy="true" aria-label="인재 목록을 불러오는 중"><div class="pt-sk pt-sk-title"></div><div class="pt-sk pt-sk-l" style="width:45%;margin-bottom:28px"></div>' +
      '<div class="pt-grid"><aside class="pt-filters"><div class="pt-sk-card"><div class="pt-sk pt-sk-l" style="width:40%"></div><div class="pt-sk pt-sk-l"></div><div class="pt-sk pt-sk-l" style="width:80%"></div><div class="pt-sk pt-sk-l" style="width:60%"></div></div></aside>' +
      '<section><div class="pt-list">' + card + card + card + card + '</div></section></div></div>';
  }

  var started = false, lastSig = '', pendingOpen = null;
  function apply(json, fresh) {
    if (!json) return;
    var sig = JSON.stringify(json.profiles);
    if (sig === lastSig) return;
    lastSig = sig;
    state.all = json.profiles;
    indexTools(state.all);
    if (!started) {
      started = true;
      readUrl();
      if (state.ids) track('shortlist_view', { count: state.ids.length, ids: state.ids.join(',') });
      var fromQuery = (location.search.match(/[?&]id=([^&]+)/) || [])[1];
      var id = fromQuery ? decodeURIComponent(fromQuery).toUpperCase() : (location.hash ? idFromSlug(location.hash) : null);
      if (id && state.all.some(function (p) { return p.member_id === id; })) { state.open = id; track('view_profile', Object.assign(profileParams(id), { source: 'direct_link' })); }
      else if (id) pendingOpen = id;   // not in the cached/snapshot copy yet: open it when the live data arrives
      track('talent_list_loaded', { profile_count: state.all.length });
    } else {
      if (pendingOpen && state.all.some(function (p) { return p.member_id === pendingOpen; })) {
        state.open = pendingOpen; track('view_profile', Object.assign(profileParams(pendingOpen), { source: 'direct_link' }));
        pendingOpen = null;
      }
      if (state.open && !state.all.some(function (p) { return p.member_id === state.open; })) state.open = null;
    }
    var y = window.scrollY;
    render();
    if (fresh) window.scrollTo(0, y);
  }

  root.innerHTML = skeleton();
  var cached = readCache();
  if (cached) apply(cached);
  var live = loadLive().then(function (j) { if (j) { writeCache(j); apply(j, true); } return j; }).catch(function () { return null; });
  if (!cached) loadSnapshot().then(function (j) { if (!started && j) apply(j); });
  live.then(function (j) {
    if (j || started) return;
    return loadSnapshot().then(function (s) {
      if (s) return apply(s);
      root.innerHTML = '<div class="pt-wrap"><div class="pt-empty">인재 목록을 불러오지 못했습니다. 잠시 후 새로고침해 주세요. 계속 안 되면 픽디 담당 매니저에게 알려주세요.</div></div>';
    });
  });
})();
