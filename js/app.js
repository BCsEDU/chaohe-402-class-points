(function () {
  const TOTAL_STUDENTS = 28;
  const STORAGE_CURRENT_KEY = 'class_points_current_v1';
  const STORAGE_HISTORY_KEY = 'class_points_history_v1';
  const STORAGE_THEME_KEY = 'class_points_theme_v1';
  const MAX_UNDO = 120;
  const PICKER_SKIP_TOKENS = new Set(['9350b2d8']);

  function pickerSeatToken(seat) {
    const str = 'chaohe-picker-v1:' + String(seat);
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  function getEligiblePickerSeats() {
    const seats = [];
    for (let i = 1; i <= TOTAL_STUDENTS; i += 1) {
      if (!PICKER_SKIP_TOKENS.has(pickerSeatToken(i))) {
        seats.push(i);
      }
    }
    return seats;
  }

  function pickRandomInt(max) {
    if (
      window.crypto &&
      typeof window.crypto.getRandomValues === 'function' &&
      max > 0
    ) {
      const buf = new Uint32Array(1);
      window.crypto.getRandomValues(buf);
      return buf[0] % max;
    }
    return Math.floor(Math.random() * max);
  }

  function createEmptyScores() {
    const scores = {};
    for (let i = 1; i <= TOTAL_STUDENTS; i += 1) {
      scores[String(i)] = 0;
    }
    return scores;
  }

  function normalizeScores(raw) {
    const clean = createEmptyScores();
    if (raw && typeof raw === 'object') {
      for (let i = 1; i <= TOTAL_STUDENTS; i += 1) {
        const val = Number(raw[String(i)]);
        clean[String(i)] =
          Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
      }
    }
    return clean;
  }

  function loadCurrentSession() {
    try {
      const raw = localStorage.getItem(STORAGE_CURRENT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.scores) {
          return {
            sessionStartISO: parsed.sessionStartISO || new Date().toISOString(),
            scores: normalizeScores(parsed.scores),
            undoStack: Array.isArray(parsed.undoStack)
              ? parsed.undoStack.slice(-MAX_UNDO)
              : [],
          };
        }
      }
    } catch (err) {}
    return {
      sessionStartISO: new Date().toISOString(),
      scores: createEmptyScores(),
      undoStack: [],
    };
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch (err) {}
    return [];
  }

  function computeStats(scores) {
    let totalPoints = 0;
    let scoredCount = 0;
    let maxScore = 0;
    const mvpSeats = [];

    for (let i = 1; i <= TOTAL_STUDENTS; i += 1) {
      const pts = scores[String(i)] || 0;
      totalPoints += pts;
      if (pts > 0) {
        scoredCount += 1;
        if (pts > maxScore) {
          maxScore = pts;
          mvpSeats.length = 0;
          mvpSeats.push(i);
        } else if (pts === maxScore) {
          mvpSeats.push(i);
        }
      }
    }

    return {
      totalPoints: totalPoints,
      scoredCount: scoredCount,
      maxScore: maxScore,
      mvpSeats: mvpSeats,
    };
  }

  function escapeHtml(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatMvpLabel(stats) {
    if (stats.maxScore <= 0 || stats.mvpSeats.length === 0) {
      return '—';
    }
    const seatsText = stats.mvpSeats
      .slice(0, 4)
      .map(function (s) {
        return s + '號';
      })
      .join('、');
    const suffix = stats.mvpSeats.length > 4 ? ' 等' : '';
    return seatsText + suffix + '（' + stats.maxScore + '分）';
  }

  // DOM 參照
  const dom = {
    sessionStartTime: document.getElementById('session-start-time'),
    summaryTotalPoints: document.getElementById('summary-total-points'),
    summaryScoredCount: document.getElementById('summary-scored-count'),
    studentGrid: document.getElementById('student-grid'),
    toastContainer: document.getElementById('toast-container'),

    btnUndo: document.getElementById('btn-undo'),
    btnClassPlus1: document.getElementById('btn-class-plus1'),
    btnHistory: document.getElementById('btn-history'),
    btnSound: document.getElementById('btn-sound'),
    btnTheme: document.getElementById('btn-theme'),
    btnResetSession: document.getElementById('btn-reset-session'),
    btnPicker: document.getElementById('btn-picker'),
    btnEndClass: document.getElementById('btn-end-class'),

    // 下課結算 Modal
    settlementModal: document.getElementById('settlement-modal'),
    btnSettlementClose: document.getElementById('btn-settlement-close'),
    settleTimeRange: document.getElementById('settle-time-range'),
    subjectChips: document.getElementById('subject-chips'),
    inputSessionLabel: document.getElementById('input-session-label'),
    settleScoredCount: document.getElementById('settle-scored-count'),
    settleTotalPoints: document.getElementById('settle-total-points'),
    settleMvp: document.getElementById('settle-mvp'),
    btnSettleViewRank: document.getElementById('btn-settle-view-rank'),
    btnSettleViewSeat: document.getElementById('btn-settle-view-seat'),
    settleList: document.getElementById('settle-list'),
    btnSettleCopy: document.getElementById('btn-settle-copy'),
    btnSettleCsv: document.getElementById('btn-settle-csv'),
    btnSettleBack: document.getElementById('btn-settle-back'),
    btnSettleSave: document.getElementById('btn-settle-save'),

    // 歷史紀錄 Modal
    historyModal: document.getElementById('history-modal'),
    btnHistoryClose: document.getElementById('btn-history-close'),
    btnTabSessions: document.getElementById('btn-tab-sessions'),
    btnTabDaily: document.getElementById('btn-tab-daily'),
    panelHistorySessions: document.getElementById('panel-history-sessions'),
    panelHistoryDaily: document.getElementById('panel-history-daily'),
    historyCountText: document.getElementById('history-count-text'),
    btnClearHistory: document.getElementById('btn-clear-history'),
    historySessionsList: document.getElementById('history-sessions-list'),
    dailyDateLabel: document.getElementById('daily-date-label'),
    chkIncludeCurrent: document.getElementById('chk-include-current'),
    btnDailyViewRank: document.getElementById('btn-daily-view-rank'),
    btnDailyViewSeat: document.getElementById('btn-daily-view-seat'),
    btnDailyCopy: document.getElementById('btn-daily-copy'),
    btnDailyCsv: document.getElementById('btn-daily-csv'),
    dailySummaryStats: document.getElementById('daily-summary-stats'),
    dailyScoreList: document.getElementById('daily-score-list'),

    // 大字計時器 Modal
    timerFsModal: document.getElementById('timer-fullscreen-modal'),
    btnTimerExpand: document.getElementById('btn-timer-expand'),
    btnTimerFsClose: document.getElementById('btn-timer-fs-close'),

    // 號碼抽選器 Modal
    pickerModal: document.getElementById('picker-modal'),
    btnPickerClose: document.getElementById('btn-picker-close'),
    pickerStage: document.getElementById('picker-stage'),
    pickerNumber: document.getElementById('picker-number'),
    pickerUnit: document.getElementById('picker-unit'),
    pickerStatusText: document.getElementById('picker-status-text'),
    btnPickerDraw: document.getElementById('btn-picker-draw'),
    btnPickerBonus: document.getElementById('btn-picker-bonus'),
    chkPickerUnique: document.getElementById('chk-picker-unique'),
    pickerRoundCount: document.getElementById('picker-round-count'),
    btnPickerReset: document.getElementById('btn-picker-reset'),
    pickerHistoryChips: document.getElementById('picker-history-chips'),

    // 防呆確認 Modal
    confirmModal: document.getElementById('confirm-modal'),
    confirmModalTitle: document.getElementById('confirm-modal-title'),
    confirmModalDesc: document.getElementById('confirm-modal-desc'),
    btnConfirmCancel: document.getElementById('btn-confirm-cancel'),
    btnConfirmOk: document.getElementById('btn-confirm-ok'),
  };

  let currentSession = loadCurrentSession();
  let historyRecords = loadHistory();
  let settleViewMode = 'rank'; // 'rank' | 'seat'
  let dailyViewMode = 'rank'; // 'rank' | 'seat'
  let pendingSettlementEndISO = null;
  let expandedHistoryIds = new Set();
  let pendingConfirmAction = null;
  const cardRefs = {};
  const pickerState = {
    drawnSeats: [],
    lastPicked: null,
    isRolling: false,
    animTimerId: null,
  };

  function saveCurrentSession() {
    try {
      localStorage.setItem(
        STORAGE_CURRENT_KEY,
        JSON.stringify(currentSession)
      );
    } catch (err) {}
  }

  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(historyRecords));
    } catch (err) {}
  }

  function showToast(message) {
    if (!dom.toastContainer) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    dom.toastContainer.appendChild(el);
    window.setTimeout(function () {
      if (el.parentNode) {
        el.parentNode.removeChild(el);
      }
    }, 2400);
  }

  // 主題設定
  function applyTheme(theme) {
    const isDark = theme === 'dark';
    document.documentElement.setAttribute(
      'data-theme',
      isDark ? 'dark' : 'light'
    );
    if (dom.btnTheme) {
      dom.btnTheme.textContent = isDark ? '淺色' : '深色';
      dom.btnTheme.title = '切換深淺色主題';
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, isDark ? 'dark' : 'light');
    } catch (err) {}
  }

  function initTheme() {
    let saved = 'light';
    try {
      saved = localStorage.getItem(STORAGE_THEME_KEY) || 'light';
    } catch (err) {}
    applyTheme(saved);
  }

  function syncSoundButton() {
    if (!dom.btnSound || !window.SoundFX) return;
    const muted = window.SoundFX.isMuted();
    dom.btnSound.textContent = muted ? '靜音' : '音效開';
    dom.btnSound.title = '切換提示音效';
    dom.btnSound.setAttribute('aria-pressed', String(!muted));
  }

  function getTierClass(score) {
    if (score >= 5) return 'tier-3';
    if (score >= 3) return 'tier-2';
    if (score >= 1) return 'tier-1';
    return '';
  }

  function spawnDeltaFloat(cardEl, delta) {
    const badge = document.createElement('span');
    badge.className =
      'float-delta ' + (delta > 0 ? 'is-plus' : 'is-minus');
    badge.textContent = delta > 0 ? '+' + delta : String(delta);
    cardEl.appendChild(badge);
    window.setTimeout(function () {
      if (badge.parentNode) {
        badge.parentNode.removeChild(badge);
      }
    }, 660);
  }

  function updateCardUI(seat, animateDelta) {
    const ref = cardRefs[seat];
    if (!ref) return;
    const score = currentSession.scores[String(seat)] || 0;

    ref.card.classList.remove('tier-1', 'tier-2', 'tier-3', 'has-score');
    const tierClass = getTierClass(score);
    if (tierClass) {
      ref.card.classList.add(tierClass);
    }
    if (score > 0) {
      ref.card.classList.add('has-score');
    }

    if (score >= 5) {
      ref.scoreEl.innerHTML =
        '<span class="seat-star" aria-hidden="true">★</span> ' +
        score +
        ' 分';
    } else {
      ref.scoreEl.textContent = score + ' 分';
    }

    ref.subBtn.disabled = score <= 0;
    ref.card.setAttribute(
      'aria-label',
      seat + ' 號，目前 ' + score + ' 分，點擊加 1 分'
    );

    if (animateDelta) {
      ref.card.classList.remove('pop-anim');
      void ref.card.offsetWidth;
      ref.card.classList.add('pop-anim');
      spawnDeltaFloat(ref.card, animateDelta);
    }
  }

  function updateHeaderSummary() {
    const stats = computeStats(currentSession.scores);
    if (dom.summaryTotalPoints) {
      dom.summaryTotalPoints.textContent = String(stats.totalPoints);
    }
    if (dom.summaryScoredCount) {
      dom.summaryScoredCount.textContent =
        stats.scoredCount + ' / ' + TOTAL_STUDENTS;
    }
    if (dom.sessionStartTime && window.TaipeiTime) {
      dom.sessionStartTime.textContent =
        '開始 ' + window.TaipeiTime.formatTimeHM(currentSession.sessionStartISO);
    }
    if (dom.btnUndo) {
      dom.btnUndo.disabled = currentSession.undoStack.length === 0;
    }
  }

  function renderAllCards() {
    for (let i = 1; i <= TOTAL_STUDENTS; i += 1) {
      updateCardUI(i, 0);
    }
    updateHeaderSummary();
  }

  function changeSeatScore(seat, delta, recordUndo) {
    const key = String(seat);
    const prev = currentSession.scores[key] || 0;
    const next = Math.max(0, prev + delta);
    const actualDelta = next - prev;
    if (actualDelta === 0) return;

    currentSession.scores[key] = next;
    if (recordUndo !== false) {
      currentSession.undoStack.push({
        type: 'seat',
        seat: seat,
        delta: actualDelta,
      });
      if (currentSession.undoStack.length > MAX_UNDO) {
        currentSession.undoStack.shift();
      }
    }

    saveCurrentSession();
    updateCardUI(seat, actualDelta);
    updateHeaderSummary();

    if (window.SoundFX) {
      if (actualDelta > 0) {
        window.SoundFX.playAdd(next);
      } else {
        window.SoundFX.playSub();
      }
    }
  }

  function giveClassBonus() {
    for (let i = 1; i <= TOTAL_STUDENTS; i += 1) {
      const key = String(i);
      currentSession.scores[key] = (currentSession.scores[key] || 0) + 1;
      updateCardUI(i, 1);
    }
    currentSession.undoStack.push({ type: 'class_plus1' });
    if (currentSession.undoStack.length > MAX_UNDO) {
      currentSession.undoStack.shift();
    }
    saveCurrentSession();
    updateHeaderSummary();
    if (window.SoundFX) {
      window.SoundFX.playClassBonus();
    }
    showToast('全班 1～28 號各加 1 分');
  }

  function undoLastAction() {
    if (currentSession.undoStack.length === 0) return;
    const action = currentSession.undoStack.pop();
    if (action.type === 'seat') {
      const key = String(action.seat);
      const curr = currentSession.scores[key] || 0;
      currentSession.scores[key] = Math.max(0, curr - action.delta);
      updateCardUI(action.seat, -action.delta);
      showToast(
        '已復原 ' +
          action.seat +
          ' 號（' +
          (action.delta > 0 ? '-1' : '+1') +
          '）'
      );
    } else if (action.type === 'class_plus1') {
      for (let i = 1; i <= TOTAL_STUDENTS; i += 1) {
        const key = String(i);
        currentSession.scores[key] = Math.max(
          0,
          (currentSession.scores[key] || 0) - 1
        );
        updateCardUI(i, -1);
      }
      showToast('已復原「全班 +1」');
    } else if (action.type === 'reset_session') {
      currentSession.scores = normalizeScores(action.prevScores);
      if (action.prevStartISO) {
        currentSession.sessionStartISO = action.prevStartISO;
      }
      saveCurrentSession();
      renderAllCards();
      showToast('已復原本堂歸零，分數已救回！');
      if (window.SoundFX) {
        window.SoundFX.playClassBonus();
      }
      return;
    }
    saveCurrentSession();
    updateHeaderSummary();
    if (window.SoundFX) {
      window.SoundFX.playSub();
    }
  }

  function buildStudentGrid() {
    if (!dom.studentGrid) return;
    dom.studentGrid.innerHTML = '';
    for (let i = 1; i <= TOTAL_STUDENTS; i += 1) {
      const card = document.createElement('div');
      card.className = 'seat-card';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('data-seat', String(i));

      const subBtn = document.createElement('button');
      subBtn.type = 'button';
      subBtn.className = 'btn-sub';
      subBtn.textContent = '−';
      subBtn.setAttribute('aria-label', i + ' 號減 1 分');

      const numWrap = document.createElement('div');
      numWrap.className = 'seat-num';
      numWrap.innerHTML = i + '<span class="seat-unit">號</span>';

      const scoreEl = document.createElement('div');
      scoreEl.className = 'seat-score-pill';
      scoreEl.textContent = '0 分';

      card.appendChild(subBtn);
      card.appendChild(numWrap);
      card.appendChild(scoreEl);

      (function (seatNo) {
        card.addEventListener('click', function () {
          changeSeatScore(seatNo, 1, true);
        });
        card.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            changeSeatScore(seatNo, 1, true);
          }
        });
        card.addEventListener('contextmenu', function (e) {
          e.preventDefault();
          changeSeatScore(seatNo, -1, true);
        });
        subBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          changeSeatScore(seatNo, -1, true);
        });
      })(i);

      cardRefs[i] = {
        card: card,
        scoreEl: scoreEl,
        subBtn: subBtn,
      };
      dom.studentGrid.appendChild(card);
    }
  }

  // 共用：渲染排行榜與 1~28 座位矩陣
  function renderScoreList(container, scores, viewMode, emptyText) {
    if (!container) return;
    if (viewMode === 'seat') {
      let html = '<div class="seat-table-grid">';
      for (let i = 1; i <= TOTAL_STUDENTS; i += 1) {
        const pts = scores[String(i)] || 0;
        html +=
          '<div class="mini-seat-cell ' +
          (pts > 0 ? 'has-pts' : '') +
          '">' +
          '<span class="mini-seat-no">' +
          i +
          ' 號</span>' +
          '<span class="mini-seat-pts">' +
          pts +
          ' 分</span>' +
          '</div>';
      }
      html += '</div>';
      container.innerHTML = html;
      return;
    }

    const ranked = [];
    for (let i = 1; i <= TOTAL_STUDENTS; i += 1) {
      const pts = scores[String(i)] || 0;
      if (pts > 0) {
        ranked.push({ seat: i, score: pts });
      }
    }
    ranked.sort(function (a, b) {
      return b.score - a.score || a.seat - b.seat;
    });

    if (ranked.length === 0) {
      container.innerHTML =
        '<div class="empty-state">' + escapeHtml(emptyText) + '</div>';
      return;
    }

    let rankNum = 0;
    let prevScore = null;
    const rowsHtml = ranked
      .map(function (item, idx) {
        if (item.score !== prevScore) {
          rankNum = idx + 1;
          prevScore = item.score;
        }
        let medal = '第 ' + rankNum + ' 名';
        if (rankNum === 1) medal = '🥇 第 1 名';
        else if (rankNum === 2) medal = '🥈 第 2 名';
        else if (rankNum === 3) medal = '🥉 第 3 名';

        return (
          '<div class="rank-row">' +
          '<div class="rank-row-left">' +
          '<span class="rank-medal">' +
          medal +
          '</span>' +
          '<span class="rank-seat-title">' +
          item.seat +
          ' 號</span>' +
          '</div>' +
          '<span class="score-pill">' +
          item.score +
          ' 分</span>' +
          '</div>'
        );
      })
      .join('');

    container.innerHTML = rowsHtml;
  }

  // 共用：匯出純文字與 CSV
  function buildPlainTextReport(title, timeRangeText, scores) {
    const stats = computeStats(scores);
    const lines = [
      title,
      '時間：' + timeRangeText,
      '得分人數：' +
        stats.scoredCount +
        ' / ' +
        TOTAL_STUDENTS +
        ' 人｜總加分：' +
        stats.totalPoints +
        ' 分',
      '--------------------',
    ];
    for (let i = 1; i <= TOTAL_STUDENTS; i += 1) {
      const pts = scores[String(i)] || 0;
      if (pts > 0) {
        lines.push(i + '號：' + pts + '分');
      }
    }
    if (stats.scoredCount === 0) {
      lines.push('（無得分紀錄）');
    }
    return lines.join('\n');
  }

  function copyToClipboard(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(function () {
          showToast(successMsg);
        })
        .catch(function () {
          fallbackCopy(text, successMsg);
        });
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      document.execCommand('copy');
      showToast(successMsg);
    } catch (err) {
      showToast('瀏覽器不支援自動複製，請改用匯出 CSV');
    }
    document.body.removeChild(ta);
  }

  function downloadCsv(filename, rows) {
    const csvBody = rows
      .map(function (cols) {
        return cols
          .map(function (cell) {
            const str = String(cell === undefined || cell === null ? '' : cell);
            return '"' + str.replace(/"/g, '""') + '"';
          })
          .join(',');
      })
      .join('\r\n');

    const blob = new Blob(['\uFEFF' + csvBody], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function buildSessionCsvRows(dateKey, timeRange, label, scores) {
    const rows = [
      ['日期', '時段', '堂次/科目', '座號', '得分'],
    ];
    for (let i = 1; i <= TOTAL_STUDENTS; i += 1) {
      rows.push([
        dateKey,
        timeRange,
        label || '未指定',
        i,
        scores[String(i)] || 0,
      ]);
    }
    return rows;
  }

  // 下課結算 Modal 邏輯
  function openSettlementModal() {
    pendingSettlementEndISO = new Date().toISOString();
    const startDate = window.TaipeiTime.formatDateDisplay(
      currentSession.sessionStartISO
    );
    const startHM = window.TaipeiTime.formatTimeHM(
      currentSession.sessionStartISO
    );
    const endHM = window.TaipeiTime.formatTimeHM(pendingSettlementEndISO);
    if (dom.settleTimeRange) {
      dom.settleTimeRange.textContent =
        startDate + ' ' + startHM + ' ～ ' + endHM;
    }

    const stats = computeStats(currentSession.scores);
    if (dom.settleScoredCount) {
      dom.settleScoredCount.textContent =
        stats.scoredCount + ' / ' + TOTAL_STUDENTS + ' 人';
    }
    if (dom.settleTotalPoints) {
      dom.settleTotalPoints.textContent = stats.totalPoints + ' 分';
    }
    if (dom.settleMvp) {
      dom.settleMvp.textContent = formatMvpLabel(stats);
    }

    renderSettlementList();
    dom.settlementModal.classList.remove('hidden');

    if (window.SoundFX) {
      window.SoundFX.playEndClass();
    }
  }

  function closeSettlementModal() {
    dom.settlementModal.classList.add('hidden');
  }

  function renderSettlementList() {
    const isRank = settleViewMode === 'rank';
    dom.btnSettleViewRank.classList.toggle('active', isRank);
    dom.btnSettleViewSeat.classList.toggle('active', !isRank);
    renderScoreList(
      dom.settleList,
      currentSession.scores,
      settleViewMode,
      '本堂目前尚未有加分紀錄。'
    );
  }

  function saveSettlementAndStartNext() {
    const endISO = pendingSettlementEndISO || new Date().toISOString();
    const label = (dom.inputSessionLabel.value || '').trim();
    const stats = computeStats(currentSession.scores);
    const dateKey = window.TaipeiTime.getDateKey(endISO);

    const record = {
      id: 'rec_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      dateKey: dateKey,
      startISO: currentSession.sessionStartISO,
      endISO: endISO,
      label: label || '課堂紀錄',
      scores: normalizeScores(currentSession.scores),
      totalPoints: stats.totalPoints,
      scoredCount: stats.scoredCount,
    };

    historyRecords.unshift(record);
    saveHistory();

    // 重設本堂為新堂次
    currentSession = {
      sessionStartISO: new Date().toISOString(),
      scores: createEmptyScores(),
      undoStack: [],
    };
    saveCurrentSession();
    renderAllCards();

    // 清除科目選填狀態
    dom.inputSessionLabel.value = '';
    if (dom.subjectChips) {
      dom.subjectChips.querySelectorAll('.chip-btn').forEach(function (btn) {
        btn.classList.remove('active');
      });
    }

    closeSettlementModal();
    showToast('已儲存結算紀錄，並開啟下一堂課！');
  }

  // 歷史紀錄與今日累計 Modal 邏輯
  function openHistoryModal() {
    dom.historyModal.classList.remove('hidden');
    switchHistoryTab('sessions');
  }

  function closeHistoryModal() {
    dom.historyModal.classList.add('hidden');
  }

  function switchHistoryTab(tab) {
    const isSessions = tab === 'sessions';
    dom.btnTabSessions.classList.toggle('active', isSessions);
    dom.btnTabDaily.classList.toggle('active', !isSessions);
    dom.panelHistorySessions.classList.toggle('hidden', !isSessions);
    dom.panelHistoryDaily.classList.toggle('hidden', isSessions);

    if (isSessions) {
      renderHistorySessions();
    } else {
      renderDailySummary();
    }
  }

  function renderHistorySessions() {
    if (dom.historyCountText) {
      dom.historyCountText.textContent =
        '共 ' + historyRecords.length + ' 筆結算紀錄';
    }
    if (dom.btnClearHistory) {
      dom.btnClearHistory.classList.toggle(
        'hidden',
        historyRecords.length === 0
      );
    }

    if (historyRecords.length === 0) {
      dom.historySessionsList.innerHTML =
        '<div class="empty-state">目前還沒有已儲存的下課結算紀錄。</div>';
      return;
    }

    dom.historySessionsList.innerHTML = historyRecords
      .map(function (rec) {
        const dateDisp = window.TaipeiTime.formatDateDisplay(rec.endISO);
        const startHM = window.TaipeiTime.formatTimeHM(rec.startISO);
        const endHM = window.TaipeiTime.formatTimeHM(rec.endISO);
        const isExpanded = expandedHistoryIds.has(rec.id);

        let detailHtml = '';
        if (isExpanded) {
          const items = [];
          for (let i = 1; i <= TOTAL_STUDENTS; i += 1) {
            const pts = (rec.scores && rec.scores[String(i)]) || 0;
            if (pts > 0) {
              items.push(
                '<span class="detail-chip">' + i + '號：' + pts + '分</span>'
              );
            }
          }
          detailHtml =
            '<div class="history-detail-chips">' +
            (items.length > 0
              ? items.join('')
              : '<span class="muted-note">該堂無加分紀錄</span>') +
            '</div>';
        }

        return (
          '<div class="history-card" data-rec-id="' +
          escapeHtml(rec.id) +
          '">' +
          '<div class="history-card-head">' +
          '<div>' +
          '<div class="history-card-title">' +
          escapeHtml(rec.label || '課堂紀錄') +
          '</div>' +
          '<div class="history-card-meta">' +
          escapeHtml(dateDisp + ' ' + startHM + '～' + endHM) +
          ' ｜ 得分 ' +
          rec.scoredCount +
          ' 人 ｜ 總分 ' +
          rec.totalPoints +
          ' 分</div>' +
          '</div>' +
          '<div class="history-card-actions">' +
          '<button type="button" class="btn-mini" data-hist-action="toggle">' +
          (isExpanded ? '收合明細' : '檢視明細') +
          '</button>' +
          '<button type="button" class="btn-mini" data-hist-action="copy">複製</button>' +
          '<button type="button" class="btn-mini" data-hist-action="csv">CSV</button>' +
          '<button type="button" class="btn-mini btn-mini-danger" data-hist-action="delete">刪除</button>' +
          '</div>' +
          '</div>' +
          detailHtml +
          '</div>'
        );
      })
      .join('');
  }

  function getDailyAggregatedData() {
    const todayKey = window.TaipeiTime.getDateKey(new Date());
    const todayDisplay = window.TaipeiTime.formatDateDisplay(new Date());
    const includeCurrent = dom.chkIncludeCurrent
      ? dom.chkIncludeCurrent.checked
      : true;
    const totals = createEmptyScores();
    let sessionCount = 0;

    historyRecords.forEach(function (rec) {
      if (rec.dateKey === todayKey && rec.scores) {
        sessionCount += 1;
        for (let i = 1; i <= TOTAL_STUDENTS; i += 1) {
          totals[String(i)] += Number(rec.scores[String(i)]) || 0;
        }
      }
    });

    if (includeCurrent) {
      for (let i = 1; i <= TOTAL_STUDENTS; i += 1) {
        totals[String(i)] += currentSession.scores[String(i)] || 0;
      }
    }

    return {
      todayKey: todayKey,
      todayDisplay: todayDisplay,
      includeCurrent: includeCurrent,
      sessionCount: sessionCount,
      totals: totals,
      stats: computeStats(totals),
    };
  }

  function renderDailySummary() {
    const data = getDailyAggregatedData();
    if (dom.dailyDateLabel) {
      dom.dailyDateLabel.textContent = data.todayDisplay + ' 今日累計';
    }
    if (dom.dailySummaryStats) {
      dom.dailySummaryStats.textContent =
        '已納入今日結算 ' +
        data.sessionCount +
        ' 堂' +
        (data.includeCurrent ? ' ＋ 進行中本堂' : '') +
        ' ｜ 累計得分 ' +
        data.stats.scoredCount +
        ' / ' +
        TOTAL_STUDENTS +
        ' 人 ｜ 今日總加分 ' +
        data.stats.totalPoints +
        ' 分';
    }

    const isRank = dailyViewMode === 'rank';
    dom.btnDailyViewRank.classList.toggle('active', isRank);
    dom.btnDailyViewSeat.classList.toggle('active', !isRank);
    renderScoreList(
      dom.dailyScoreList,
      data.totals,
      dailyViewMode,
      '今日目前還沒有加分紀錄。'
    );
  }

  // 防呆確認視窗
  function closeConfirmModal() {
    pendingConfirmAction = null;
    if (dom.confirmModal) {
      dom.confirmModal.classList.add('hidden');
    }
  }

  function openConfirmModal(options) {
    if (!dom.confirmModal) return;
    if (dom.confirmModalTitle) {
      dom.confirmModalTitle.textContent = options.title || '確認操作？';
    }
    if (dom.confirmModalDesc) {
      dom.confirmModalDesc.textContent = options.description || '';
    }
    if (dom.btnConfirmOk) {
      dom.btnConfirmOk.textContent = options.confirmLabel || '確定';
    }
    pendingConfirmAction =
      typeof options.onConfirm === 'function' ? options.onConfirm : null;
    dom.confirmModal.classList.remove('hidden');
    if (dom.btnConfirmCancel) {
      window.requestAnimationFrame(function () {
        dom.btnConfirmCancel.focus();
      });
    }
  }

  // 事件綁定
  function bindEvents() {
    if (dom.btnConfirmCancel) {
      dom.btnConfirmCancel.addEventListener('click', closeConfirmModal);
    }
    if (dom.btnConfirmOk) {
      dom.btnConfirmOk.addEventListener('click', function () {
        const fn = pendingConfirmAction;
        closeConfirmModal();
        if (typeof fn === 'function') {
          fn();
        }
      });
    }
    if (dom.btnUndo) {
      dom.btnUndo.addEventListener('click', undoLastAction);
    }
    if (dom.btnClassPlus1) {
      dom.btnClassPlus1.addEventListener('click', giveClassBonus);
    }
    if (dom.btnSound) {
      dom.btnSound.addEventListener('click', function () {
        if (!window.SoundFX) return;
        const muted = window.SoundFX.toggleMute();
        syncSoundButton();
        showToast(muted ? '已關閉提示音效' : '已開啟提示音效');
      });
    }
    if (dom.btnTheme) {
      dom.btnTheme.addEventListener('click', function () {
        const curr = document.documentElement.getAttribute('data-theme');
        applyTheme(curr === 'dark' ? 'light' : 'dark');
      });
    }
    if (dom.btnResetSession) {
      dom.btnResetSession.addEventListener('click', function () {
        const stats = computeStats(currentSession.scores);
        if (stats.totalPoints <= 0) {
          showToast('目前本堂尚未有分數，無需歸零');
          return;
        }
        openConfirmModal({
          title: '確定要將本堂分數全部歸零嗎？',
          description:
            '目前共有 ' +
            stats.scoredCount +
            ' 人得分、合計 ' +
            stats.totalPoints +
            ' 分。歸零後若誤按，可立即點「復原」救回。',
          confirmLabel: '確定歸零',
          onConfirm: function () {
            const nextUndo = currentSession.undoStack.slice(-(MAX_UNDO - 1));
            nextUndo.push({
              type: 'reset_session',
              prevScores: normalizeScores(currentSession.scores),
              prevStartISO: currentSession.sessionStartISO,
            });
            currentSession = {
              sessionStartISO: new Date().toISOString(),
              scores: createEmptyScores(),
              undoStack: nextUndo,
            };
            saveCurrentSession();
            renderAllCards();
            showToast('本堂分數已歸零（可點「復原」救回）');
          },
        });
      });
    }

    // 下課結算
    if (dom.btnEndClass) {
      dom.btnEndClass.addEventListener('click', openSettlementModal);
    }
    if (dom.btnSettlementClose) {
      dom.btnSettlementClose.addEventListener('click', closeSettlementModal);
    }
    if (dom.btnSettleBack) {
      dom.btnSettleBack.addEventListener('click', closeSettlementModal);
    }
    if (dom.btnSettleSave) {
      dom.btnSettleSave.addEventListener('click', saveSettlementAndStartNext);
    }
    if (dom.subjectChips) {
      dom.subjectChips.addEventListener('click', function (e) {
        const chip = e.target.closest('.chip-btn');
        if (!chip) return;
        const subj = chip.getAttribute('data-subject') || '';
        dom.subjectChips.querySelectorAll('.chip-btn').forEach(function (b) {
          b.classList.toggle('active', b === chip);
        });
        dom.inputSessionLabel.value = subj;
      });
    }
    if (dom.btnSettleViewRank) {
      dom.btnSettleViewRank.addEventListener('click', function () {
        settleViewMode = 'rank';
        renderSettlementList();
      });
    }
    if (dom.btnSettleViewSeat) {
      dom.btnSettleViewSeat.addEventListener('click', function () {
        settleViewMode = 'seat';
        renderSettlementList();
      });
    }
    if (dom.btnSettleCopy) {
      dom.btnSettleCopy.addEventListener('click', function () {
        const label = (dom.inputSessionLabel.value || '').trim() || '課堂結算';
        const range = dom.settleTimeRange ? dom.settleTimeRange.textContent : '';
        const text = buildPlainTextReport(
          '【' + label + '】得分結算',
          range,
          currentSession.scores
        );
        copyToClipboard(text, '已複製本堂結算文字');
      });
    }
    if (dom.btnSettleCsv) {
      dom.btnSettleCsv.addEventListener('click', function () {
        const endISO = pendingSettlementEndISO || new Date().toISOString();
        const dateKey = window.TaipeiTime.getDateKey(endISO);
        const startHM = window.TaipeiTime.formatTimeHM(
          currentSession.sessionStartISO
        );
        const endHM = window.TaipeiTime.formatTimeHM(endISO);
        const label = (dom.inputSessionLabel.value || '').trim();
        const rows = buildSessionCsvRows(
          dateKey,
          startHM + '~' + endHM,
          label,
          currentSession.scores
        );
        downloadCsv('課堂加分_' + dateKey + '.csv', rows);
        showToast('已匯出 CSV 檔案');
      });
    }

    // 歷史紀錄 Modal
    if (dom.btnHistory) {
      dom.btnHistory.addEventListener('click', openHistoryModal);
    }
    if (dom.btnHistoryClose) {
      dom.btnHistoryClose.addEventListener('click', closeHistoryModal);
    }
    if (dom.btnTabSessions) {
      dom.btnTabSessions.addEventListener('click', function () {
        switchHistoryTab('sessions');
      });
    }
    if (dom.btnTabDaily) {
      dom.btnTabDaily.addEventListener('click', function () {
        switchHistoryTab('daily');
      });
    }
    if (dom.btnClearHistory) {
      dom.btnClearHistory.addEventListener('click', function () {
        openConfirmModal({
          title: '確定清空全部歷史紀錄？',
          description:
            '將刪除共 ' +
            historyRecords.length +
            ' 筆已儲存的結算紀錄，清空後無法復原。',
          confirmLabel: '清空全部',
          onConfirm: function () {
            historyRecords = [];
            expandedHistoryIds.clear();
            saveHistory();
            renderHistorySessions();
            showToast('已清空所有歷史紀錄');
          },
        });
      });
    }
    if (dom.historySessionsList) {
      dom.historySessionsList.addEventListener('click', function (e) {
        const btn = e.target.closest('button[data-hist-action]');
        if (!btn) return;
        const card = btn.closest('.history-card');
        if (!card) return;
        const recId = card.getAttribute('data-rec-id');
        const rec = historyRecords.find(function (r) {
          return r.id === recId;
        });
        if (!rec) return;

        const action = btn.getAttribute('data-hist-action');
        const dateDisp = window.TaipeiTime.formatDateDisplay(rec.endISO);
        const startHM = window.TaipeiTime.formatTimeHM(rec.startISO);
        const endHM = window.TaipeiTime.formatTimeHM(rec.endISO);

        if (action === 'toggle') {
          if (expandedHistoryIds.has(rec.id)) {
            expandedHistoryIds.delete(rec.id);
          } else {
            expandedHistoryIds.add(rec.id);
          }
          renderHistorySessions();
        } else if (action === 'copy') {
          const text = buildPlainTextReport(
            '【' + (rec.label || '課堂紀錄') + '】得分結算',
            dateDisp + ' ' + startHM + ' ～ ' + endHM,
            rec.scores
          );
          copyToClipboard(text, '已複製該堂紀錄');
        } else if (action === 'csv') {
          const rows = buildSessionCsvRows(
            rec.dateKey,
            startHM + '~' + endHM,
            rec.label,
            rec.scores
          );
          downloadCsv(
            '課堂加分_' + rec.dateKey + '_' + (rec.label || '紀錄') + '.csv',
            rows
          );
          showToast('已匯出該堂 CSV');
        } else if (action === 'delete') {
          openConfirmModal({
            title: '確定刪除此筆結算紀錄？',
            description:
              '將刪除「' +
              (rec.label || '課堂紀錄') +
              '」（' +
              dateDisp +
              ' ' +
              startHM +
              '～' +
              endHM +
              '），刪除後無法復原。',
            confirmLabel: '確定刪除',
            onConfirm: function () {
              historyRecords = historyRecords.filter(function (r) {
                return r.id !== rec.id;
              });
              expandedHistoryIds.delete(rec.id);
              saveHistory();
              renderHistorySessions();
              showToast('已刪除該筆紀錄');
            },
          });
        }
      });
    }

    if (dom.chkIncludeCurrent) {
      dom.chkIncludeCurrent.addEventListener('change', renderDailySummary);
    }
    if (dom.btnDailyViewRank) {
      dom.btnDailyViewRank.addEventListener('click', function () {
        dailyViewMode = 'rank';
        renderDailySummary();
      });
    }
    if (dom.btnDailyViewSeat) {
      dom.btnDailyViewSeat.addEventListener('click', function () {
        dailyViewMode = 'seat';
        renderDailySummary();
      });
    }
    if (dom.btnDailyCopy) {
      dom.btnDailyCopy.addEventListener('click', function () {
        const data = getDailyAggregatedData();
        const text = buildPlainTextReport(
          '【今日累計總分】',
          data.todayDisplay +
            '（已結算 ' +
            data.sessionCount +
            ' 堂' +
            (data.includeCurrent ? '＋本堂' : '') +
            '）',
          data.totals
        );
        copyToClipboard(text, '已複製今日累計總分');
      });
    }
    if (dom.btnDailyCsv) {
      dom.btnDailyCsv.addEventListener('click', function () {
        const data = getDailyAggregatedData();
        const rows = [['日期', '座號', '今日累計分數']];
        for (let i = 1; i <= TOTAL_STUDENTS; i += 1) {
          rows.push([data.todayKey, i, data.totals[String(i)] || 0]);
        }
        downloadCsv('今日累計加分_' + data.todayKey + '.csv', rows);
        showToast('已匯出今日累計 CSV');
      });
    }

    // 計時器大字投影開關
    if (dom.btnTimerExpand) {
      dom.btnTimerExpand.addEventListener('click', function () {
        dom.timerFsModal.classList.remove('hidden');
      });
    }
    if (dom.btnTimerFsClose) {
      dom.btnTimerFsClose.addEventListener('click', function () {
        dom.timerFsModal.classList.add('hidden');
      });
    }

    // 號碼抽選器
    function stopPickerAnimation() {
      if (pickerState.animTimerId !== null) {
        window.clearTimeout(pickerState.animTimerId);
        pickerState.animTimerId = null;
      }
      pickerState.isRolling = false;
    }

    function renderPickerModal() {
      if (dom.pickerRoundCount) {
        dom.pickerRoundCount.textContent =
          '本輪已抽 ' + pickerState.drawnSeats.length + ' 人';
      }

      if (dom.btnPickerDraw) {
        dom.btnPickerDraw.disabled = pickerState.isRolling;
        dom.btnPickerDraw.textContent = pickerState.isRolling
          ? '抽選中…'
          : pickerState.lastPicked
          ? '再抽一位'
          : '開始抽籤';
      }

      if (dom.btnPickerBonus) {
        const canAward = !pickerState.isRolling && pickerState.lastPicked !== null;
        dom.btnPickerBonus.disabled = !canAward;
        dom.btnPickerBonus.textContent =
          pickerState.lastPicked !== null
            ? '幫 ' + pickerState.lastPicked + ' 號 +1 分'
            : '幫此座號 +1 分';
      }

      if (dom.pickerHistoryChips) {
        if (pickerState.drawnSeats.length === 0) {
          dom.pickerHistoryChips.innerHTML =
            '<span class="muted-note">尚無本輪抽籤紀錄</span>';
        } else {
          dom.pickerHistoryChips.innerHTML = pickerState.drawnSeats
            .map(function (seat, idx) {
              const isLatest = idx === pickerState.drawnSeats.length - 1;
              return (
                '<span class="picker-chip ' +
                (isLatest ? 'is-latest' : '') +
                '">' +
                seat +
                ' 號</span>'
              );
            })
            .join('');
        }
      }
    }

    function openPickerModal() {
      if (!dom.pickerModal) return;
      renderPickerModal();
      dom.pickerModal.classList.remove('hidden');
      if (dom.btnPickerDraw) {
        window.requestAnimationFrame(function () {
          dom.btnPickerDraw.focus();
        });
      }
    }

    function closePickerModal() {
      stopPickerAnimation();
      if (dom.pickerStage) {
        dom.pickerStage.classList.remove('is-rolling');
      }
      if (dom.pickerModal) {
        dom.pickerModal.classList.add('hidden');
      }
      renderPickerModal();
    }

    function resetPickerRound() {
      stopPickerAnimation();
      pickerState.drawnSeats = [];
      pickerState.lastPicked = null;
      if (dom.pickerStage) {
        dom.pickerStage.classList.remove('is-rolling', 'is-picked');
      }
      if (dom.pickerNumber) {
        dom.pickerNumber.textContent = '？';
      }
      if (dom.pickerUnit) {
        dom.pickerUnit.classList.add('hidden');
      }
      if (dom.pickerStatusText) {
        dom.pickerStatusText.textContent = '已重新洗牌，點擊開始抽籤';
      }
      renderPickerModal();
    }

    function startPickerDraw() {
      if (pickerState.isRolling) return;
      const eligible = getEligiblePickerSeats();
      const uniqueMode = dom.chkPickerUnique
        ? dom.chkPickerUnique.checked
        : true;

      let pool = uniqueMode
        ? eligible.filter(function (s) {
            return pickerState.drawnSeats.indexOf(s) === -1;
          })
        : eligible.slice();

      if (pool.length === 0) {
        pickerState.drawnSeats = [];
        pool = eligible.slice();
        showToast('本輪已全部抽完，自動重新洗牌！');
      }

      const winner = pool[pickRandomInt(pool.length)];
      const rollPool = pool.length >= 2 ? pool : eligible;
      let stepIndex = 0;
      const totalSteps = 18;
      let lastShown = null;

      pickerState.isRolling = true;
      pickerState.lastPicked = null;
      if (dom.pickerStage) {
        dom.pickerStage.classList.remove('is-picked');
        dom.pickerStage.classList.add('is-rolling');
      }
      if (dom.pickerUnit) {
        dom.pickerUnit.classList.remove('hidden');
      }
      if (dom.pickerStatusText) {
        dom.pickerStatusText.textContent = '幸運座號抽選中…';
      }
      renderPickerModal();

      function tickRoll() {
        if (stepIndex < totalSteps) {
          let previewSeat = rollPool[pickRandomInt(rollPool.length)];
          if (rollPool.length > 1 && previewSeat === lastShown) {
            previewSeat =
              rollPool[(rollPool.indexOf(previewSeat) + 1) % rollPool.length];
          }
          lastShown = previewSeat;
          if (dom.pickerNumber) {
            dom.pickerNumber.textContent = String(previewSeat);
          }
          if (window.SoundFX && typeof window.SoundFX.playTick === 'function') {
            window.SoundFX.playTick();
          }
          stepIndex += 1;
          const delayMs = 40 + Math.round((stepIndex / totalSteps) * 110);
          pickerState.animTimerId = window.setTimeout(tickRoll, delayMs);
          return;
        }

        pickerState.animTimerId = null;
        pickerState.isRolling = false;
        pickerState.lastPicked = winner;
        if (
          !uniqueMode ||
          pickerState.drawnSeats.indexOf(winner) === -1
        ) {
          pickerState.drawnSeats.push(winner);
        }

        if (dom.pickerNumber) {
          dom.pickerNumber.textContent = String(winner);
        }
        if (dom.pickerStage) {
          dom.pickerStage.classList.remove('is-rolling');
          void dom.pickerStage.offsetWidth;
          dom.pickerStage.classList.add('is-picked');
        }
        if (dom.pickerStatusText) {
          dom.pickerStatusText.textContent = '抽中 ' + winner + ' 號！';
        }
        if (
          window.SoundFX &&
          typeof window.SoundFX.playPickerWin === 'function'
        ) {
          window.SoundFX.playPickerWin();
        }
        renderPickerModal();
      }

      tickRoll();
    }

    if (dom.btnPicker) {
      dom.btnPicker.addEventListener('click', openPickerModal);
    }
    if (dom.btnPickerClose) {
      dom.btnPickerClose.addEventListener('click', closePickerModal);
    }
    if (dom.btnPickerDraw) {
      dom.btnPickerDraw.addEventListener('click', startPickerDraw);
    }
    if (dom.btnPickerReset) {
      dom.btnPickerReset.addEventListener('click', resetPickerRound);
    }
    if (dom.btnPickerBonus) {
      dom.btnPickerBonus.addEventListener('click', function () {
        if (pickerState.isRolling || pickerState.lastPicked === null) return;
        const targetSeat = pickerState.lastPicked;
        changeSeatScore(targetSeat, 1, true);
        showToast('已幫 ' + targetSeat + ' 號 +1 分');
      });
    }

    // 點擊 Modal 背景關閉
    [
      dom.settlementModal,
      dom.historyModal,
      dom.timerFsModal,
      dom.pickerModal,
      dom.confirmModal,
    ].forEach(function (overlay) {
      if (!overlay) return;
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay) {
          if (overlay === dom.confirmModal) {
            closeConfirmModal();
          } else if (overlay === dom.pickerModal) {
            closePickerModal();
          } else {
            overlay.classList.add('hidden');
          }
        }
      });
    });

    // 鍵盤快捷鍵
    document.addEventListener('keydown', function (e) {
      const tag = document.activeElement
        ? document.activeElement.tagName
        : '';
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isTyping) {
        e.preventDefault();
        undoLastAction();
        return;
      }

      if (e.key === 'Escape') {
        if (dom.confirmModal && !dom.confirmModal.classList.contains('hidden')) {
          closeConfirmModal();
        } else if (
          dom.pickerModal &&
          !dom.pickerModal.classList.contains('hidden')
        ) {
          closePickerModal();
        } else if (
          dom.timerFsModal &&
          !dom.timerFsModal.classList.contains('hidden')
        ) {
          dom.timerFsModal.classList.add('hidden');
        } else if (
          dom.settlementModal &&
          !dom.settlementModal.classList.contains('hidden')
        ) {
          closeSettlementModal();
        } else if (
          dom.historyModal &&
          !dom.historyModal.classList.contains('hidden')
        ) {
          closeHistoryModal();
        }
      }
    });
  }

  function init() {
    initTheme();
    syncSoundButton();
    buildStudentGrid();
    renderAllCards();

    if (window.initTaiwanClock) {
      window.initTaiwanClock({
        dateEl: document.getElementById('clock-date'),
        timeEl: document.getElementById('clock-time'),
      });
    }

    if (window.createClassroomTimer) {
      window.createClassroomTimer({
        cardEl: document.getElementById('timer-card'),
        fsBoxEl: document.getElementById('timer-fs-box'),
        displayEl: document.getElementById('timer-display'),
        fsDisplayEl: document.getElementById('timer-fs-display'),
        fsModeBadgeEl: document.getElementById('timer-fs-mode-badge'),
        fsProgressBarEl: document.getElementById('timer-fs-progress-bar'),
        fsTimeupBannerEl: document.getElementById('timer-fs-timeup-banner'),
        modeCountdownBtn: document.getElementById('btn-mode-countdown'),
        modeStopwatchBtn: document.getElementById('btn-mode-stopwatch'),
        toggleBtn: document.getElementById('btn-timer-toggle'),
        fsToggleBtn: document.getElementById('btn-fs-toggle'),
        resetBtn: document.getElementById('btn-timer-reset'),
        fsResetBtn: document.getElementById('btn-fs-reset'),
        plus1Btn: document.getElementById('btn-timer-plus1'),
        fsPlus1Btn: document.getElementById('btn-fs-plus1'),
        presetBtns: document.querySelectorAll('[data-timer-preset]'),
        fsPresetBtns: document.querySelectorAll('[data-fs-preset]'),
        customPopoverEl: document.getElementById('timer-custom-popover'),
        customMinInput: document.getElementById('input-custom-min'),
        customSecInput: document.getElementById('input-custom-sec'),
        customApplyBtn: document.getElementById('btn-custom-apply'),
        customCancelBtn: document.getElementById('btn-custom-cancel'),
        onDone: function () {
          showToast('計時時間到！請按「暫停」停止響鈴');
        },
      });
    }

    bindEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
