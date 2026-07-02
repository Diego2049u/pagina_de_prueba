const STORAGE_KEY = "focusTodoClone.v1";

const DEFAULT_COLORS = [
  { name: "red", hex: "#ff5b6a" },
  { name: "orange", hex: "#ffa94d" },
  { name: "green", hex: "#4ade8a" },
  { name: "cyan", hex: "#38d9d9" },
  { name: "blue", hex: "#4aa8ff" },
  { name: "indigo", hex: "#7c8cff" },
  { name: "purple", hex: "#a680ff" },
  { name: "gray", hex: "#8b8c94" },
];

const POMO_DURATIONS = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 };

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try { return JSON.parse(raw); } catch (e) { }
  }
  return {
    projects: [
      { id: uid(), name: "Multi Cloud", color: "orange" },
      { id: uid(), name: "Bases De Datos No Estructuradas", color: "purple" },
      { id: uid(), name: "Arquitectura Y Almacenamiento De Datos", color: "gray" },
    ],
    tasks: [],          // {id, title, projectId, dueDate, estimatedMin, done, doneAt, createdAt, isEvent}
    pomoSessions: [],    // {id, date:'YYYY-MM-DD', minutes, mode, taskId}
    selectedList: "today",
    selectedProjectId: null,
  };
}

let state = loadState();

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function isSameDay(dateStr, d2) {
  return dateStr === d2;
}

function startOfWeek(date) {
  const d = new Date(date);
  const day = (d.getDay() + 6) % 7; // lunes = 0
  d.setDate(d.getDate() - day);
  d.setHours(0, 0, 0, 0);
  return d;
}

function isThisWeek(dateStr) {
  if (!dateStr) return false;
  const d = new Date(dateStr + "T00:00:00");
  const start = startOfWeek(new Date());
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return d >= start && d < end;
}

