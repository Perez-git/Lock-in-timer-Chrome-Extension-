let timerState = {
  mode: "idle",      // "idle" | "study" | "break"
  status: "idle",    // "idle" | "running" | "paused"
  duration: 0,       // total seconds
  remaining: 0,      // updated as it runs/pauses
  endTime: null      // timestamp when it should hit 0 (only when running)
};

const ALARM_NAME = "timerTick";

function saveState() {
  chrome.storage.local.set({ timerState });
}

function restoreState() {
  chrome.storage.local.get("timerState", (data) => {
    if (data && data.timerState) {
      timerState = data.timerState;

      // If it was running, recreate the alarm
      if (timerState.status === "running" && timerState.endTime) {
        chrome.alarms.create(ALARM_NAME, { periodInMinutes: 1 / 60 });
      }
    }
  });
}

restoreState();

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.command === "startTimer") {
    const now = Date.now();
    timerState.mode = msg.mode;                 // "study" or "break"
    timerState.status = "running";
    timerState.duration = msg.seconds;
    timerState.remaining = msg.seconds;
    timerState.endTime = now + msg.seconds * 1000;

    chrome.alarms.create(ALARM_NAME, { periodInMinutes: 1 / 60 });
    saveState();
    sendResponse({ ok: true, timerState });
  }

  if (msg.command === "pauseTimer") {
    if (timerState.status === "running" && timerState.endTime) {
      const now = Date.now();
      timerState.remaining = Math.max(
        0,
        Math.floor((timerState.endTime - now) / 1000)
      );
      timerState.status = "paused";
      timerState.endTime = null;
      chrome.alarms.clear(ALARM_NAME);
      saveState();
    }
    sendResponse({ ok: true, timerState });
  }

  if (msg.command === "resumeTimer") {
    if (timerState.status === "paused" && timerState.remaining > 0) {
      const now = Date.now();
      timerState.status = "running";
      timerState.endTime = now + timerState.remaining * 1000;
      chrome.alarms.create(ALARM_NAME, { periodInMinutes: 1 / 60 });
      saveState();
    }
    sendResponse({ ok: true, timerState });
  }

  if (msg.command === "resetTimer") {
    chrome.alarms.clear(ALARM_NAME);
    timerState = {
      mode: "idle",
      status: "idle",
      duration: 0,
      remaining: 0,
      endTime: null
    };
    saveState();
    sendResponse({ ok: true, timerState });
  }

  if (msg.command === "getTime") {
    // Update remaining if running
    if (timerState.status === "running" && timerState.endTime) {
      const now = Date.now();
      timerState.remaining = Math.max(
        0,
        Math.floor((timerState.endTime - now) / 1000)
      );
      if (timerState.remaining === 0) {
        // Auto-finish
        chrome.alarms.clear(ALARM_NAME);
        timerState.status = "idle";
        timerState.mode = "idle";
        timerState.duration = 0;
        timerState.endTime = null;
      }
      saveState();
    }
    sendResponse({ ok: true, timerState });
  }

  return true; // keep sendResponse async-safe
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== ALARM_NAME) return;

  if (timerState.status !== "running" || !timerState.endTime) {
    return;
  }

  const now = Date.now();
  const remaining = Math.max(
    0,
    Math.floor((timerState.endTime - now) / 1000)
  );

  timerState.remaining = remaining;

  if (remaining <= 0) {
    chrome.alarms.clear(ALARM_NAME);
    timerState.status = "idle";
    timerState.mode = "idle";
    timerState.duration = 0;
    timerState.endTime = null;
  }

  saveState();
});
