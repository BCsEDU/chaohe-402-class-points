(function () {
  const TIME_ZONE = 'Asia/Taipei';
  const WEEKDAY_MAP = {
    Sun: '日',
    Mon: '一',
    Tue: '二',
    Wed: '三',
    Thu: '四',
    Fri: '五',
    Sat: '六',
  };

  const partsFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  });

  function getParts(input) {
    const date = input instanceof Date ? input : new Date(input || Date.now());
    const raw = partsFormatter.formatToParts(date);
    const map = {};
    for (let i = 0; i < raw.length; i += 1) {
      const item = raw[i];
      if (item.type !== 'literal') {
        map[item.type] = item.value;
      }
    }
    const hour = map.hour === '24' ? '00' : map.hour;
    return {
      year: map.year,
      month: map.month,
      day: map.day,
      hour: hour,
      minute: map.minute,
      second: map.second,
      weekdayZh: WEEKDAY_MAP[map.weekday] || '',
    };
  }

  const TaipeiTime = {
    TIME_ZONE: TIME_ZONE,
    getParts: getParts,

    formatDateDisplay: function (input) {
      const p = getParts(input);
      return p.year + '/' + p.month + '/' + p.day + '（' + p.weekdayZh + '）';
    },

    getDateKey: function (input) {
      const p = getParts(input);
      return p.year + '-' + p.month + '-' + p.day;
    },

    formatTimeHMS: function (input) {
      const p = getParts(input);
      return p.hour + ':' + p.minute + ':' + p.second;
    },

    formatTimeHM: function (input) {
      const p = getParts(input);
      return p.hour + ':' + p.minute;
    },

    formatDateTimeShort: function (input) {
      const p = getParts(input);
      return (
        p.year +
        '/' +
        p.month +
        '/' +
        p.day +
        '（' +
        p.weekdayZh +
        '） ' +
        p.hour +
        ':' +
        p.minute
      );
    },
  };

  window.TaipeiTime = TaipeiTime;

  window.initTaiwanClock = function (els) {
    let lastDateStr = '';
    let lastTimeStr = '';

    function tick() {
      const now = new Date();
      const dateStr = TaipeiTime.formatDateDisplay(now);
      const timeStr = TaipeiTime.formatTimeHMS(now);

      if (els.dateEl && dateStr !== lastDateStr) {
        els.dateEl.textContent = dateStr;
        lastDateStr = dateStr;
      }
      if (els.timeEl && timeStr !== lastTimeStr) {
        els.timeEl.textContent = timeStr;
        lastTimeStr = timeStr;
      }
    }

    tick();
    return window.setInterval(tick, 250);
  };

  function formatDurationSec(totalSec) {
    const safeSec = Math.max(0, Math.floor(totalSec));
    const mins = Math.floor(safeSec / 60);
    const secs = safeSec % 60;
    return (
      String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0')
    );
  }

  window.createClassroomTimer = function (els) {
    const state = {
      mode: 'countdown', // 'countdown' | 'stopwatch'
      durationSec: 300,
      remainingMs: 300000,
      elapsedMs: 0,
      running: false,
      done: false,
      ringing: false,
      lastTickAt: 0,
      intervalId: null,
    };

    function getDisplayText() {
      if (state.mode === 'countdown') {
        const sec =
          state.remainingMs <= 0 ? 0 : Math.ceil(state.remainingMs / 1000);
        return formatDurationSec(sec);
      }
      const sec = Math.floor(state.elapsedMs / 1000);
      return formatDurationSec(sec);
    }

    function stopInterval() {
      if (state.intervalId !== null) {
        window.clearInterval(state.intervalId);
        state.intervalId = null;
      }
    }

    function stopAlarm() {
      state.ringing = false;
      if (window.SoundFX && typeof window.SoundFX.stopTimerAlarm === 'function') {
        window.SoundFX.stopTimerAlarm();
      }
    }

    function render() {
      const text = getDisplayText();
      if (els.displayEl) {
        els.displayEl.textContent = text;
        els.displayEl.title =
          state.mode === 'countdown'
            ? '點擊自訂倒數時間'
            : '正數計時進行中';
      }
      if (els.fsDisplayEl) {
        els.fsDisplayEl.textContent = text;
      }

      const isUrgent =
        state.mode === 'countdown' &&
        !state.done &&
        !state.ringing &&
        state.remainingMs > 0 &&
        state.remainingMs <= 10000;

      const isDoneOrRinging = state.done || state.ringing;
      const cardClasses = [els.cardEl, els.fsBoxEl];
      cardClasses.forEach(function (box) {
        if (!box) return;
        box.classList.toggle('timer-urgent', isUrgent);
        box.classList.toggle('timer-done', isDoneOrRinging);
      });

      if (els.fsTimeupBannerEl) {
        els.fsTimeupBannerEl.classList.toggle('hidden', !isDoneOrRinging);
        els.fsTimeupBannerEl.textContent = state.ringing
          ? '時間到！請按「暫停」停止響鈴'
          : '時間到！';
      }

      if (els.fsProgressBarEl) {
        if (state.mode === 'countdown') {
          const totalMs = Math.max(1000, state.durationSec * 1000);
          const pct = Math.max(
            0,
            Math.min(100, (state.remainingMs / totalMs) * 100)
          );
          els.fsProgressBarEl.style.width = pct.toFixed(2) + '%';
        } else {
          els.fsProgressBarEl.style.width = '100%';
        }
      }

      if (els.modeCountdownBtn && els.modeStopwatchBtn) {
        const isCd = state.mode === 'countdown';
        els.modeCountdownBtn.classList.toggle('active', isCd);
        els.modeCountdownBtn.setAttribute('aria-pressed', String(isCd));
        els.modeStopwatchBtn.classList.toggle('active', !isCd);
        els.modeStopwatchBtn.setAttribute('aria-pressed', String(!isCd));
      }

      if (els.fsModeBadgeEl) {
        els.fsModeBadgeEl.textContent =
          state.mode === 'countdown' ? '倒數計時' : '正數計時';
      }

      const presetsDisabled = state.mode !== 'countdown';
      if (els.presetBtns) {
        els.presetBtns.forEach(function (btn) {
          btn.disabled = presetsDisabled;
        });
      }
      if (els.plus1Btn) {
        els.plus1Btn.disabled = presetsDisabled;
      }
      if (els.fsPresetBtns) {
        els.fsPresetBtns.forEach(function (btn) {
          btn.disabled = presetsDisabled;
        });
      }
      if (els.fsPlus1Btn) {
        els.fsPlus1Btn.disabled = presetsDisabled;
      }

      const toggleLabel =
        state.running || state.ringing
          ? '暫停'
          : state.done
          ? '重新開始'
          : '開始';

      [els.toggleBtn, els.fsToggleBtn].forEach(function (btn) {
        if (!btn) return;
        btn.textContent = toggleLabel;
        btn.classList.toggle('is-running', state.running || state.ringing);
        btn.classList.toggle('is-ringing', state.ringing);
      });
    }

    function step() {
      if (!state.running) return;
      const now = Date.now();
      const delta = Math.max(0, now - state.lastTickAt);
      state.lastTickAt = now;

      if (state.mode === 'countdown') {
        state.remainingMs = Math.max(0, state.remainingMs - delta);
        if (state.remainingMs === 0) {
          state.running = false;
          state.done = true;
          state.ringing = true;
          stopInterval();
          render();
          if (window.SoundFX) {
            if (typeof window.SoundFX.startTimerAlarm === 'function') {
              window.SoundFX.startTimerAlarm();
            } else {
              window.SoundFX.playTimerDone();
            }
          }
          if (typeof els.onDone === 'function') {
            els.onDone();
          }
          return;
        }
      } else {
        state.elapsedMs += delta;
      }
      render();
    }

    function start() {
      if (state.running) return;
      stopAlarm();
      if (state.mode === 'countdown' && state.remainingMs <= 0) {
        state.remainingMs = state.durationSec * 1000;
      }
      state.done = false;
      state.running = true;
      state.lastTickAt = Date.now();
      stopInterval();
      state.intervalId = window.setInterval(step, 100);
      render();
    }

    function pause() {
      if (!state.running) return;
      step();
      state.running = false;
      stopInterval();
      render();
    }

    function toggle() {
      if (state.ringing) {
        stopAlarm();
        state.done = false;
        render();
        return;
      }
      if (state.running) {
        pause();
      } else {
        start();
      }
    }

    function reset() {
      stopAlarm();
      state.running = false;
      state.done = false;
      stopInterval();
      if (state.mode === 'countdown') {
        state.remainingMs = state.durationSec * 1000;
      } else {
        state.elapsedMs = 0;
      }
      render();
    }

    function setMode(mode) {
      if (mode !== 'countdown' && mode !== 'stopwatch') return;
      if (state.mode === mode) return;
      stopAlarm();
      pause();
      state.mode = mode;
      state.done = false;
      if (mode === 'countdown') {
        state.remainingMs = state.durationSec * 1000;
      } else {
        state.elapsedMs = 0;
      }
      render();
    }

    function setDuration(seconds) {
      const safe = Math.max(1, Math.min(5999, Math.floor(seconds)));
      stopAlarm();
      pause();
      state.mode = 'countdown';
      state.done = false;
      state.durationSec = safe;
      state.remainingMs = safe * 1000;
      render();
    }

    function addMinute() {
      if (state.mode !== 'countdown') return;
      stopAlarm();
      state.done = false;
      if (state.running) {
        step();
      }
      state.durationSec = Math.min(5999, state.durationSec + 60);
      state.remainingMs = Math.min(5999 * 1000, state.remainingMs + 60000);
      render();
    }

    function closePopover() {
      if (els.customPopoverEl) {
        els.customPopoverEl.classList.add('hidden');
      }
    }

    function openPopover() {
      if (!els.customPopoverEl || state.mode !== 'countdown') return;
      const totalSec =
        state.remainingMs <= 0 ? state.durationSec : Math.ceil(state.remainingMs / 1000);
      if (els.customMinInput) {
        els.customMinInput.value = String(Math.floor(totalSec / 60));
      }
      if (els.customSecInput) {
        els.customSecInput.value = String(totalSec % 60);
      }
      els.customPopoverEl.classList.remove('hidden');
      if (els.customMinInput) {
        els.customMinInput.focus();
        els.customMinInput.select();
      }
    }

    // 綁定事件
    if (els.modeCountdownBtn) {
      els.modeCountdownBtn.addEventListener('click', function () {
        closePopover();
        setMode('countdown');
      });
    }
    if (els.modeStopwatchBtn) {
      els.modeStopwatchBtn.addEventListener('click', function () {
        closePopover();
        setMode('stopwatch');
      });
    }
    if (els.toggleBtn) {
      els.toggleBtn.addEventListener('click', function () {
        closePopover();
        toggle();
      });
    }
    if (els.fsToggleBtn) {
      els.fsToggleBtn.addEventListener('click', toggle);
    }
    if (els.resetBtn) {
      els.resetBtn.addEventListener('click', function () {
        closePopover();
        reset();
      });
    }
    if (els.fsResetBtn) {
      els.fsResetBtn.addEventListener('click', reset);
    }
    if (els.plus1Btn) {
      els.plus1Btn.addEventListener('click', function () {
        closePopover();
        addMinute();
      });
    }
    if (els.fsPlus1Btn) {
      els.fsPlus1Btn.addEventListener('click', addMinute);
    }

    if (els.presetBtns) {
      els.presetBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          closePopover();
          const sec = Number(btn.getAttribute('data-timer-preset'));
          if (Number.isFinite(sec) && sec > 0) {
            setDuration(sec);
          }
        });
      });
    }
    if (els.fsPresetBtns) {
      els.fsPresetBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          const sec = Number(btn.getAttribute('data-fs-preset'));
          if (Number.isFinite(sec) && sec > 0) {
            setDuration(sec);
          }
        });
      });
    }

    if (els.displayEl) {
      els.displayEl.addEventListener('click', function (e) {
        e.stopPropagation();
        if (state.mode !== 'countdown') return;
        if (els.customPopoverEl && !els.customPopoverEl.classList.contains('hidden')) {
          closePopover();
        } else {
          openPopover();
        }
      });
    }

    if (els.customCancelBtn) {
      els.customCancelBtn.addEventListener('click', closePopover);
    }

    function applyCustom() {
      const m = Math.max(0, Math.min(99, parseInt(els.customMinInput.value, 10) || 0));
      const s = Math.max(0, Math.min(59, parseInt(els.customSecInput.value, 10) || 0));
      const total = m * 60 + s;
      if (total > 0) {
        setDuration(total);
      }
      closePopover();
    }

    if (els.customApplyBtn) {
      els.customApplyBtn.addEventListener('click', applyCustom);
    }
    if (els.customPopoverEl) {
      els.customPopoverEl.addEventListener('click', function (e) {
        e.stopPropagation();
      });
      els.customPopoverEl.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          applyCustom();
        } else if (e.key === 'Escape') {
          closePopover();
        }
      });
    }
    document.addEventListener('click', closePopover);

    render();

    return {
      start: start,
      pause: pause,
      toggle: toggle,
      reset: reset,
      setMode: setMode,
      setDuration: setDuration,
      addMinute: addMinute,
      getState: function () {
        return Object.assign({}, state);
      },
    };
  };
})();