function fmtMin(totalMin) {
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h ${m}min` : `${m}min`;
}

function colorHex(name) {
  const c = DEFAULT_COLORS.find((c) => c.name === name);
  return c ? c.hex : "#8b8c94";
}

const els = {
  projectList: document.getElementById("projectList"),
  listTitle: document.getElementById("listTitle"),
  taskList: document.getElementById("taskList"),
  taskInput: document.getElementById("taskInput"),
  taskTimeBtn: document.getElementById("taskTimeBtn"),
  taskTimeLabel: document.getElementById("taskTimeLabel"),
  emptyState: document.getElementById("emptyState"),
  statEstimated: document.getElementById("statEstimated"),
  statPending: document.getElementById("statPending"),
  statElapsed: document.getElementById("statElapsed"),
  statCompleted: document.getElementById("statCompleted"),
  newProjectBtn: document.getElementById("newProjectBtn"),
  projectOverlay: document.getElementById("projectOverlay"),
  closeProject: document.getElementById("closeProject"),
  projectNameInput: document.getElementById("projectNameInput"),
  colorPicker: document.getElementById("colorPicker"),
  saveProjectBtn: document.getElementById("saveProjectBtn"),
  reportBtn: document.getElementById("reportBtn"),
  reportOverlay: document.getElementById("reportOverlay"),
  closeReport: document.getElementById("closeReport"),
  pomoTime: document.getElementById("pomoTime"),
  pomoProgress: document.getElementById("pomoProgress"),
  pomoPlay: document.getElementById("pomoPlay"),
  pomoTaskLabel: document.getElementById("pomoTaskLabel"),
  pomoSound: document.getElementById("pomoSound"),
};

let selectedColor = "red";
let pendingTaskTimeMin = 25;

function renderProjects() {
  els.projectList.innerHTML = "";
  state.projects.forEach((p) => {
    const tasks = state.tasks.filter((t) => t.projectId === p.id && !t.done);
    const totalMin = tasks.reduce((s, t) => s + (t.estimatedMin || 0), 0);

    const li = document.createElement("li");
    li.className = "project-item" + (state.selectedProjectId === p.id ? " active" : "");
    li.innerHTML = `
      <span class="dot" style="background:${colorHex(p.color)}"></span>
      <span class="p-name">${escapeHtml(p.name)}</span>
      <span class="p-counts">${totalMin}m · ${tasks.length}</span>
      <span class="p-del" data-id="${p.id}">✕</span>
    `;
    li.addEventListener("click", (e) => {
      if (e.target.classList.contains("p-del")) return;
      state.selectedProjectId = p.id;
      state.selectedList = null;
      saveState();
      renderAll();
    });
    li.querySelector(".p-del").addEventListener("click", (e) => {
      e.stopPropagation();
      if (confirm(`¿Eliminar el proyecto "${p.name}" y sus tareas?`)) {
        state.tasks = state.tasks.filter((t) => t.projectId !== p.id);
        state.projects = state.projects.filter((pr) => pr.id !== p.id);
        if (state.selectedProjectId === p.id) {
          state.selectedProjectId = null;
          state.selectedList = "today";
        }
        saveState();
        renderAll();
      }
    });
    els.projectList.appendChild(li);
  });
}

function buildColorPicker() {
  els.colorPicker.innerHTML = "";
  DEFAULT_COLORS.forEach((c) => {
    const sw = document.createElement("div");
    sw.className = "color-swatch" + (c.name === selectedColor ? " selected" : "");
    sw.style.background = c.hex;
    sw.addEventListener("click", () => {
      selectedColor = c.name;
      buildColorPicker();
    });
    els.colorPicker.appendChild(sw);
  });
}

els.newProjectBtn.addEventListener("click", () => {
  selectedColor = "red";
  els.projectNameInput.value = "";
  buildColorPicker();
  els.projectOverlay.classList.add("show");
  els.projectNameInput.focus();
});
els.closeProject.addEventListener("click", () => els.projectOverlay.classList.remove("show"));
els.projectOverlay.addEventListener("click", (e) => { if (e.target === els.projectOverlay) els.projectOverlay.classList.remove("show"); });

els.saveProjectBtn.addEventListener("click", () => {
  const name = els.projectNameInput.value.trim();
  if (!name) return;
  state.projects.push({ id: uid(), name, color: selectedColor });
  saveState();
  els.projectOverlay.classList.remove("show");
  renderAll();
});

document.querySelectorAll(".smart-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.selectedList = btn.dataset.list;
    state.selectedProjectId = null;
    saveState();
    renderAll();
  });
});

const SMART_TITLES = {
  today: "Mañana",
  week: "Esta semana",
  planned: "Planificado",
  events: "Eventos",
  completed: "Completado",
  all: "Tareas",
};

function getVisibleTasks() {
  const today = todayStr();
  if (state.selectedProjectId) {
    return state.tasks.filter((t) => t.projectId === state.selectedProjectId && !t.done);
  }
  switch (state.selectedList) {
    case "today":
      return state.tasks.filter((t) => !t.done && (t.dueDate === today || !t.dueDate));
    case "week":
      return state.tasks.filter((t) => !t.done && t.dueDate && isThisWeek(t.dueDate));
    case "planned":
      return state.tasks.filter((t) => !t.done && t.dueDate);
    case "events":
      return state.tasks.filter((t) => !t.done && t.isEvent);
    case "completed":
      return state.tasks.filter((t) => t.done);
    case "all":
    default:
      return state.tasks.filter((t) => !t.done);
  }
}

function currentListLabel() {
  if (state.selectedProjectId) {
    const p = state.projects.find((p) => p.id === state.selectedProjectId);
    return p ? p.name : "Proyecto";
  }
  return SMART_TITLES[state.selectedList] || "Tareas";
}

function renderTasks() {
  const label = currentListLabel();
  els.listTitle.textContent = label;
  els.taskInput.placeholder = `Añadir tarea en "${label}", presiona Enter para guardar`;

  const tasks = getVisibleTasks().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  els.taskList.innerHTML = "";

  tasks.forEach((t) => {
    const project = state.projects.find((p) => p.id === t.projectId);
    const li = document.createElement("li");
    li.className = "task-item" + (t.done ? " done" : "");
    li.innerHTML = `
      <span class="task-check" data-id="${t.id}">${t.done ? "✓" : ""}</span>
      <div class="t-body">
        <div class="t-title">${escapeHtml(t.title)}</div>
        <div class="t-meta">${t.estimatedMin ? t.estimatedMin + " min" : "Sin estimación"}${t.dueDate ? " · " + t.dueDate : ""}</div>
      </div>
      ${project ? `<span class="t-project-tag" style="color:${colorHex(project.color)}">${escapeHtml(project.name)}</span>` : ""}
      <span class="t-del" data-id="${t.id}">🗑</span>
    `;
    li.querySelector(".task-check").addEventListener("click", () => toggleTask(t.id));
    li.querySelector(".t-del").addEventListener("click", () => deleteTask(t.id));
    els.taskList.appendChild(li);
  });

  els.emptyState.classList.toggle("show", tasks.length === 0);
  updateStatsBar(tasks);
}

function updateStatsBar(visibleTasks) {
  const pending = visibleTasks.filter((t) => !t.done);
  const estimated = pending.reduce((s, t) => s + (t.estimatedMin || 0), 0);
  const today = todayStr();
  const completedToday = state.tasks.filter((t) => t.done && t.doneAt && t.doneAt.slice(0, 10) === today);
  const elapsedToday = state.pomoSessions
    .filter((s) => s.date === today && s.mode === "focus")
    .reduce((sum, s) => sum + s.minutes, 0);

  els.statEstimated.innerHTML = `${estimated}<small>min</small>`;
  els.statPending.textContent = pending.length;
  els.statElapsed.innerHTML = `${elapsedToday}<small>min</small>`;
  els.statCompleted.textContent = completedToday.length;
}

function toggleTask(id) {
  const t = state.tasks.find((t) => t.id === id);
  if (!t) return;
  t.done = !t.done;
  t.doneAt = t.done ? new Date().toISOString() : null;
  saveState();
  renderAll();
}

function deleteTask(id) {
  state.tasks = state.tasks.filter((t) => t.id !== id);
  saveState();
  renderAll();
}

els.taskInput.addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  const title = els.taskInput.value.trim();
  if (!title) return;
  const task = {
    id: uid(),
    title,
    projectId: state.selectedProjectId || null,
    dueDate: state.selectedList === "today" || !state.selectedList ? todayStr() : null,
    estimatedMin: pendingTaskTimeMin,
    done: false,
    doneAt: null,
    createdAt: Date.now(),
    isEvent: state.selectedList === "events",
  };
  state.tasks.push(task);
  saveState();
  els.taskInput.value = "";
  renderAll();
});

els.taskTimeBtn.addEventListener("click", () => {
  const options = [15, 25, 30, 45, 60, 90];
  const idx = options.indexOf(pendingTaskTimeMin);
  pendingTaskTimeMin = options[(idx + 1) % options.length];
  els.taskTimeLabel.textContent = `${pendingTaskTimeMin}min`;
});

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

let pomoMode = "focus";
let pomoRemaining = POMO_DURATIONS.focus;
let pomoRunning = false;
let pomoTimerId = null;
const RING_CIRCUMFERENCE = 2 * Math.PI * 54;

function updatePomoDisplay() {
  const total = POMO_DURATIONS[pomoMode];
  const min = String(Math.floor(pomoRemaining / 60)).padStart(2, "0");
  const sec = String(pomoRemaining % 60).padStart(2, "0");
  els.pomoTime.textContent = `${min}:${sec}`;
  const progress = 1 - pomoRemaining / total;
  els.pomoProgress.style.strokeDasharray = RING_CIRCUMFERENCE;
  els.pomoProgress.style.strokeDashoffset = RING_CIRCUMFERENCE * (1 - progress);
  els.pomoPlay.textContent = pomoRunning ? "⏸" : "▶";
}

function setPomoMode(mode) {
  pomoMode = mode;
  pomoRemaining = POMO_DURATIONS[mode];
  pomoRunning = false;
  clearInterval(pomoTimerId);
  document.querySelectorAll(".pomo-mode").forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
  updatePomoDisplay();
}

document.querySelectorAll(".pomo-mode").forEach((btn) => {
  btn.addEventListener("click", () => setPomoMode(btn.dataset.mode));
});

els.pomoPlay.addEventListener("click", () => {
  pomoRunning = !pomoRunning;
  if (pomoRunning) {
    pomoTimerId = setInterval(tickPomo, 1000);
  } else {
    clearInterval(pomoTimerId);
  }
  updatePomoDisplay();
});

function tickPomo() {
  pomoRemaining--;
  if (pomoRemaining <= 0) {
    completePomoSession();
    return;
  }
  updatePomoDisplay();
}

function completePomoSession() {
  clearInterval(pomoTimerId);
  pomoRunning = false;
  const minutes = Math.round(POMO_DURATIONS[pomoMode] / 60);
  state.pomoSessions.push({ id: uid(), date: todayStr(), minutes, mode: pomoMode });
  saveState();
  pomoRemaining = POMO_DURATIONS[pomoMode];
  updatePomoDisplay();
  renderTasks();
  notifyPomoDone();
}

function notifyPomoDone() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  } catch (e) { }
  alert("¡Pomodoro completado! 🎉");
}

els.reportBtn.addEventListener("click", () => {
  els.reportOverlay.classList.add("show");
  renderReport();
});
els.closeReport.addEventListener("click", () => els.reportOverlay.classList.remove("show"));
els.reportOverlay.addEventListener("click", (e) => { if (e.target === els.reportOverlay) els.reportOverlay.classList.remove("show"); });

function last7Days() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

function renderReport() {
  const today = todayStr();
  const totalMin = state.pomoSessions.filter((s) => s.mode === "focus").reduce((s, x) => s + x.minutes, 0);
  const weekMin = state.pomoSessions.filter((s) => s.mode === "focus" && isThisWeek(s.date)).reduce((s, x) => s + x.minutes, 0);
  const todayMin = state.pomoSessions.filter((s) => s.mode === "focus" && s.date === today).reduce((s, x) => s + x.minutes, 0);
  const tasksTotal = state.tasks.filter((t) => t.done).length;
  const tasksWeek = state.tasks.filter((t) => t.done && t.doneAt && isThisWeek(t.doneAt.slice(0, 10))).length;

  document.getElementById("rTotalTime").textContent = fmtMin(totalMin);
  document.getElementById("rPomoWeek").textContent = fmtMin(weekMin);
  document.getElementById("rPomoToday").textContent = fmtMin(todayMin);
  document.getElementById("rTasksTotal").textContent = tasksTotal;
  document.getElementById("rTasksWeek").textContent = tasksWeek;

  const days = last7Days();
  const focusByDay = days.map((d) =>
    state.pomoSessions.filter((s) => s.date === d && s.mode === "focus").reduce((s, x) => s + x.minutes, 0)
  );
  const tasksByDay = days.map((d) =>
    state.tasks.filter((t) => t.done && t.doneAt && t.doneAt.slice(0, 10) === d).length
  );

  drawBarChart("focusChart", days, focusByDay, "#4aa8ff", (v) => `${v}m`);
  drawBarChart("tasksChart", days, tasksByDay, "#4ade8a", (v) => `${v}`);

  const maxFocus = Math.max(0, ...focusByDay);
  const avgFocus = Math.round(focusByDay.reduce((a, b) => a + b, 0) / days.length);
  document.getElementById("focusChartMeta").textContent = `Máximo: ${maxFocus}min · Promedio: ${avgFocus}min`;

  const maxTasks = Math.max(0, ...tasksByDay);
  const avgTasks = (tasksByDay.reduce((a, b) => a + b, 0) / days.length).toFixed(1);
  document.getElementById("tasksChartMeta").textContent = `Máximo: ${maxTasks} · Promedio: ${avgTasks}`;
}

function drawBarChart(canvasId, labels, values, color, formatVal) {
  const canvas = document.getElementById(canvasId);
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const padLeft = 34, padBottom = 26, padTop = 16, padRight = 10;
  const chartW = W - padLeft - padRight;
  const chartH = H - padTop - padBottom;
  const maxVal = Math.max(1, ...values);
  const barSlot = chartW / labels.length;
  const barWidth = barSlot * 0.5;

  ctx.strokeStyle = "#33343c";
  ctx.lineWidth = 1;
  ctx.font = "11px Segoe UI, sans-serif";
  ctx.fillStyle = "#6b6c74";
  const gridLines = 4;
  for (let i = 0; i <= gridLines; i++) {
    const y = padTop + (chartH / gridLines) * i;
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(W - padRight, y);
    ctx.stroke();
    const val = Math.round(maxVal - (maxVal / gridLines) * i);
    ctx.fillText(val, 4, y + 4);
  }

  values.forEach((v, i) => {
    const barH = (v / maxVal) * chartH;
    const x = padLeft + i * barSlot + (barSlot - barWidth) / 2;
    const y = padTop + chartH - barH;
    ctx.fillStyle = color;
    roundRectFill(ctx, x, y, barWidth, barH, 4);

    ctx.fillStyle = "#9a9ba3";
    ctx.textAlign = "center";
    const label = labels[i].slice(5).replace("-", "/");
    ctx.fillText(label, x + barWidth / 2, H - 8);
  });
  ctx.textAlign = "left";
}

function roundRectFill(ctx, x, y, w, h, r) {
  if (h <= 0) return;
  r = Math.min(r, w / 2, h);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

function renderAll() {
  document.querySelectorAll(".smart-item").forEach((b) => b.classList.toggle("active", !state.selectedProjectId && b.dataset.list === state.selectedList));
  renderProjects();
  renderTasks();
  updateSidebarCounts();
}

function updateSidebarCounts() {
  const today = todayStr();
  const map = {
    today: state.tasks.filter((t) => !t.done && (t.dueDate === today || !t.dueDate)),
    week: state.tasks.filter((t) => !t.done && t.dueDate && isThisWeek(t.dueDate)),
    planned: state.tasks.filter((t) => !t.done && t.dueDate),
    events: state.tasks.filter((t) => !t.done && t.isEvent),
    completed: state.tasks.filter((t) => t.done),
    all: state.tasks.filter((t) => !t.done),
  };
  Object.keys(map).forEach((key) => {
    const el = document.getElementById(`count-${key}`);
    if (!el) return;
    const min = map[key].reduce((s, t) => s + (t.estimatedMin || 0), 0);
    el.textContent = `${min}m · ${map[key].length}`;
  });
}

if (!state.selectedList && !state.selectedProjectId) state.selectedList = "today";
setPomoMode("focus");
renderAll();