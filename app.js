(() => {
  'use strict';

  const APP_VERSION = 'v1.0.28';
  const STORAGE_KEY = 'qing_ledger_state_v1';

  const LEDGER_COLORS = [
    '#0D9488', '#2563EB', '#4F46E5', '#7C3AED',
    '#DB2777', '#D97706', '#059669', '#334155'
  ];

  const CATEGORY_PALETTE = [
    '#06B6D4', '#16A34A', '#F59E0B', '#9333EA',
    '#DC2626', '#2563EB', '#EC4899', '#F97316',
    '#0D9488', '#4F46E5', '#84CC16', '#E11D48',
    '#0284C7', '#D946EF', '#64748B'
  ];

  const LEGACY_EXPENSE_COLORS = {
    cat_exp_kitchen: ['#EA580C', '#8B5A2B'],
    cat_exp_life: ['#0D9488'],
    cat_exp_food: ['#F59E0B'],
    cat_exp_shop: ['#EC4899'],
    cat_exp_med: ['#EF4444'],
    cat_exp_trans: ['#3B82F6']
  };

  const NEW_DEFAULT_EXPENSE_COLORS = {
    cat_exp_kitchen: '#06B6D4',
    cat_exp_life: '#16A34A',
    cat_exp_food: '#F59E0B',
    cat_exp_shop: '#9333EA',
    cat_exp_med: '#DC2626',
    cat_exp_trans: '#2563EB'
  };

  const DEFAULT_CATEGORY_STICKERS = {
    cat_exp_kitchen: ['全聯', '熊貓', 'Uber', '超商', '網購'],
    cat_exp_life: ['全聯', '熊貓', 'Uber', '超商', '網購'],
    cat_exp_food: ['全聯', '熊貓', 'Uber', '超商', '網購'],
    cat_exp_trans: ['計程車', '加值']
  };

  const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

  function createId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function createDefaultState() {
    const now = new Date();
    return {
      version: 1,
      colorPaletteV3Migrated: true,
      defaultPersonalLedgerAdded: true,
      categoryStickersV1Migrated: true,
      defaultBonusIncomeAdded: true,
      defaultOtherCategoriesAdded: true,
      activeLedgerId: 'ledger_default',
      activeYear: now.getFullYear(),
      activeMonth: now.getMonth() + 1,
      ledgers: [
        {
          id: 'ledger_default',
          name: '日常記帳本',
          color: '#0D9488',
          createdAt: now.toISOString()
        },
        {
          id: 'ledger_personal',
          name: '個人記帳本',
          color: '#2563EB',
          createdAt: now.toISOString()
        }
      ],
      categories: {
        expense: [
          { id: 'cat_exp_kitchen', name: '廚房', color: '#06B6D4', stickers: [...DEFAULT_CATEGORY_STICKERS.cat_exp_kitchen] },
          { id: 'cat_exp_life', name: '生活', color: '#16A34A', stickers: [...DEFAULT_CATEGORY_STICKERS.cat_exp_life] },
          { id: 'cat_exp_food', name: '餐食', color: '#F59E0B', stickers: [...DEFAULT_CATEGORY_STICKERS.cat_exp_food] },
          { id: 'cat_exp_shop', name: '購物', color: '#9333EA', stickers: [] },
          { id: 'cat_exp_med', name: '醫療', color: '#DC2626', stickers: [] },
          { id: 'cat_exp_trans', name: '交通', color: '#2563EB', stickers: [...DEFAULT_CATEGORY_STICKERS.cat_exp_trans] },
          { id: 'cat_exp_other', name: '其他', color: '#64748B', stickers: [] }
        ],
        income: [
          { id: 'cat_inc_salary', name: '薪水', color: '#E11D48', stickers: [] },
          { id: 'cat_inc_bonus', name: '獎金', color: '#F59E0B', stickers: [] },
          { id: 'cat_inc_other', name: '其他', color: '#64748B', stickers: [] }
        ]
      },
      records: []
    };
  }

  // Runtime state
  let state = loadState();
  let ui = {
    activeTab: 'list', // 'list' | 'chart'
    listFilter: 'all', // 'all' | 'expense' | 'income'
    chartType: 'expense', // 'expense' | 'income'
    chartMultiMode: 'split', // 'split' | 'full'
    selectedChartCatKey: null,
    collapsedDays: new Set(),
    // Record Form state
    editingRecordId: null,
    formType: 'expense',
    formSelectedCatIds: [],
    // Category & Sticker modal state
    editCatType: 'expense', // 'expense' | 'income' | 'sticker'
    renamingCatId: null,
    stickerTargetCatId: null,
    renamingStickerIdx: null,
    // Ledger modal state
    renamingLedgerId: null,
    // Month picker state
    pickerYear: state.activeYear
  };

  // DOM References
  const dom = {
    currentLedgerName: document.getElementById('currentLedgerName'),
    btnLedgerSwitch: document.getElementById('btnLedgerSwitch'),
    btnManageCategories: document.getElementById('btnManageCategories'),
    btnBackupModal: document.getElementById('btnBackupModal'),
    btnInfoModal: document.getElementById('btnInfoModal'),

    btnPrevMonth: document.getElementById('btnPrevMonth'),
    btnNextMonth: document.getElementById('btnNextMonth'),
    btnMonthPicker: document.getElementById('btnMonthPicker'),
    currentMonthLabel: document.getElementById('currentMonthLabel'),

    summaryBalance: document.getElementById('summaryBalance'),
    summaryExpense: document.getElementById('summaryExpense'),
    summaryIncome: document.getElementById('summaryIncome'),

    viewList: document.getElementById('viewList'),
    viewChart: document.getElementById('viewChart'),
    recordCountLabel: document.getElementById('recordCountLabel'),
    dayGroupsContainer: document.getElementById('dayGroupsContainer'),
    emptyStateList: document.getElementById('emptyStateList'),

    btnMultiMode: document.getElementById('btnMultiMode'),
    chartContent: document.getElementById('chartContent'),
    emptyStateChart: document.getElementById('emptyStateChart'),
    emptyChartTitle: document.getElementById('emptyChartTitle'),
    donutSvg: document.getElementById('donutSvg'),
    donutCenterLabel: document.getElementById('donutCenterLabel'),
    donutCenterValue: document.getElementById('donutCenterValue'),
    donutCenterSub: document.getElementById('donutCenterSub'),
    multiHintText: document.getElementById('multiHintText'),
    chartBreakdownList: document.getElementById('chartBreakdownList'),

    btnAddRecord: document.getElementById('btnAddRecord'),

    // Record modal
    recordModal: document.getElementById('recordModal'),
    recordModalTitle: document.getElementById('recordModalTitle'),
    recordForm: document.getElementById('recordForm'),
    amountInputWrap: document.getElementById('amountInputWrap'),
    inputAmount: document.getElementById('inputAmount'),
    amountKeypad: document.getElementById('amountKeypad'),
    inputDateTime: document.getElementById('inputDateTime'),
    btnSetNow: document.getElementById('btnSetNow'),
    btnEditCatFromForm: document.getElementById('btnEditCatFromForm'),
    categoryChipsContainer: document.getElementById('categoryChipsContainer'),
    btnEditStickersFromForm: document.getElementById('btnEditStickersFromForm'),
    noteStickersContainer: document.getElementById('noteStickersContainer'),
    inputNote: document.getElementById('inputNote'),
    formErrorMsg: document.getElementById('formErrorMsg'),
    btnDeleteRecord: document.getElementById('btnDeleteRecord'),
    btnSaveRecord: document.getElementById('btnSaveRecord'),

    // Ledger modal
    ledgerModal: document.getElementById('ledgerModal'),
    ledgerListContainer: document.getElementById('ledgerListContainer'),
    addLedgerForm: document.getElementById('addLedgerForm'),
    inputNewLedgerName: document.getElementById('inputNewLedgerName'),
    inputNewLedgerColor: document.getElementById('inputNewLedgerColor'),
    newLedgerColorWrap: document.getElementById('newLedgerColorWrap'),

    // Category modal
    categoryModal: document.getElementById('categoryModal'),
    stickerCategoryPicker: document.getElementById('stickerCategoryPicker'),
    editCategoryList: document.getElementById('editCategoryList'),
    addCategoryForm: document.getElementById('addCategoryForm'),
    inputNewCategoryName: document.getElementById('inputNewCategoryName'),
    inputNewCategoryColor: document.getElementById('inputNewCategoryColor'),
    newCategoryColorWrap: document.getElementById('newCategoryColorWrap'),

    // Month picker modal
    monthPickerModal: document.getElementById('monthPickerModal'),
    btnPickerPrevYear: document.getElementById('btnPickerPrevYear'),
    btnPickerNextYear: document.getElementById('btnPickerNextYear'),
    pickerYearLabel: document.getElementById('pickerYearLabel'),
    monthGrid: document.getElementById('monthGrid'),
    btnJumpToday: document.getElementById('btnJumpToday'),

    // Backup modal
    backupModal: document.getElementById('backupModal'),
    btnExportJson: document.getElementById('btnExportJson'),
    inputImportJson: document.getElementById('inputImportJson'),

    // Info modal
    infoModal: document.getElementById('infoModal'),
    infoVersion: document.getElementById('infoVersion'),
    infoEnv: document.getElementById('infoEnv'),
    infoOnline: document.getElementById('infoOnline'),
    infoStats: document.getElementById('infoStats'),
    btnCheckUpdate: document.getElementById('btnCheckUpdate'),

    btnOfflineStatus: document.getElementById('btnOfflineStatus'),
    iconOnline: document.getElementById('iconOnline'),
    iconOffline: document.getElementById('iconOffline'),
    toast: document.getElementById('toast')
  };

  // --- Persistence ---
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const fallback = createDefaultState();
      if (!parsed || !Array.isArray(parsed.ledgers) || parsed.ledgers.length === 0) {
        return fallback;
      }
      const merged = {
        version: 1,
        activeLedgerId: parsed.ledgers.some((l) => l.id === parsed.activeLedgerId)
          ? parsed.activeLedgerId
          : parsed.ledgers[0].id,
        activeYear: Number.isInteger(parsed.activeYear) ? parsed.activeYear : fallback.activeYear,
        activeMonth: Number.isInteger(parsed.activeMonth) && parsed.activeMonth >= 1 && parsed.activeMonth <= 12
          ? parsed.activeMonth
          : fallback.activeMonth,
        ledgers: parsed.ledgers,
        categories: {
          expense: Array.isArray(parsed.categories?.expense) && parsed.categories.expense.length
            ? parsed.categories.expense
            : fallback.categories.expense,
          income: Array.isArray(parsed.categories?.income) && parsed.categories.income.length
            ? parsed.categories.income
            : fallback.categories.income
        },
        records: Array.isArray(parsed.records) ? parsed.records : [],
        colorPaletteV3Migrated: Boolean(parsed.colorPaletteV3Migrated),
        defaultPersonalLedgerAdded: Boolean(parsed.defaultPersonalLedgerAdded),
        categoryStickersV1Migrated: Boolean(parsed.categoryStickersV1Migrated),
        defaultBonusIncomeAdded: Boolean(parsed.defaultBonusIncomeAdded),
        defaultOtherCategoriesAdded: Boolean(parsed.defaultOtherCategoriesAdded)
      };

      let shouldPersistMigration = false;

      // Upgrade untouched legacy default expense colors to the high-contrast palette once
      if (!merged.colorPaletteV3Migrated) {
        for (const cat of merged.categories.expense) {
          const oldHexes = LEGACY_EXPENSE_COLORS[cat.id];
          const newHex = NEW_DEFAULT_EXPENSE_COLORS[cat.id];
          const curHex = String(cat.color || '').toUpperCase();
          if (oldHexes && newHex && oldHexes.includes(curHex)) {
            cat.color = newHex;
            shouldPersistMigration = true;
          }
        }
        merged.colorPaletteV3Migrated = true;
        shouldPersistMigration = true;
      }

      // Add default "個人記帳本" once for existing sessions that don't have it yet
      if (!merged.defaultPersonalLedgerAdded) {
        if (!merged.ledgers.some((l) => l.name === '個人記帳本')) {
          merged.ledgers.push({
            id: 'ledger_personal',
            name: '個人記帳本',
            color: '#2563EB',
            createdAt: new Date().toISOString()
          });
        }
        merged.defaultPersonalLedgerAdded = true;
        shouldPersistMigration = true;
      }

      // Add default per-category stickers once for existing sessions
      if (!merged.categoryStickersV1Migrated) {
        const allCats = [...merged.categories.expense, ...merged.categories.income];
        for (const cat of allCats) {
          if (!Array.isArray(cat.stickers)) {
            cat.stickers = DEFAULT_CATEGORY_STICKERS[cat.id]
              ? [...DEFAULT_CATEGORY_STICKERS[cat.id]]
              : [];
          }
        }
        merged.categoryStickersV1Migrated = true;
        shouldPersistMigration = true;
      } else {
        for (const cat of [...merged.categories.expense, ...merged.categories.income]) {
          if (!Array.isArray(cat.stickers)) cat.stickers = [];
        }
      }

      // Add default "獎金" income category once for existing sessions
      if (!merged.defaultBonusIncomeAdded) {
        if (!merged.categories.income.some((c) => c.name === '獎金')) {
          merged.categories.income.push({
            id: 'cat_inc_bonus',
            name: '獎金',
            color: '#F59E0B',
            stickers: []
          });
        }
        merged.defaultBonusIncomeAdded = true;
        shouldPersistMigration = true;
      }

      // Add default "其他" category at the end of both expense & income once
      if (!merged.defaultOtherCategoriesAdded) {
        if (!merged.categories.expense.some((c) => c.name === '其他')) {
          merged.categories.expense.push({
            id: 'cat_exp_other',
            name: '其他',
            color: '#64748B',
            stickers: []
          });
        }
        if (!merged.categories.income.some((c) => c.name === '其他')) {
          merged.categories.income.push({
            id: 'cat_inc_other',
            name: '其他',
            color: '#64748B',
            stickers: []
          });
        }
        merged.defaultOtherCategoriesAdded = true;
        shouldPersistMigration = true;
      }

      if (shouldPersistMigration) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        } catch (_) {}
      }

      return merged;
    } catch (err) {
      console.error('Failed to load state from localStorage:', err);
      return createDefaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Failed to save state:', err);
      showToast('儲存空間已滿或瀏覽器限制儲存，建議匯出備份');
    }
  }

  // --- Helpers ---
  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatMoney(value, showSign = false) {
    const num = Number(value) || 0;
    const abs = Math.abs(num);
    const hasDecimal = Math.round(abs * 100) % 100 !== 0;
    const formatted = abs.toLocaleString('zh-TW', {
      minimumFractionDigits: hasDecimal ? 1 : 0,
      maximumFractionDigits: 2
    });
    if (showSign) {
      if (num > 0) return `+$${formatted}`;
      if (num < 0) return `-$${formatted}`;
    } else if (num < 0) {
      return `-$${formatted}`;
    }
    return `$${formatted}`;
  }

  function getLocalDateTimeValue(date = new Date()) {
    const y = date.getFullYear();
    const m = pad2(date.getMonth() + 1);
    const d = pad2(date.getDate());
    const hh = pad2(date.getHours());
    const mm = pad2(date.getMinutes());
    return `${y}-${m}-${d}T${hh}:${mm}`;
  }

  function parseDateTimeParts(dateTimeStr) {
    // Expected format: YYYY-MM-DDTHH:mm
    const [datePart = '', timePart = '00:00'] = String(dateTimeStr).split('T');
    const [y, m, d] = datePart.split('-').map(Number);
    return {
      dateKey: datePart,
      year: y,
      month: m,
      day: d,
      time: timePart.slice(0, 5)
    };
  }

  function formatDayHeading(dateKey) {
    const [y, m, d] = dateKey.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const weekday = WEEKDAYS[dateObj.getDay()];

    const now = new Date();
    const todayKey = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
    const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const yestKey = `${yest.getFullYear()}-${pad2(yest.getMonth() + 1)}-${pad2(yest.getDate())}`;

    const base = `${m}/${d}(${weekday})`;
    if (dateKey === todayKey) return `今天 ${base}`;
    if (dateKey === yestKey) return `昨天 ${base}`;
    return base;
  }

  function hexToRgb(hex) {
    if (!hex || !hex.startsWith('#') || hex.length !== 7) {
      return { r: 13, g: 148, b: 136 };
    }
    return {
      r: parseInt(hex.slice(1, 3), 16),
      g: parseInt(hex.slice(3, 5), 16),
      b: parseInt(hex.slice(5, 7), 16)
    };
  }

  function mixHex(hex, targetHex, weight) {
    const a = hexToRgb(hex);
    const b = hexToRgb(targetHex);
    const mix = (x, y) => Math.round(x * (1 - weight) + y * weight);
    const toHex = (n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
    return `#${toHex(mix(a.r, b.r))}${toHex(mix(a.g, b.g))}${toHex(mix(a.b, b.b))}`;
  }

  function applyLedgerTheme(hex) {
    const color = /^#[0-9a-fA-F]{6}$/.test(String(hex || '')) ? hex : '#0D9488';
    const { r, g, b } = hexToRgb(color);
    const root = document.documentElement;
    root.style.setProperty('--accent', color);
    root.style.setProperty('--accent-dark', mixHex(color, '#000000', 0.16));
    root.style.setProperty('--accent-light', mixHex(color, '#FFFFFF', 0.14));
    root.style.setProperty('--accent-soft', mixHex(color, '#FFFFFF', 0.92));
    root.style.setProperty('--accent-tint', mixHex(color, '#FFFFFF', 0.78));
    root.style.setProperty('--accent-shadow', `rgba(${r}, ${g}, ${b}, 0.18)`);
    root.style.setProperty('--shadow-fab', `0 8px 20px rgba(${r}, ${g}, ${b}, 0.34)`);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', color);
  }

  function hexToSoftBg(hex) {
    if (!hex || !hex.startsWith('#') || hex.length !== 7) return '#F0FDFA';
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, 0.12)`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let toastTimer = null;
  function showToast(message) {
    dom.toast.textContent = message;
    dom.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.classList.add('hidden');
    }, 2400);
  }

  function getActiveLedger() {
    return state.ledgers.find((l) => l.id === state.activeLedgerId) || state.ledgers[0];
  }

  function getMonthRecords(ledgerId = state.activeLedgerId, year = state.activeYear, month = state.activeMonth) {
    const prefix = `${year}-${pad2(month)}-`;
    return state.records
      .filter((r) => r.ledgerId === ledgerId && String(r.dateTime).startsWith(prefix))
      .sort((a, b) => (b.dateTime > a.dateTime ? 1 : b.dateTime < a.dateTime ? -1 : b.createdAt.localeCompare(a.createdAt)));
  }

  function resolveRecordCategories(record) {
    const pool = state.categories[record.type] || [];
    const ids = Array.isArray(record.categoryIds) ? record.categoryIds : [];
    const snap = record.categoryNames || {};

    if (ids.length === 0) {
      return [{ id: 'uncategorized', name: '未分類', color: '#94A3B8' }];
    }

    return ids.map((id) => {
      const found = pool.find((c) => c.id === id);
      if (found) return found;
      return {
        id,
        name: snap[id] || '已刪除類別',
        color: '#94A3B8'
      };
    });
  }

  // --- Rendering ---
  function renderAll() {
    renderHeader();
    renderSummary();
    renderListView();
    renderChartView();
  }

  function renderHeader() {
    const ledger = getActiveLedger();
    applyLedgerTheme(ledger.color);
    dom.currentLedgerName.textContent = ledger.name;
    dom.currentMonthLabel.textContent = `${state.activeYear}年 ${state.activeMonth}月`;
  }

  function renderSummary() {
    const records = getMonthRecords();
    let expense = 0;
    let income = 0;
    for (const r of records) {
      const amt = Number(r.amount) || 0;
      if (r.type === 'income') income += amt;
      else expense += amt;
    }
    const balance = income - expense;
    dom.summaryExpense.textContent = formatMoney(expense);
    dom.summaryIncome.textContent = formatMoney(income);
    dom.summaryBalance.textContent = formatMoney(balance, balance < 0);
  }

  function renderListView() {
    const allMonthRecords = getMonthRecords();
    const filtered = ui.listFilter === 'all'
      ? allMonthRecords
      : allMonthRecords.filter((r) => r.type === ui.listFilter);

    dom.recordCountLabel.textContent = `${filtered.length} 筆`;

    if (filtered.length === 0) {
      dom.dayGroupsContainer.innerHTML = '';
      dom.emptyStateList.classList.remove('hidden');
      return;
    }

    dom.emptyStateList.classList.add('hidden');

    // Group by dateKey (YYYY-MM-DD)
    const groupsMap = new Map();
    for (const rec of filtered) {
      const { dateKey } = parseDateTimeParts(rec.dateTime);
      if (!groupsMap.has(dateKey)) {
        groupsMap.set(dateKey, []);
      }
      groupsMap.get(dateKey).push(rec);
    }

    const sortedDateKeys = Array.from(groupsMap.keys()).sort((a, b) => (b > a ? 1 : -1));

    const html = sortedDateKeys.map((dateKey) => {
      const items = groupsMap.get(dateKey);
      let dayExp = 0;
      let dayInc = 0;
      for (const item of items) {
        if (item.type === 'income') dayInc += Number(item.amount) || 0;
        else dayExp += Number(item.amount) || 0;
      }

      const collapseKey = `${state.activeLedgerId}_${dateKey}`;
      const isCollapsed = ui.collapsedDays.has(collapseKey);

      const subParts = [];
      if (dayExp > 0) subParts.push(`<span class="day-sub-exp">${formatMoney(dayExp)}</span>`);
      if (dayInc > 0) subParts.push(`<span class="day-sub-inc">${formatMoney(dayInc)}</span>`);

      const itemsHtml = items.map((rec) => {
        const cats = resolveRecordCategories(rec);
        const primaryColor = cats[0]?.color || '#0D9488';
        const { time } = parseDateTimeParts(rec.dateTime);
        const isIncome = rec.type === 'income';
        const sign = isIncome ? '+' : '-';

        const tagsHtml = cats.map((c) => `
          <span class="tag-badge" style="background:${hexToSoftBg(c.color)}">
            <span class="tag-dot" style="background:${escapeHtml(c.color)}"></span>
            <span>${escapeHtml(c.name)}</span>
          </span>
        `).join('');

        return `
          <button type="button" class="record-item" data-record-id="${escapeHtml(rec.id)}">
            <div class="record-left ${rec.note ? 'has-note' : ''}">
              <span class="record-bar" style="background:${escapeHtml(primaryColor)}"></span>
              <span class="record-time">${escapeHtml(time)}</span>
              <div class="record-tags">${tagsHtml}</div>
              ${rec.note ? `<span class="record-note">${escapeHtml(rec.note)}</span>` : ''}
            </div>
            <div class="record-amount ${isIncome ? 'income' : 'expense'}">
              ${sign}${formatMoney(rec.amount)}
            </div>
          </button>
        `;
      }).join('');

      return `
        <article class="day-card ${isCollapsed ? 'collapsed' : ''}" data-day-key="${escapeHtml(collapseKey)}">
          <button type="button" class="day-header" data-toggle-day="${escapeHtml(collapseKey)}" aria-expanded="${!isCollapsed}">
            <div class="day-title-wrap">
              <span class="day-date-text">${escapeHtml(formatDayHeading(dateKey))}</span>
              <span class="day-count-badge">${items.length}筆</span>
            </div>
            <div class="day-subtotals">
              ${subParts.join('')}
              <svg class="day-chevron" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M5.5 7.5L10 12L14.5 7.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
          </button>
          <div class="day-items">${itemsHtml}</div>
        </article>
      `;
    }).join('');

    dom.dayGroupsContainer.innerHTML = html;
  }

  function renderChartView() {
    const records = getMonthRecords().filter((r) => r.type === ui.chartType);
    const isExpense = ui.chartType === 'expense';
    const typeLabel = isExpense ? '支出' : '收入';

    if (records.length === 0) {
      dom.chartContent.classList.add('hidden');
      dom.btnMultiMode.classList.add('hidden');
      dom.emptyStateChart.classList.remove('hidden');
      dom.emptyChartTitle.textContent = `本月尚無${typeLabel}紀錄`;
      return;
    }

    dom.emptyStateChart.classList.add('hidden');
    dom.chartContent.classList.remove('hidden');

    let actualTotal = 0;
    let hasMultiCategoryRecord = false;
    const statsMap = new Map();

    for (const rec of records) {
      const amount = Number(rec.amount) || 0;
      actualTotal += amount;
      const cats = resolveRecordCategories(rec);
      if (cats.length > 1) hasMultiCategoryRecord = true;

      const share = ui.chartMultiMode === 'split' ? amount / cats.length : amount;

      for (const cat of cats) {
        const key = `${cat.id}__${cat.name}`;
        if (!statsMap.has(key)) {
          statsMap.set(key, {
            key,
            name: cat.name,
            color: cat.color,
            amount: 0,
            count: 0,
            records: []
          });
        }
        const entry = statsMap.get(key);
        entry.amount += share;
        entry.count += 1;
        entry.records.push({ rec, share });
      }
    }

    const stats = Array.from(statsMap.values()).sort((a, b) => b.amount - a.amount);
    const sumForPct = stats.reduce((acc, s) => acc + s.amount, 0) || 1;

    // Multi-category mode toggle & hint
    if (hasMultiCategoryRecord) {
      dom.btnMultiMode.classList.remove('hidden');
      dom.btnMultiMode.textContent = ui.chartMultiMode === 'split' ? '多選：均分金額' : '多選：全額計入';
      dom.multiHintText.classList.remove('hidden');
      dom.multiHintText.textContent = ui.chartMultiMode === 'split'
        ? '本月含有多選類別紀錄，已將該筆金額均分至各類別以對齊月總額。'
        : '本月含有多選類別紀錄，目前各類別皆以全額計入並依佔比呈現。';
    } else {
      dom.btnMultiMode.classList.add('hidden');
      dom.multiHintText.classList.add('hidden');
    }

    // Validate selected slice still exists
    if (ui.selectedChartCatKey && !stats.some((s) => s.key === ui.selectedChartCatKey)) {
      ui.selectedChartCatKey = null;
    }

    // Render SVG Donut
    const radius = 78;
    const cx = 110;
    const cy = 110;
    const circumference = 2 * Math.PI * radius;

    let cumulative = 0;
    const slicesSvg = stats.map((item) => {
      const ratio = item.amount / sumForPct;
      const dashLen = ratio * circumference;
      const gap = stats.length > 1 ? Math.min(2.5, dashLen * 0.2) : 0;
      const visibleLen = Math.max(0.5, dashLen - gap);
      const offset = -cumulative * circumference;
      cumulative += ratio;

      const isActive = ui.selectedChartCatKey === item.key;
      const isDimmed = ui.selectedChartCatKey && !isActive;

      return `
        <circle
          class="donut-slice ${isActive ? 'active' : ''} ${isDimmed ? 'dimmed' : ''}"
          cx="${cx}"
          cy="${cy}"
          r="${radius}"
          stroke="${escapeHtml(item.color)}"
          stroke-dasharray="${visibleLen} ${circumference}"
          stroke-dashoffset="${offset}"
          data-chart-key="${escapeHtml(item.key)}"
        />
      `;
    }).join('');

    dom.donutSvg.innerHTML = `
      <circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="#F1F5F9" stroke-width="28" />
      ${slicesSvg}
    `;

    // Center text
    const activeItem = stats.find((s) => s.key === ui.selectedChartCatKey);
    if (activeItem) {
      const pct = ((activeItem.amount / sumForPct) * 100).toFixed(1);
      dom.donutCenterLabel.textContent = activeItem.name;
      dom.donutCenterValue.textContent = formatMoney(activeItem.amount);
      dom.donutCenterSub.textContent = `佔比 ${pct}%`;
    } else {
      dom.donutCenterLabel.textContent = `本月總${typeLabel}`;
      dom.donutCenterValue.textContent = formatMoney(actualTotal);
      dom.donutCenterSub.textContent = `共 ${records.length} 筆`;
    }

    // Breakdown list (clicking a category expands its records grouped by date)
    const sign = isExpense ? '-' : '+';
    const amtClass = isExpense ? 'expense' : 'income';

    const listHtml = stats.map((item) => {
      const pct = (item.amount / sumForPct) * 100;
      const isActive = ui.selectedChartCatKey === item.key;

      let detailsHtml = '';
      if (isActive && item.records.length > 0) {
        const sortedEntries = [...item.records].sort((a, b) =>
          b.rec.dateTime > a.rec.dateTime
            ? 1
            : b.rec.dateTime < a.rec.dateTime
              ? -1
              : b.rec.createdAt.localeCompare(a.rec.createdAt)
        );
        const rowsHtml = sortedEntries.map(({ rec, share }) => {
          const { month, day, time } = parseDateTimeParts(rec.dateTime);
          const dateTimeLabel = `${month}/${day} ${time}`;
          return `
            <button type="button" class="bd-record-row" data-record-id="${escapeHtml(rec.id)}">
              <div class="bd-record-left">
                <span class="bd-record-time">${escapeHtml(dateTimeLabel)}</span>
                ${rec.note ? `<span class="bd-record-note">${escapeHtml(rec.note)}</span>` : ''}
              </div>
              <span class="bd-record-amt ${amtClass}">${sign}${formatMoney(share)}</span>
            </button>
          `;
        }).join('');

        detailsHtml = `<div class="breakdown-details">${rowsHtml}</div>`;
      }

      return `
        <div class="breakdown-group ${isActive ? 'expanded' : ''}">
          <button type="button" class="breakdown-item ${isActive ? 'active' : ''}" data-chart-key="${escapeHtml(item.key)}" aria-expanded="${isActive}">
            <div class="breakdown-top">
              <div class="breakdown-name-wrap">
                <span class="breakdown-dot" style="background:${escapeHtml(item.color)}"></span>
                <span>${escapeHtml(item.name)}</span>
                <span class="breakdown-count">${item.count}筆</span>
              </div>
              <div class="breakdown-vals">
                <span class="breakdown-pct">${pct.toFixed(1)}%</span>
                <span class="breakdown-amt">${formatMoney(item.amount)}</span>
                <svg class="breakdown-chevron" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path d="M5.5 7.5L10 12L14.5 7.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </div>
            </div>
            <div class="breakdown-bar-bg">
              <div class="breakdown-bar-fill" style="width:${Math.max(2, pct).toFixed(1)}%; background:${escapeHtml(item.color)}"></div>
            </div>
          </button>
          ${detailsHtml}
        </div>
      `;
    }).join('');

    dom.chartBreakdownList.innerHTML = listHtml;
  }

  // --- Record Modal ---
  function openAmountKeypad() {
    if (document.activeElement && document.activeElement !== document.body) {
      document.activeElement.blur();
    }
    dom.amountKeypad.classList.remove('hidden');
    dom.amountInputWrap.classList.add('is-active');
  }

  function closeAmountKeypad() {
    dom.amountKeypad.classList.add('hidden');
    dom.amountInputWrap.classList.remove('is-active');
  }

  function handleAmountKey(key) {
    dom.formErrorMsg.classList.add('hidden');
    let val = String(dom.inputAmount.value || '');

    if (key === 'confirm') {
      closeAmountKeypad();
      return;
    }
    if (key === 'clear') {
      dom.inputAmount.value = '';
      return;
    }
    if (key === 'backspace') {
      dom.inputAmount.value = val.slice(0, -1);
      return;
    }
    if (key === '.') {
      if (val.includes('.')) return;
      dom.inputAmount.value = val ? `${val}.` : '0.';
      return;
    }

    // Digits '0'-'9' or '00'
    if (key === '00') {
      if (!val || val === '0') {
        dom.inputAmount.value = '0';
        return;
      }
      if (val.includes('.')) {
        const dec = val.split('.')[1] || '';
        const remain = 2 - dec.length;
        if (remain <= 0) return;
        dom.inputAmount.value = val + '00'.slice(0, remain);
        return;
      }
      if (val.length + 2 > 9) return;
      dom.inputAmount.value = val + '00';
      return;
    }

    if (/^[0-9]$/.test(key)) {
      if (val === '0') {
        dom.inputAmount.value = key;
        return;
      }
      if (val.includes('.')) {
        const dec = val.split('.')[1] || '';
        if (dec.length >= 2) return;
      } else if (val.length >= 9) {
        return;
      }
      dom.inputAmount.value = val + key;
    }
  }

  function openRecordModal(recordId = null) {
    ui.editingRecordId = recordId;
    dom.formErrorMsg.classList.add('hidden');
    closeAmountKeypad();

    if (recordId) {
      const rec = state.records.find((r) => r.id === recordId);
      if (!rec) return;
      dom.recordModalTitle.textContent = '編輯記帳';
      ui.formType = rec.type;
      ui.formSelectedCatIds = Array.isArray(rec.categoryIds) && rec.categoryIds.length > 0
        ? [rec.categoryIds[0]]
        : [];
      dom.inputAmount.value = String(rec.amount);
      dom.inputDateTime.value = rec.dateTime;
      dom.inputNote.value = rec.note || '';
      dom.btnDeleteRecord.classList.remove('hidden');
      dom.btnSaveRecord.textContent = '更新';
    } else {
      dom.recordModalTitle.textContent = '新增記帳';
      ui.formType = 'expense'; // Default to expense
      ui.formSelectedCatIds = [];
      dom.inputAmount.value = '';
      dom.inputDateTime.value = getLocalDateTimeValue(new Date()); // Default to current date & time
      dom.inputNote.value = '';
      dom.btnDeleteRecord.classList.add('hidden');
      dom.btnSaveRecord.textContent = '儲存紀錄';
    }

    syncFormTypeUI();
    renderFormCategoryChips();
    renderFormNoteStickers();
    openModal(dom.recordModal);
  }

  function syncFormTypeUI() {
    document.querySelectorAll('.type-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.type === ui.formType);
    });
  }

  function renderFormCategoryChips() {
    const cats = state.categories[ui.formType] || [];
    // Filter out IDs not in current type
    const validIds = new Set(cats.map((c) => c.id));
    ui.formSelectedCatIds = ui.formSelectedCatIds.filter((id) => validIds.has(id));

    if (cats.length === 0) {
      dom.categoryChipsContainer.innerHTML = `<span class="hint-inline">尚無類別，請點右上角「編輯類別」新增</span>`;
      return;
    }

    dom.categoryChipsContainer.innerHTML = cats.map((cat) => {
      const isSelected = ui.formSelectedCatIds.includes(cat.id);
      return `
        <button
          type="button"
          class="cat-chip ${isSelected ? 'selected' : ''}"
          data-chip-id="${escapeHtml(cat.id)}"
          style="--chip-color:${escapeHtml(cat.color)}; --chip-bg:${hexToSoftBg(cat.color)}"
          aria-pressed="${isSelected}"
        >
          <span class="chip-dot" style="background:${escapeHtml(cat.color)}"></span>
          <span>${escapeHtml(cat.name)}</span>
          ${isSelected ? '<span class="chip-check">✓</span>' : ''}
        </button>
      `;
    }).join('');
  }

  function getSelectedFormCategory() {
    const id = ui.formSelectedCatIds[0];
    if (!id) return null;
    return (state.categories[ui.formType] || []).find((c) => c.id === id) || null;
  }

  function renderFormNoteStickers() {
    const selectedCat = getSelectedFormCategory();
    if (!selectedCat) {
      dom.btnEditStickersFromForm.textContent = '編輯貼紙';
      dom.noteStickersContainer.classList.add('hidden');
      dom.noteStickersContainer.innerHTML = '';
      return;
    }

    dom.btnEditStickersFromForm.textContent = `編輯「${selectedCat.name}」貼紙`;
    const stickers = Array.isArray(selectedCat.stickers) ? selectedCat.stickers : [];
    if (stickers.length === 0) {
      dom.noteStickersContainer.classList.add('hidden');
      dom.noteStickersContainer.innerHTML = '';
      return;
    }

    dom.noteStickersContainer.classList.remove('hidden');
    const curNote = dom.inputNote.value.trim();
    dom.noteStickersContainer.innerHTML = stickers.map((text) => {
      const isActive = curNote === text || curNote.split(/\s+/).includes(text);
      return `
        <button type="button" class="sticker-chip ${isActive ? 'active' : ''}" data-note-sticker="${escapeHtml(text)}">
          ${escapeHtml(text)}
        </button>
      `;
    }).join('');
  }

  function handleRecordSubmit(e) {
    e.preventDefault();
    const amount = parseFloat(dom.inputAmount.value);
    const dateTime = dom.inputDateTime.value;
    const note = dom.inputNote.value.trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      showFormError('請輸入大於 0 的金額');
      openAmountKeypad();
      return;
    }
    if (!dateTime) {
      showFormError('請選擇日期與時間');
      return;
    }
    if (ui.formSelectedCatIds.length === 0) {
      showFormError('請選擇一個消費類別');
      return;
    }

    const pool = state.categories[ui.formType] || [];
    const categoryNames = {};
    for (const id of ui.formSelectedCatIds) {
      const found = pool.find((c) => c.id === id);
      if (found) categoryNames[id] = found.name;
    }

    const { year, month } = parseDateTimeParts(dateTime);

    if (ui.editingRecordId) {
      const idx = state.records.findIndex((r) => r.id === ui.editingRecordId);
      if (idx !== -1) {
        state.records[idx] = {
          ...state.records[idx],
          type: ui.formType,
          amount: Math.round(amount * 100) / 100,
          dateTime,
          categoryIds: [...ui.formSelectedCatIds],
          categoryNames,
          note
        };
      }
      showToast('已更新記帳紀錄');
    } else {
      state.records.push({
        id: createId('rec'),
        ledgerId: state.activeLedgerId,
        type: ui.formType,
        amount: Math.round(amount * 100) / 100,
        dateTime,
        categoryIds: [...ui.formSelectedCatIds],
        categoryNames,
        note,
        createdAt: new Date().toISOString()
      });
      showToast('已儲存記帳紀錄');
    }

    // Switch active view to the record's year & month so user immediately sees it
    if (Number.isInteger(year) && Number.isInteger(month)) {
      state.activeYear = year;
      state.activeMonth = month;
    }

    if (ui.listFilter !== 'all' && ui.listFilter !== ui.formType) {
      ui.listFilter = 'all';
      document.querySelectorAll('.filter-pill').forEach((b) => {
        b.classList.toggle('active', b.dataset.filter === 'all');
      });
    }

    saveState();
    closeModal(dom.recordModal);
    renderAll();
  }

  function showFormError(msg) {
    dom.formErrorMsg.textContent = msg;
    dom.formErrorMsg.classList.remove('hidden');
  }

  function handleDeleteRecord() {
    if (!ui.editingRecordId) return;
    if (!window.confirm('確定要刪除這筆記帳紀錄嗎？')) return;
    state.records = state.records.filter((r) => r.id !== ui.editingRecordId);
    saveState();
    closeModal(dom.recordModal);
    renderAll();
    showToast('已刪除紀錄');
  }

  // --- Ledger Manager Modal ---
  function getNextSuggestedLedgerColor() {
    const used = new Set(state.ledgers.map((l) => String(l.color || '').toUpperCase()));
    return LEDGER_COLORS.find((c) => !used.has(c.toUpperCase()))
      || LEDGER_COLORS[state.ledgers.length % LEDGER_COLORS.length];
  }

  function setNewLedgerColor(hex) {
    dom.inputNewLedgerColor.value = hex;
    dom.newLedgerColorWrap.style.background = hex;
  }

  function openLedgerModal() {
    ui.renamingLedgerId = null;
    renderLedgerList();
    dom.inputNewLedgerName.value = '';
    setNewLedgerColor(getNextSuggestedLedgerColor());
    openModal(dom.ledgerModal);
  }

  function renderLedgerList() {
    dom.ledgerListContainer.innerHTML = state.ledgers.map((ledger) => {
      const isActive = ledger.id === state.activeLedgerId;
      const count = state.records.filter((r) => r.ledgerId === ledger.id).length;
      const currentColor = ledger.color || '#0D9488';

      if (ui.renamingLedgerId === ledger.id) {
        const swatchesHtml = LEDGER_COLORS.map((hex) => `
          <button
            type="button"
            class="color-swatch-btn ${hex.toUpperCase() === currentColor.toUpperCase() ? 'active' : ''}"
            style="background:${hex}"
            data-pick-ledger-color="${hex}"
            aria-label="選擇帳本色系 ${hex}"
          ></button>
        `).join('');

        return `
          <div class="manage-row active editing-cat">
            <div class="edit-cat-top">
              <label id="renameLedgerColorWrap" class="color-dot-picker" style="background:${escapeHtml(currentColor)}" title="自訂帳本色系">
                <input type="color" id="renameLedgerColor" value="${escapeHtml(currentColor)}" />
              </label>
              <input
                type="text"
                class="inline-rename-input"
                id="renameLedgerInput"
                value="${escapeHtml(ledger.name)}"
                maxlength="20"
              />
              <div class="manage-row-actions">
                <button type="button" class="row-action-btn" data-save-rename-ledger="${escapeHtml(ledger.id)}">儲存</button>
                <button type="button" class="row-action-btn" data-cancel-rename-ledger="1">取消</button>
              </div>
            </div>
            <div class="color-swatches" aria-label="推薦色系">
              ${swatchesHtml}
            </div>
          </div>
        `;
      }

      return `
        <div class="manage-row ${isActive ? 'active' : ''}">
          <div class="manage-row-main">
            <label class="color-dot-picker" style="background:${escapeHtml(currentColor)}" title="點擊更換帳本色系" aria-label="更換 ${escapeHtml(ledger.name)} 色系">
              <input type="color" value="${escapeHtml(currentColor)}" data-quick-color-ledger="${escapeHtml(ledger.id)}" />
            </label>
            <button type="button" class="manage-row-main" data-select-ledger="${escapeHtml(ledger.id)}">
              <div>
                <div class="manage-name">${escapeHtml(ledger.name)} ${isActive ? '✓' : ''}</div>
                <div class="manage-sub">${count} 筆紀錄</div>
              </div>
            </button>
          </div>
          <div class="manage-row-actions">
            <button type="button" class="row-action-btn" data-rename-ledger="${escapeHtml(ledger.id)}">編輯</button>
            ${state.ledgers.length > 1
              ? `<button type="button" class="row-action-btn danger" data-delete-ledger="${escapeHtml(ledger.id)}">刪除</button>`
              : ''}
          </div>
        </div>
      `;
    }).join('');

    if (ui.renamingLedgerId) {
      const inp = document.getElementById('renameLedgerInput');
      if (inp) {
        inp.focus();
        inp.select();
        inp.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            dom.ledgerListContainer.querySelector(`[data-save-rename-ledger="${ui.renamingLedgerId}"]`)?.click();
          }
        });
      }
      const colorInp = document.getElementById('renameLedgerColor');
      const colorWrap = document.getElementById('renameLedgerColorWrap');
      if (colorInp && colorWrap) {
        colorInp.addEventListener('input', () => {
          const val = colorInp.value;
          colorWrap.style.background = val;
          dom.ledgerListContainer.querySelectorAll('[data-pick-ledger-color]').forEach((b) => {
            b.classList.toggle('active', b.dataset.pickLedgerColor.toUpperCase() === val.toUpperCase());
          });
        });
      }
    }
  }

  function handleAddLedger(e) {
    e.preventDefault();
    const name = dom.inputNewLedgerName.value.trim();
    if (!name) return;
    const color = dom.inputNewLedgerColor.value || getNextSuggestedLedgerColor();
    const newLedger = {
      id: createId('ledger'),
      name,
      color,
      createdAt: new Date().toISOString()
    };
    state.ledgers.push(newLedger);
    state.activeLedgerId = newLedger.id;
    ui.selectedChartCatKey = null;
    dom.inputNewLedgerName.value = '';
    setNewLedgerColor(getNextSuggestedLedgerColor());
    saveState();
    renderLedgerList();
    renderAll();
    showToast(`已建立並切換至「${name}」`);
  }

  // --- Category Editor Modal ---
  function getNextSuggestedCategoryColor(type) {
    const list = state.categories[type] || [];
    const usedColors = new Set(list.map((c) => String(c.color || '').toUpperCase()));
    return CATEGORY_PALETTE.find((c) => !usedColors.has(c.toUpperCase()))
      || CATEGORY_PALETTE[list.length % CATEGORY_PALETTE.length];
  }

  function setNewCategoryColor(hex) {
    dom.inputNewCategoryColor.value = hex;
    dom.newCategoryColorWrap.style.background = hex;
  }

  function getAllCategoriesFlat() {
    return [...(state.categories.expense || []), ...(state.categories.income || [])];
  }

  function getStickerTargetCategory() {
    const all = getAllCategoriesFlat();
    if (all.length === 0) return null;
    const found = all.find((c) => c.id === ui.stickerTargetCatId);
    if (found) return found;
    ui.stickerTargetCatId = all[0].id;
    return all[0];
  }

  function openCategoryModal(initialType = 'expense', targetCatId = null) {
    ui.editCatType = initialType;
    ui.renamingCatId = null;
    ui.renamingStickerIdx = null;
    if (targetCatId) {
      ui.stickerTargetCatId = targetCatId;
    } else if (!ui.stickerTargetCatId) {
      const first = getAllCategoriesFlat()[0];
      ui.stickerTargetCatId = first ? first.id : null;
    }
    syncEditCatTabs();
    renderEditCategoryList();
    dom.inputNewCategoryName.value = '';
    if (ui.editCatType !== 'sticker') {
      setNewCategoryColor(getNextSuggestedCategoryColor(ui.editCatType));
    }
    openModal(dom.categoryModal);
  }

  function syncEditCatTabs() {
    document.querySelectorAll('[data-edit-cat-type]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.editCatType === ui.editCatType);
    });
    const isSticker = ui.editCatType === 'sticker';
    dom.newCategoryColorWrap.classList.toggle('hidden', isSticker);
    dom.stickerCategoryPicker.classList.toggle('hidden', !isSticker);
    if (isSticker) {
      const target = getStickerTargetCategory();
      dom.inputNewCategoryName.placeholder = target
        ? `新增「${target.name}」的備註貼紙...`
        : '輸入新備註貼紙...';
    } else {
      dom.inputNewCategoryName.placeholder = '輸入新類別名稱...';
    }
    dom.inputNewCategoryName.maxLength = isSticker ? 20 : 12;
  }

  function renderStickerCategoryPicker() {
    const all = getAllCategoriesFlat();
    const target = getStickerTargetCategory();
    dom.stickerCategoryPicker.innerHTML = all.map((cat) => {
      const isActive = target && cat.id === target.id;
      return `
        <button
          type="button"
          class="sticker-cat-pill ${isActive ? 'active' : ''}"
          data-select-sticker-cat="${escapeHtml(cat.id)}"
          style="--pill-color:${escapeHtml(cat.color)}; --pill-bg:${hexToSoftBg(cat.color)}"
        >
          <span class="sticker-cat-dot" style="background:${escapeHtml(cat.color)}"></span>
          <span>${escapeHtml(cat.name)}</span>
        </button>
      `;
    }).join('');
  }

  function renderEditCategoryList() {
    if (ui.editCatType === 'sticker') {
      renderStickerCategoryPicker();
      syncEditCatTabs();
      const target = getStickerTargetCategory();
      if (!target) {
        dom.editCategoryList.innerHTML = `<p class="empty-sub" style="text-align:center;padding:16px 0;">請先建立類別</p>`;
        return;
      }
      if (!Array.isArray(target.stickers)) target.stickers = [];
      const stickers = target.stickers;
      if (stickers.length === 0) {
        dom.editCategoryList.innerHTML = `<p class="empty-sub" style="text-align:center;padding:16px 0;">「${escapeHtml(target.name)}」尚無備註貼紙，請於下方新增</p>`;
        return;
      }

      dom.editCategoryList.innerHTML = stickers.map((text, idx) => {
        if (ui.renamingStickerIdx === idx) {
          return `
            <div class="manage-row active">
              <input
                type="text"
                class="inline-rename-input"
                id="renameStickerInput"
                value="${escapeHtml(text)}"
                maxlength="20"
              />
              <div class="manage-row-actions">
                <button type="button" class="row-action-btn" data-save-rename-sticker="${idx}">儲存</button>
                <button type="button" class="row-action-btn" data-cancel-rename-sticker="1">取消</button>
              </div>
            </div>
          `;
        }

        return `
          <div class="manage-row">
            <div class="manage-row-main">
              <span class="manage-name">${escapeHtml(text)}</span>
            </div>
            <div class="manage-row-actions">
              <button type="button" class="row-action-btn" data-rename-sticker="${idx}">編輯</button>
              <button type="button" class="row-action-btn danger" data-delete-sticker="${idx}">刪除</button>
            </div>
          </div>
        `;
      }).join('');

      if (ui.renamingStickerIdx !== null) {
        const inp = document.getElementById('renameStickerInput');
        if (inp) {
          inp.focus();
          inp.select();
          inp.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter') {
              ev.preventDefault();
              dom.editCategoryList.querySelector(`[data-save-rename-sticker="${ui.renamingStickerIdx}"]`)?.click();
            }
          });
        }
      }
      return;
    }

    const list = state.categories[ui.editCatType] || [];
    if (list.length === 0) {
      dom.editCategoryList.innerHTML = `<p class="empty-sub" style="text-align:center;padding:16px 0;">尚無類別，請於下方新增</p>`;
      return;
    }

    dom.editCategoryList.innerHTML = list.map((cat) => {
      if (ui.renamingCatId === cat.id) {
        const currentColor = cat.color || '#0D9488';
        const swatchesHtml = CATEGORY_PALETTE.map((hex) => `
          <button
            type="button"
            class="color-swatch-btn ${hex.toUpperCase() === currentColor.toUpperCase() ? 'active' : ''}"
            style="background:${hex}"
            data-pick-edit-color="${hex}"
            aria-label="選擇顏色 ${hex}"
          ></button>
        `).join('');

        return `
          <div class="manage-row active editing-cat">
            <div class="edit-cat-top">
              <label id="renameCatColorWrap" class="color-dot-picker" style="background:${escapeHtml(currentColor)}" title="自訂顏色">
                <input type="color" id="renameCatColor" value="${escapeHtml(currentColor)}" />
              </label>
              <input
                type="text"
                class="inline-rename-input"
                id="renameCatInput"
                value="${escapeHtml(cat.name)}"
                maxlength="12"
              />
              <div class="manage-row-actions">
                <button type="button" class="row-action-btn" data-save-rename-cat="${escapeHtml(cat.id)}">儲存</button>
                <button type="button" class="row-action-btn" data-cancel-rename-cat="1">取消</button>
              </div>
            </div>
            <div class="color-swatches" aria-label="快速色盤">
              ${swatchesHtml}
            </div>
          </div>
        `;
      }

      return `
        <div class="manage-row">
          <div class="manage-row-main">
            <label class="color-dot-picker" style="background:${escapeHtml(cat.color)}" title="點擊更換顏色" aria-label="更換 ${escapeHtml(cat.name)} 顏色">
              <input type="color" value="${escapeHtml(cat.color)}" data-quick-color-cat="${escapeHtml(cat.id)}" />
            </label>
            <span class="manage-name">${escapeHtml(cat.name)}</span>
          </div>
          <div class="manage-row-actions">
            <button type="button" class="row-action-btn" data-rename-cat="${escapeHtml(cat.id)}">編輯</button>
            ${list.length > 1
              ? `<button type="button" class="row-action-btn danger" data-delete-cat="${escapeHtml(cat.id)}">刪除</button>`
              : ''}
          </div>
        </div>
      `;
    }).join('');

    if (ui.renamingCatId) {
      const inp = document.getElementById('renameCatInput');
      if (inp) {
        inp.focus();
        inp.select();
        inp.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            dom.editCategoryList.querySelector(`[data-save-rename-cat="${ui.renamingCatId}"]`)?.click();
          }
        });
      }
      const colorInp = document.getElementById('renameCatColor');
      const colorWrap = document.getElementById('renameCatColorWrap');
      if (colorInp && colorWrap) {
        colorInp.addEventListener('input', () => {
          const val = colorInp.value;
          colorWrap.style.background = val;
          dom.editCategoryList.querySelectorAll('[data-pick-edit-color]').forEach((b) => {
            b.classList.toggle('active', b.dataset.pickEditColor.toUpperCase() === val.toUpperCase());
          });
        });
      }
    }
  }

  function handleAddCategory(e) {
    e.preventDefault();
    const name = dom.inputNewCategoryName.value.trim();
    if (!name) return;

    if (ui.editCatType === 'sticker') {
      const target = getStickerTargetCategory();
      if (!target) return;
      if (!Array.isArray(target.stickers)) target.stickers = [];
      if (target.stickers.includes(name)) {
        showToast(`「${target.name}」已有相同貼紙`);
        return;
      }
      target.stickers.push(name);
      dom.inputNewCategoryName.value = '';
      saveState();
      renderEditCategoryList();
      if (!dom.recordModal.classList.contains('hidden')) {
        renderFormNoteStickers();
      }
      showToast(`已新增「${target.name}」貼紙：${name}`);
      return;
    }

    const list = state.categories[ui.editCatType];
    if (list.some((c) => c.name === name)) {
      showToast('已有相同名稱的類別');
      return;
    }

    const chosenColor = dom.inputNewCategoryColor.value || getNextSuggestedCategoryColor(ui.editCatType);

    list.push({
      id: createId(`cat_${ui.editCatType}`),
      name,
      color: chosenColor,
      stickers: []
    });

    dom.inputNewCategoryName.value = '';
    setNewCategoryColor(getNextSuggestedCategoryColor(ui.editCatType));
    saveState();
    renderEditCategoryList();
    if (!dom.recordModal.classList.contains('hidden')) {
      renderFormCategoryChips();
    }
    renderAll();
    showToast(`已新增類別「${name}」`);
  }

  // --- Month Picker Modal ---
  function openMonthPicker() {
    ui.pickerYear = state.activeYear;
    renderMonthPicker();
    openModal(dom.monthPickerModal);
  }

  function renderMonthPicker() {
    dom.pickerYearLabel.textContent = `${ui.pickerYear} 年`;
    // Detect which months in pickerYear have records in active ledger
    const monthsWithData = new Set();
    const yearPrefix = `${ui.pickerYear}-`;
    for (const r of state.records) {
      if (r.ledgerId === state.activeLedgerId && String(r.dateTime).startsWith(yearPrefix)) {
        const m = parseInt(String(r.dateTime).slice(5, 7), 10);
        if (m >= 1 && m <= 12) monthsWithData.add(m);
      }
    }

    let html = '';
    for (let m = 1; m <= 12; m++) {
      const isActive = ui.pickerYear === state.activeYear && m === state.activeMonth;
      const hasData = monthsWithData.has(m);
      html += `
        <button
          type="button"
          class="month-cell ${isActive ? 'active' : ''} ${hasData ? 'has-data' : ''}"
          data-pick-month="${m}"
        >
          ${m}月
        </button>
      `;
    }
    dom.monthGrid.innerHTML = html;
  }

  // --- Backup Export / Import ---
  function handleExportJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const now = new Date();
    const stamp = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}`;
    a.href = url;
    a.download = `輕記帳備份_${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('已匯出備份檔');
  }

  function handleImportJson(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || ''));
        if (!data || !Array.isArray(data.ledgers) || !Array.isArray(data.records) || !data.categories) {
          throw new Error('格式不符');
        }
        if (!window.confirm('匯入將會取代目前的記帳資料，確定要還原嗎？')) {
          dom.inputImportJson.value = '';
          return;
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        state = loadState();
        ui.selectedChartCatKey = null;
        closeModal(dom.backupModal);
        renderAll();
        showToast('已成功還原備份資料');
      } catch (err) {
        showToast('備份檔格式錯誤，無法匯入');
      } finally {
        dom.inputImportJson.value = '';
      }
    };
    reader.readAsText(file);
  }

  function openInfoModal() {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
      || window.navigator.standalone === true;
    const isOnline = navigator.onLine !== false;
    dom.infoVersion.textContent = APP_VERSION;
    dom.infoEnv.textContent = isStandalone ? 'PWA 主畫面模式' : '瀏覽器模式';
    dom.infoOnline.textContent = isOnline ? '連線中' : '離線模式';
    dom.infoStats.textContent = `${state.ledgers.length} 本記帳本 · ${state.records.length} 筆紀錄`;
    openModal(dom.infoModal);
  }

  async function handleCheckUpdate() {
    if (navigator.onLine === false) {
      showToast('目前為離線模式，請連網後再檢查更新');
      return;
    }
    showToast('正在檢查最新版本...');
    try {
      // Bypass browser & SW caches by fetching app.js with timestamp + no-store
      const res = await fetch(`./app.js?ts=${Date.now()}`, { cache: 'no-store' });
      const text = res.ok ? await res.text() : '';
      const match = text.match(/const\s+APP_VERSION\s*=\s*['"]([^'"]+)['"]/);
      const remoteVersion = match ? match[1] : null;

      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.update().catch(() => {});
        }
      }

      if (remoteVersion && remoteVersion !== APP_VERSION) {
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        showToast(`發現新版本 ${remoteVersion}，正在更新...`);
        setTimeout(() => window.location.reload(), 500);
        return;
      }

      showToast(`目前已是最新版本 (${APP_VERSION})`);
    } catch (_) {
      showToast('檢查更新失敗，請稍後再試');
    }
  }

  // --- Modal Helpers ---
  function openModal(el) {
    el.classList.remove('hidden');
  }

  function closeModal(el) {
    el.classList.add('hidden');
    if (el === dom.recordModal) {
      closeAmountKeypad();
    }
  }

  // --- Event Binding ---
  function bindEvents() {
    // Header buttons
    dom.btnLedgerSwitch.addEventListener('click', openLedgerModal);
    dom.btnManageCategories.addEventListener('click', () => openCategoryModal('expense'));
    dom.btnBackupModal.addEventListener('click', () => openModal(dom.backupModal));
    dom.btnInfoModal.addEventListener('click', openInfoModal);

    // Month navigation
    dom.btnPrevMonth.addEventListener('click', () => {
      if (state.activeMonth === 1) {
        state.activeMonth = 12;
        state.activeYear -= 1;
      } else {
        state.activeMonth -= 1;
      }
      ui.selectedChartCatKey = null;
      saveState();
      renderAll();
    });

    dom.btnNextMonth.addEventListener('click', () => {
      if (state.activeMonth === 12) {
        state.activeMonth = 1;
        state.activeYear += 1;
      } else {
        state.activeMonth += 1;
      }
      ui.selectedChartCatKey = null;
      saveState();
      renderAll();
    });

    dom.btnMonthPicker.addEventListener('click', openMonthPicker);

    // Month picker modal events
    dom.btnPickerPrevYear.addEventListener('click', () => {
      ui.pickerYear -= 1;
      renderMonthPicker();
    });
    dom.btnPickerNextYear.addEventListener('click', () => {
      ui.pickerYear += 1;
      renderMonthPicker();
    });
    dom.monthGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-month]');
      if (!btn) return;
      state.activeYear = ui.pickerYear;
      state.activeMonth = Number(btn.dataset.pickMonth);
      ui.selectedChartCatKey = null;
      saveState();
      closeModal(dom.monthPickerModal);
      renderAll();
    });
    dom.btnJumpToday.addEventListener('click', () => {
      const now = new Date();
      state.activeYear = now.getFullYear();
      state.activeMonth = now.getMonth() + 1;
      ui.selectedChartCatKey = null;
      saveState();
      closeModal(dom.monthPickerModal);
      renderAll();
    });

    // Bottom navigation tabs
    document.querySelectorAll('.nav-item[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.activeTab = btn.dataset.tab;
        document.querySelectorAll('.nav-item[data-tab]').forEach((b) => {
          b.classList.toggle('active', b.dataset.tab === ui.activeTab);
        });
        dom.viewList.classList.toggle('active', ui.activeTab === 'list');
        dom.viewChart.classList.toggle('active', ui.activeTab === 'chart');
        if (ui.activeTab === 'chart') renderChartView();
      });
    });

    // FAB add record
    dom.btnAddRecord.addEventListener('click', () => openRecordModal(null));

    // List filters
    document.querySelectorAll('.filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.listFilter = btn.dataset.filter;
        document.querySelectorAll('.filter-pill').forEach((b) => {
          b.classList.toggle('active', b.dataset.filter === ui.listFilter);
        });
        renderListView();
      });
    });

    // Day collapse & record click delegation
    dom.dayGroupsContainer.addEventListener('click', (e) => {
      const dayHeader = e.target.closest('[data-toggle-day]');
      if (dayHeader) {
        const key = dayHeader.dataset.toggleDay;
        if (ui.collapsedDays.has(key)) ui.collapsedDays.delete(key);
        else ui.collapsedDays.add(key);
        renderListView();
        return;
      }

      const recBtn = e.target.closest('[data-record-id]');
      if (recBtn) {
        openRecordModal(recBtn.dataset.recordId);
      }
    });

    // Chart controls
    document.querySelectorAll('[data-chart-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.chartType = btn.dataset.chartType;
        ui.selectedChartCatKey = null;
        document.querySelectorAll('[data-chart-type]').forEach((b) => {
          b.classList.toggle('active', b.dataset.chartType === ui.chartType);
        });
        renderChartView();
      });
    });

    dom.btnMultiMode.addEventListener('click', () => {
      ui.chartMultiMode = ui.chartMultiMode === 'split' ? 'full' : 'split';
      renderChartView();
    });

    const handleChartHighlight = (e) => {
      const target = e.target.closest('[data-chart-key]');
      if (!target) return;
      const key = target.dataset.chartKey;
      ui.selectedChartCatKey = ui.selectedChartCatKey === key ? null : key;
      renderChartView();
    };
    dom.donutSvg.addEventListener('click', handleChartHighlight);
    dom.chartBreakdownList.addEventListener('click', (e) => {
      const recBtn = e.target.closest('[data-record-id]');
      if (recBtn) {
        openRecordModal(recBtn.dataset.recordId);
        return;
      }
      handleChartHighlight(e);
    });

    // Record Form events
    dom.amountInputWrap.addEventListener('click', () => {
      openAmountKeypad();
    });

    dom.inputAmount.addEventListener('focus', (e) => {
      e.target.blur();
      openAmountKeypad();
    });

    dom.amountKeypad.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-kp]');
      if (!btn) return;
      handleAmountKey(btn.dataset.kp);
    });

    // Support physical keyboard input while custom keypad is open
    document.addEventListener('keydown', (e) => {
      if (dom.recordModal.classList.contains('hidden')) return;
      if (dom.amountKeypad.classList.contains('hidden')) return;
      if (document.activeElement === dom.inputNote || document.activeElement === dom.inputDateTime) return;

      if (/^[0-9]$/.test(e.key) || e.key === '.') {
        e.preventDefault();
        handleAmountKey(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleAmountKey('backspace');
      } else if (e.key === 'Delete') {
        e.preventDefault();
        handleAmountKey('clear');
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleAmountKey('confirm');
      }
    });

    document.querySelectorAll('.type-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeAmountKeypad();
        const nextType = btn.dataset.type;
        if (nextType === ui.formType) return;
        ui.formType = nextType;
        ui.formSelectedCatIds = [];
        dom.formErrorMsg.classList.add('hidden');
        syncFormTypeUI();
        renderFormCategoryChips();
        renderFormNoteStickers();
      });
    });

    dom.inputDateTime.addEventListener('focus', closeAmountKeypad);

    dom.btnSetNow.addEventListener('click', () => {
      closeAmountKeypad();
      dom.inputDateTime.value = getLocalDateTimeValue(new Date());
    });

    dom.btnEditCatFromForm.addEventListener('click', () => {
      closeAmountKeypad();
      openCategoryModal(ui.formType);
    });

    dom.btnEditStickersFromForm.addEventListener('click', () => {
      closeAmountKeypad();
      const selectedCat = getSelectedFormCategory();
      const fallbackId = (state.categories[ui.formType] || [])[0]?.id || null;
      openCategoryModal('sticker', selectedCat ? selectedCat.id : fallbackId);
    });

    dom.noteStickersContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-note-sticker]');
      if (!btn) return;
      closeAmountKeypad();
      const sticker = btn.dataset.noteSticker;
      const current = dom.inputNote.value.trim();
      const selectedCat = getSelectedFormCategory();
      const stickers = Array.isArray(selectedCat?.stickers) ? selectedCat.stickers : [];

      if (!current) {
        dom.inputNote.value = sticker;
      } else if (current === sticker) {
        dom.inputNote.value = '';
      } else if (stickers.includes(current)) {
        dom.inputNote.value = sticker;
      } else {
        const tokens = current.split(/\s+/);
        if (tokens.includes(sticker)) {
          dom.inputNote.value = tokens.filter((t) => t !== sticker).join(' ');
        } else {
          dom.inputNote.value = `${current} ${sticker}`;
        }
      }
      renderFormNoteStickers();
    });

    dom.inputNote.addEventListener('focus', closeAmountKeypad);

    dom.inputNote.addEventListener('input', () => {
      renderFormNoteStickers();
    });

    dom.categoryChipsContainer.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-chip-id]');
      if (!chip) return;
      closeAmountKeypad();
      const id = chip.dataset.chipId;
      ui.formSelectedCatIds = [id];
      dom.formErrorMsg.classList.add('hidden');
      renderFormCategoryChips();
      renderFormNoteStickers();
    });

    dom.recordForm.addEventListener('submit', handleRecordSubmit);
    dom.btnDeleteRecord.addEventListener('click', handleDeleteRecord);

    // Ledger Modal events
    dom.inputNewLedgerColor.addEventListener('input', () => {
      dom.newLedgerColorWrap.style.background = dom.inputNewLedgerColor.value;
    });

    dom.addLedgerForm.addEventListener('submit', handleAddLedger);

    // Quick theme color change on existing ledger dot
    dom.ledgerListContainer.addEventListener('input', (e) => {
      const colorInput = e.target.closest('[data-quick-color-ledger]');
      if (!colorInput || !colorInput.parentElement) return;
      colorInput.parentElement.style.background = colorInput.value;
      if (colorInput.dataset.quickColorLedger === state.activeLedgerId) {
        applyLedgerTheme(colorInput.value);
      }
    });

    dom.ledgerListContainer.addEventListener('change', (e) => {
      const colorInput = e.target.closest('[data-quick-color-ledger]');
      if (!colorInput) return;
      const id = colorInput.dataset.quickColorLedger;
      const ledger = state.ledgers.find((l) => l.id === id);
      if (!ledger) return;
      ledger.color = colorInput.value;
      saveState();
      renderLedgerList();
      renderAll();
    });

    dom.ledgerListContainer.addEventListener('click', (e) => {
      const swatchBtn = e.target.closest('[data-pick-ledger-color]');
      if (swatchBtn) {
        const hex = swatchBtn.dataset.pickLedgerColor;
        const colorInp = document.getElementById('renameLedgerColor');
        const colorWrap = document.getElementById('renameLedgerColorWrap');
        if (colorInp) colorInp.value = hex;
        if (colorWrap) colorWrap.style.background = hex;
        dom.ledgerListContainer.querySelectorAll('[data-pick-ledger-color]').forEach((b) => {
          b.classList.toggle('active', b === swatchBtn);
        });
        return;
      }

      const selectBtn = e.target.closest('[data-select-ledger]');
      if (selectBtn) {
        state.activeLedgerId = selectBtn.dataset.selectLedger;
        ui.selectedChartCatKey = null;
        saveState();
        closeModal(dom.ledgerModal);
        renderAll();
        return;
      }

      const renameBtn = e.target.closest('[data-rename-ledger]');
      if (renameBtn) {
        ui.renamingLedgerId = renameBtn.dataset.renameLedger;
        renderLedgerList();
        return;
      }

      const saveRenameBtn = e.target.closest('[data-save-rename-ledger]');
      if (saveRenameBtn) {
        const id = saveRenameBtn.dataset.saveRenameLedger;
        const inp = document.getElementById('renameLedgerInput');
        const colorInp = document.getElementById('renameLedgerColor');
        const newName = inp?.value.trim();
        const newColor = colorInp?.value;
        if (newName) {
          const ledger = state.ledgers.find((l) => l.id === id);
          if (ledger) {
            ledger.name = newName;
            if (newColor) ledger.color = newColor;
          }
          saveState();
          renderAll();
        }
        ui.renamingLedgerId = null;
        renderLedgerList();
        return;
      }

      if (e.target.closest('[data-cancel-rename-ledger]')) {
        ui.renamingLedgerId = null;
        renderLedgerList();
        return;
      }

      const deleteBtn = e.target.closest('[data-delete-ledger]');
      if (deleteBtn) {
        const id = deleteBtn.dataset.deleteLedger;
        const ledger = state.ledgers.find((l) => l.id === id);
        if (!ledger || state.ledgers.length <= 1) return;
        const count = state.records.filter((r) => r.ledgerId === id).length;
        const msg = count > 0
          ? `確定要刪除「${ledger.name}」嗎？此帳本內的 ${count} 筆紀錄也會一併刪除。`
          : `確定要刪除「${ledger.name}」嗎？`;
        if (!window.confirm(msg)) return;

        state.ledgers = state.ledgers.filter((l) => l.id !== id);
        state.records = state.records.filter((r) => r.ledgerId !== id);
        if (state.activeLedgerId === id) {
          state.activeLedgerId = state.ledgers[0].id;
        }
        saveState();
        renderLedgerList();
        renderAll();
        showToast(`已刪除「${ledger.name}」`);
      }
    });

    // Category & Sticker Modal events
    document.querySelectorAll('[data-edit-cat-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.editCatType = btn.dataset.editCatType;
        ui.renamingCatId = null;
        ui.renamingStickerIdx = null;
        syncEditCatTabs();
        renderEditCategoryList();
        if (ui.editCatType !== 'sticker') {
          setNewCategoryColor(getNextSuggestedCategoryColor(ui.editCatType));
        }
      });
    });

    dom.inputNewCategoryColor.addEventListener('input', () => {
      dom.newCategoryColorWrap.style.background = dom.inputNewCategoryColor.value;
    });

    dom.stickerCategoryPicker.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-select-sticker-cat]');
      if (!btn) return;
      ui.stickerTargetCatId = btn.dataset.selectStickerCat;
      ui.renamingStickerIdx = null;
      renderEditCategoryList();
    });

    dom.addCategoryForm.addEventListener('submit', handleAddCategory);

    // Quick color change on existing category dot (live preview on input, save on change)
    dom.editCategoryList.addEventListener('input', (e) => {
      const colorInput = e.target.closest('[data-quick-color-cat]');
      if (!colorInput || !colorInput.parentElement) return;
      colorInput.parentElement.style.background = colorInput.value;
    });

    dom.editCategoryList.addEventListener('change', (e) => {
      const colorInput = e.target.closest('[data-quick-color-cat]');
      if (!colorInput) return;
      const id = colorInput.dataset.quickColorCat;
      const cat = (state.categories[ui.editCatType] || []).find((c) => c.id === id);
      if (!cat) return;
      cat.color = colorInput.value;
      saveState();
      renderEditCategoryList();
      if (!dom.recordModal.classList.contains('hidden')) {
        renderFormCategoryChips();
      }
      renderAll();
    });

    dom.editCategoryList.addEventListener('click', (e) => {
      // Sticker management actions
      const renameStickerBtn = e.target.closest('[data-rename-sticker]');
      if (renameStickerBtn) {
        ui.renamingStickerIdx = Number(renameStickerBtn.dataset.renameSticker);
        renderEditCategoryList();
        return;
      }

      const saveStickerBtn = e.target.closest('[data-save-rename-sticker]');
      if (saveStickerBtn) {
        const target = getStickerTargetCategory();
        if (!target || !Array.isArray(target.stickers)) return;
        const idx = Number(saveStickerBtn.dataset.saveRenameSticker);
        const inp = document.getElementById('renameStickerInput');
        const newText = inp?.value.trim();
        if (newText && !target.stickers.some((s, i) => i !== idx && s === newText)) {
          target.stickers[idx] = newText;
          saveState();
          if (!dom.recordModal.classList.contains('hidden')) {
            renderFormNoteStickers();
          }
        } else if (newText) {
          showToast(`「${target.name}」已有相同貼紙`);
        }
        ui.renamingStickerIdx = null;
        renderEditCategoryList();
        return;
      }

      if (e.target.closest('[data-cancel-rename-sticker]')) {
        ui.renamingStickerIdx = null;
        renderEditCategoryList();
        return;
      }

      const delStickerBtn = e.target.closest('[data-delete-sticker]');
      if (delStickerBtn) {
        const target = getStickerTargetCategory();
        if (!target || !Array.isArray(target.stickers)) return;
        const idx = Number(delStickerBtn.dataset.deleteSticker);
        const targetText = target.stickers[idx];
        if (targetText === undefined) return;
        target.stickers.splice(idx, 1);
        saveState();
        renderEditCategoryList();
        if (!dom.recordModal.classList.contains('hidden')) {
          renderFormNoteStickers();
        }
        showToast(`已刪除貼紙「${targetText}」`);
        return;
      }

      const swatchBtn = e.target.closest('[data-pick-edit-color]');
      if (swatchBtn) {
        const hex = swatchBtn.dataset.pickEditColor;
        const colorInp = document.getElementById('renameCatColor');
        const colorWrap = document.getElementById('renameCatColorWrap');
        if (colorInp) colorInp.value = hex;
        if (colorWrap) colorWrap.style.background = hex;
        dom.editCategoryList.querySelectorAll('[data-pick-edit-color]').forEach((b) => {
          b.classList.toggle('active', b === swatchBtn);
        });
        return;
      }

      const renameBtn = e.target.closest('[data-rename-cat]');
      if (renameBtn) {
        ui.renamingCatId = renameBtn.dataset.renameCat;
        renderEditCategoryList();
        return;
      }

      const saveBtn = e.target.closest('[data-save-rename-cat]');
      if (saveBtn) {
        const id = saveBtn.dataset.saveRenameCat;
        const inp = document.getElementById('renameCatInput');
        const colorInp = document.getElementById('renameCatColor');
        const newName = inp?.value.trim();
        const newColor = colorInp?.value;
        const list = state.categories[ui.editCatType];
        if (newName && !list.some((c) => c.id !== id && c.name === newName)) {
          const cat = list.find((c) => c.id === id);
          if (cat) {
            cat.name = newName;
            if (newColor) cat.color = newColor;
          }
          saveState();
          if (!dom.recordModal.classList.contains('hidden')) {
            renderFormCategoryChips();
            renderFormNoteStickers();
          }
          renderAll();
        } else if (newName) {
          showToast('已有相同名稱的類別');
        }
        ui.renamingCatId = null;
        renderEditCategoryList();
        return;
      }

      if (e.target.closest('[data-cancel-rename-cat]')) {
        ui.renamingCatId = null;
        renderEditCategoryList();
        return;
      }

      const delBtn = e.target.closest('[data-delete-cat]');
      if (delBtn) {
        const id = delBtn.dataset.deleteCat;
        const list = state.categories[ui.editCatType];
        if (list.length <= 1) return;
        const cat = list.find((c) => c.id === id);
        if (!cat) return;
        if (!window.confirm(`確定要刪除類別「${cat.name}」嗎？（既有紀錄仍會保留原名稱）`)) return;
        state.categories[ui.editCatType] = list.filter((c) => c.id !== id);
        ui.formSelectedCatIds = ui.formSelectedCatIds.filter((cid) => cid !== id);
        saveState();
        renderEditCategoryList();
        if (!dom.recordModal.classList.contains('hidden')) {
          renderFormCategoryChips();
          renderFormNoteStickers();
        }
        renderAll();
        showToast(`已刪除類別「${cat.name}」`);
      }
    });

    // Backup & Info events
    dom.btnExportJson.addEventListener('click', handleExportJson);
    dom.inputImportJson.addEventListener('change', handleImportJson);
    dom.btnCheckUpdate.addEventListener('click', handleCheckUpdate);

    // Close modal buttons & backdrop click
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const modal = document.getElementById(btn.dataset.closeModal);
        if (modal) closeModal(modal);
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal(backdrop);
      });
    });

    // Escape key closes topmost open modal
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const openModals = Array.from(document.querySelectorAll('.modal-backdrop:not(.hidden)'));
      if (openModals.length > 0) {
        closeModal(openModals[openModals.length - 1]);
      }
    });
  }

  // --- Offline & PWA Support ---
  function initOfflineSupport() {
    const syncOnlineStatus = () => {
      if (!dom.btnOfflineStatus) return;
      const isOnline = navigator.onLine !== false;
      dom.btnOfflineStatus.classList.toggle('online-btn', isOnline);
      dom.btnOfflineStatus.classList.toggle('offline-btn', !isOnline);
      if (dom.iconOnline) dom.iconOnline.classList.toggle('hidden', !isOnline);
      if (dom.iconOffline) dom.iconOffline.classList.toggle('hidden', isOnline);
      const label = isOnline ? '目前連線中' : '目前為離線模式';
      dom.btnOfflineStatus.title = label;
      dom.btnOfflineStatus.setAttribute('aria-label', label);
    };

    if (dom.btnOfflineStatus) {
      dom.btnOfflineStatus.addEventListener('click', () => {
        const isOnline = navigator.onLine !== false;
        showToast(
          isOnline
            ? '目前連線中，資料皆自動儲存在本機'
            : '目前為離線模式，記帳資料會安全儲存在本機'
        );
      });
    }

    window.addEventListener('online', () => {
      syncOnlineStatus();
      showToast('已恢復網路連線');
    });
    window.addEventListener('offline', () => {
      syncOnlineStatus();
      showToast('已進入離線模式，仍可正常記帳');
    });
    syncOnlineStatus();

    // Register Service Worker for offline caching (requires http/https)
    if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('./sw.js', { scope: './', updateViaCache: 'none' })
          .catch((err) => {
            console.warn('Service Worker registration failed:', err);
          });
      });
    }

    // Ask browser for persistent storage so mobile OS won't evict localStorage
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      navigator.storage.persist().catch(() => {});
    }
  }

  // Prevent mobile two-finger pinch zoom & unintended page movement
  function initMobileGestureGuard() {
    const blockGesture = (e) => e.preventDefault();
    document.addEventListener('gesturestart', blockGesture, { passive: false });
    document.addEventListener('gesturechange', blockGesture, { passive: false });
    document.addEventListener('gestureend', blockGesture, { passive: false });

    const blockMultiTouch = (e) => {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
      }
    };
    document.addEventListener('touchstart', blockMultiTouch, { passive: false });
    document.addEventListener('touchmove', blockMultiTouch, { passive: false });
  }

  // Init
  bindEvents();
  renderAll();
  initOfflineSupport();
  initMobileGestureGuard();
})();
