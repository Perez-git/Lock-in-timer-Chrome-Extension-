document.addEventListener("DOMContentLoaded", () => {
  // ===== Grab DOM elements =====
  const progressRing = document.getElementById("progress-ring");
  const timeDisplay = document.getElementById("time-display");
  const modeLabel = document.getElementById("mode-label");
  const statusEl = document.getElementById("status");

  const studyInput = document.getElementById("study-minutes");
  const breakInput = document.getElementById("break-minutes");

  const studyBtn = document.getElementById("start-study");
  const breakBtn = document.getElementById("start-break");

  // ===== Circle constants =====
  const RADIUS = 70;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
  progressRing.style.strokeDasharray = CIRCUMFERENCE;
  progressRing.style.strokeDashoffset = 0;

  let currentState = {
    mode: "idle",
    status: "idle",
    duration: 0,
    remaining: 0,
    endTime: null
  };

  // ===== Utility functions =====
  function formatTime(secs) {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, "0")}:${s
      .toString()
      .padStart(2, "0")}`;
  }

  function updateCircle(remaining, duration) {
    if (!duration || duration <= 0) {
      progressRing.style.strokeDashoffset = 0;
      return;
    }
    const fraction = remaining / duration;
    const clamped = Math.max(0, Math.min(1, fraction));
    const offset = CIRCUMFERENCE * (1 - clamped);
    progressRing.style.strokeDashoffset = offset;
  }

  function setButtonLabels() {
    // Study button text
    if (currentState.mode === "study") {
      if (currentState.status === "running") {
        studyBtn.textContent = "Pause Study";
      } else if (currentState.status === "paused") {
        studyBtn.textContent = "Resume Study";
      } else {
        studyBtn.textContent = "Start Study";
      }
    } else {
      studyBtn.textContent = "Start Study";
    }

    // Break button text
    if (currentState.mode === "break") {
      if (currentState.status === "running") {
        breakBtn.textContent = "Pause Break";
      } else if (currentState.status === "paused") {
        breakBtn.textContent = "Resume Break";
      } else {
        breakBtn.textContent = "Start Break";
      }
    } else {
      breakBtn.textContent = "Start Break";
    }
  }

  function renderFromState(state) {
    currentState = state;

    if (
      !state ||
      state.status === "idle" ||
      !state.endTime && state.remaining === 0
    ) {
      timeDisplay.textContent = "00:00";
      modeLabel.textContent = "Idle";
      progressRing.style.stroke = "#4caf50";
      updateCircle(0, 0);
      statusEl.textContent = "";
      setButtonLabels();
      return;
    }

    const remaining = state.remaining || 0;
    const duration = state.duration || remaining;

    timeDisplay.textContent = formatTime(remaining);
    modeLabel.textContent =
      state.mode === "study" ? "Study time" : "Break time";

    progressRing.style.stroke =
      state.mode === "study" ? "#4caf50" : "#2196f3";

    updateCircle(remaining, duration);

    if (remaining === 0 && state.status === "idle") {
      statusEl.textContent =
        state.mode === "study"
          ? "Study session finished! 🎉"
          : "Break finished! ✨";
    } else {
      statusEl.textContent = "";
    }

    setButtonLabels();
  }

  // ===== Communicate with background.js =====
  function requestTimerState() {
    chrome.runtime.sendMessage({ command: "getTime" }, (res) => {
      if (chrome.runtime.lastError) {
        console.log("runtime error:", chrome.runtime.lastError.message);
        return;
      }
      if (!res || !res.timerState) return;
      renderFromState(res.timerState);
    });
  }

  // Update every second
  requestTimerState();
  setInterval(requestTimerState, 1000);

  // ===== Button behavior =====

  // Study button toggles between Start / Pause / Resume for study mode
  studyBtn.addEventListener("click", () => {
    const minutes = parseInt(studyInput.value, 10);
    if (
      (currentState.mode === "idle" || currentState.mode !== "study") &&
      (isNaN(minutes) || minutes <= 0)
    ) {
      statusEl.textContent = "Enter a valid study time.";
      return;
    }

    if (currentState.mode === "study") {
      if (currentState.status === "running") {
        // Pause study
        chrome.runtime.sendMessage({ command: "pauseTimer" }, requestTimerState);
      } else if (currentState.status === "paused") {
        // Resume study
        chrome.runtime.sendMessage({ command: "resumeTimer" }, requestTimerState);
      } else {
        // Start new study
        chrome.runtime.sendMessage(
          {
            command: "startTimer",
            mode: "study",
            seconds: minutes * 60
          },
          requestTimerState
        );
      }
    } else {
      // Switch from break/idle to study
      chrome.runtime.sendMessage(
        {
          command: "startTimer",
          mode: "study",
          seconds: minutes * 60
        },
        requestTimerState
      );
    }
  });

  // Break button toggles between Start / Pause / Resume for break mode
  breakBtn.addEventListener("click", () => {
    const minutes = parseInt(breakInput.value, 10);
    if (
      (currentState.mode === "idle" || currentState.mode !== "break") &&
      (isNaN(minutes) || minutes <= 0)
    ) {
      statusEl.textContent = "Enter a valid break time.";
      return;
    }

    if (currentState.mode === "break") {
      if (currentState.status === "running") {
        // Pause break
        chrome.runtime.sendMessage({ command: "pauseTimer" }, requestTimerState);
      } else if (currentState.status === "paused") {
        // Resume break
        chrome.runtime.sendMessage({ command: "resumeTimer" }, requestTimerState);
      } else {
        // Start new break
        chrome.runtime.sendMessage(
          {
            command: "startTimer",
            mode: "break",
            seconds: minutes * 60
          },
          requestTimerState
        );
      }
    } else {
      // Switch from study/idle to break
      chrome.runtime.sendMessage(
        {
          command: "startTimer",
          mode: "break",
          seconds: minutes * 60
        },
        requestTimerState
      );
    }
  });
});
