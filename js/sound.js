(function () {
  const STORAGE_MUTE_KEY = 'class_points_muted_v1';
  const PENTATONIC_OFFSETS = [0, 2, 4, 7, 9, 12, 14, 16, 19];

  let audioCtx = null;
  let muted = false;
  let alarmIntervalId = null;

  try {
    muted = localStorage.getItem(STORAGE_MUTE_KEY) === '1';
  } catch (err) {
    muted = false;
  }

  function ensureContext() {
    if (muted) return null;
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;

    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function playTone(freq, startOffsetSec, durationSec, type, volume) {
    const ctx = ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + (startOffsetSec || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const peak = typeof volume === 'number' ? volume : 0.14;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  function semitoneFreq(baseHz, semitones) {
    return baseHz * Math.pow(2, semitones / 12);
  }

  window.SoundFX = {
    isMuted: function () {
      return muted;
    },

    setMuted: function (value) {
      muted = Boolean(value);
      try {
        localStorage.setItem(STORAGE_MUTE_KEY, muted ? '1' : '0');
      } catch (err) {
        // 忽略無痕模式儲存限制
      }
      return muted;
    },

    toggleMute: function () {
      return this.setMuted(!muted);
    },

    playAdd: function (newScore) {
      try {
        const idx = Math.max(
          0,
          Math.min(PENTATONIC_OFFSETS.length - 1, (newScore || 1) - 1)
        );
        const freq = semitoneFreq(523.25, PENTATONIC_OFFSETS[idx]);
        playTone(freq, 0, 0.14, 'triangle', 0.14);
      } catch (err) {}
    },

    playSub: function () {
      try {
        playTone(329.63, 0, 0.08, 'sine', 0.1);
        playTone(246.94, 0.05, 0.1, 'sine', 0.09);
      } catch (err) {}
    },

    playClassBonus: function () {
      try {
        playTone(523.25, 0, 0.12, 'triangle', 0.12);
        playTone(659.25, 0.08, 0.15, 'triangle', 0.13);
        playTone(783.99, 0.16, 0.22, 'triangle', 0.14);
      } catch (err) {}
    },

    playTimerDone: function () {
      try {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach(function (hz, i) {
          playTone(hz, i * 0.14, 0.44, 'triangle', 0.22);
          playTone(hz * 2, i * 0.14, 0.26, 'sine', 0.08);
        });
      } catch (err) {}
    },

    startTimerAlarm: function () {
      this.stopTimerAlarm();
      this.playTimerDone();
      const self = this;
      alarmIntervalId = window.setInterval(function () {
        self.playTimerDone();
      }, 1450);
    },

    stopTimerAlarm: function () {
      if (alarmIntervalId !== null) {
        window.clearInterval(alarmIntervalId);
        alarmIntervalId = null;
      }
    },

    isAlarmRinging: function () {
      return alarmIntervalId !== null;
    },

    playTick: function () {
      try {
        playTone(820, 0, 0.04, 'triangle', 0.07);
      } catch (err) {}
    },

    playPickerWin: function () {
      try {
        playTone(587.33, 0, 0.16, 'triangle', 0.16);
        playTone(880, 0.09, 0.2, 'triangle', 0.17);
        playTone(1174.66, 0.18, 0.36, 'triangle', 0.18);
      } catch (err) {}
    },

    playEndClass: function () {
      try {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach(function (hz, i) {
          playTone(hz, i * 0.09, 0.3, 'triangle', 0.14);
        });
      } catch (err) {}
    },
  };
})();
