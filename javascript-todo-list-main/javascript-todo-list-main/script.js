/* =========================================
   TASKFLOW PRO — GLASS WORKSPACE ENGINE
   Developed by Sahil Gondaliya
========================================= */

"use strict";

/* =========================================
   CONSTANTS
========================================= */

const STORAGE_KEY = "taskflow_tasks";
const THEME_KEY = "taskflow_theme";
const LAYOUT_KEY = "taskflow_layout";

const MINI_RING_CIRC = 2 * Math.PI * 22;  // ~138.23
const TIMER_RING_CIRC = 2 * Math.PI * 88; // ~552.92

const VALID_THEMES = ["light", "dark", "aurora"];
const VALID_PRIORITIES = ["low", "medium", "high"];
const VALID_STATUSES = ["todo", "in-progress", "done"];

const PRIORITY_RANK = { high: 3, medium: 2, low: 1 };
const STATUS_LABELS = { todo: "To Do", "in-progress": "In Progress", done: "Done" };
const NEXT_STATUS = { todo: "in-progress", "in-progress": "done", done: "todo" };

const CATEGORY_LABELS = {
    personal: "Personal",
    work: "Work",
    study: "Study",
    health: "Health",
    shopping: "Shopping"
};

const VIEW_META = {
    all: { title: "All Tasks", subtitle: "Everything in your glass workspace at a glance." },
    today: { title: "Today's Focus", subtitle: "Tasks scheduled for today — keep momentum high." },
    upcoming: { title: "Upcoming", subtitle: "Plan ahead with tasks due after today." },
    starred: { title: "Starred Tasks", subtitle: "Your highest-value pinned priorities." },
    overdue: { title: "Overdue", subtitle: "Needs attention — reschedule or knock these out." },
    completed: { title: "Completed", subtitle: "Celebrate your progress and finished work." }
};

/* =========================================
   STATE
========================================= */

let tasks = [];
let currentView = "all";
let currentCategory = "all";
let currentSort = "custom";
let currentLayout = "list";
let searchQuery = "";

let editingTaskId = null;
let expandedSubtasks = new Set();
let draggedTaskId = null;

let toastTimer = null;
let undoHandler = null;

/* Timer State */
let timerDurationSec = 25 * 60;
let timerRemainingSec = 25 * 60;
let timerInterval = null;
let timerRunning = false;
let timerMode = "focus";

/* =========================================
   DOM REFERENCES
========================================= */

const dom = {
    sidebar: document.getElementById("sidebar"),
    sidebarBackdrop: document.getElementById("sidebarBackdrop"),
    openSidebarBtn: document.getElementById("openSidebarBtn"),
    closeSidebarBtn: document.getElementById("closeSidebarBtn"),

    currentDate: document.getElementById("currentDate"),
    viewTitle: document.getElementById("viewTitle"),
    greetingText: document.getElementById("greetingText"),

    navAll: document.getElementById("navAll"),
    navToday: document.getElementById("navToday"),
    navUpcoming: document.getElementById("navUpcoming"),
    navStarred: document.getElementById("navStarred"),
    navOverdue: document.getElementById("navOverdue"),
    navCompleted: document.getElementById("navCompleted"),

    catPersonal: document.getElementById("catPersonal"),
    catWork: document.getElementById("catWork"),
    catStudy: document.getElementById("catStudy"),
    catHealth: document.getElementById("catHealth"),
    catShopping: document.getElementById("catShopping"),

    progressRingFill: document.getElementById("progressRingFill"),
    progressPercent: document.getElementById("progressPercent"),
    miniProgressText: document.getElementById("miniProgressText"),

    statTotal: document.getElementById("statTotal"),
    statInProgress: document.getElementById("statInProgress"),
    statCompleted: document.getElementById("statCompleted"),
    statOverdue: document.getElementById("statOverdue"),

    taskForm: document.getElementById("taskForm"),
    taskInput: document.getElementById("taskInput"),
    charCounter: document.getElementById("charCounter"),
    taskPriority: document.getElementById("taskPriority"),
    taskCategory: document.getElementById("taskCategory"),
    taskStatus: document.getElementById("taskStatus"),
    taskDueDate: document.getElementById("taskDueDate"),
    toggleNoteBtn: document.getElementById("toggleNoteBtn"),
    noteWrapper: document.getElementById("noteWrapper"),
    taskNote: document.getElementById("taskNote"),
    formError: document.getElementById("formError"),

    searchInput: document.getElementById("searchInput"),
    clearSearch: document.getElementById("clearSearch"),
    sortSelect: document.getElementById("sortSelect"),
    activeFilterTags: document.getElementById("activeFilterTags"),

    loadSampleBtn: document.getElementById("loadSampleBtn"),
    emptySampleBtn: document.getElementById("emptySampleBtn"),
    toggleAllBtn: document.getElementById("toggleAllBtn"),
    clearCompleted: document.getElementById("clearCompleted"),

    listViewSection: document.getElementById("listViewSection"),
    boardViewSection: document.getElementById("boardViewSection"),
    taskList: document.getElementById("taskList"),

    colTodo: document.getElementById("colTodo"),
    colProgress: document.getElementById("colProgress"),
    colDone: document.getElementById("colDone"),
    colCountTodo: document.getElementById("colCountTodo"),
    colCountProgress: document.getElementById("colCountProgress"),
    colCountDone: document.getElementById("colCountDone"),

    emptyState: document.getElementById("emptyState"),
    emptyTitle: document.getElementById("emptyTitle"),
    emptyDescription: document.getElementById("emptyDescription"),

    exportBtn: document.getElementById("exportBtn"),
    importInput: document.getElementById("importInput"),

    openTimerBtn: document.getElementById("openTimerBtn"),
    closeTimerBtn: document.getElementById("closeTimerBtn"),
    timerModal: document.getElementById("timerModal"),
    timerRing: document.getElementById("timerRing"),
    timerClock: document.getElementById("timerClock"),
    timerStatusLabel: document.getElementById("timerStatusLabel"),
    timerStartBtn: document.getElementById("timerStartBtn"),
    timerResetBtn: document.getElementById("timerResetBtn"),
    sidebarTimerBadge: document.getElementById("sidebarTimerBadge"),

    shortcutsBtn: document.getElementById("shortcutsBtn"),
    closeShortcutsBtn: document.getElementById("closeShortcutsBtn"),
    shortcutsModal: document.getElementById("shortcutsModal"),

    toast: document.getElementById("toast"),
    toastMessage: document.getElementById("toastMessage"),
    toastUndoBtn: document.getElementById("toastUndoBtn")
};

/* =========================================
   HELPERS
========================================= */

function generateId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
        return window.crypto.randomUUID();
    }
    return `tf_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function getOffsetISO(daysOffset = 0) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + daysOffset);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

function getTodayISO() {
    return getOffsetISO(0);
}

function getDueStatus(dueDate, completed) {
    if (!dueDate || completed) return "none";
    const today = getTodayISO();
    if (dueDate < today) return "overdue";
    if (dueDate === today) return "today";
    return "upcoming";
}

function isOverdue(task) {
    return getDueStatus(task.dueDate, task.completed) === "overdue";
}

function formatDueDate(isoDate) {
    if (!isoDate) return "";
    if (isoDate === getTodayISO()) return "Today";
    if (isoDate === getOffsetISO(1)) return "Tomorrow";
    if (isoDate === getOffsetISO(-1)) return "Yesterday";

    const [y, m, d] = isoDate.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    if (Number.isNaN(date.getTime())) return isoDate;
    const sameYear = y === new Date().getFullYear();
    return date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        ...(sameYear ? {} : { year: "numeric" })
    });
}

function formatClock(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function normalizeTask(raw) {
    if (!raw || typeof raw !== "object") return null;
    const text = typeof raw.text === "string" ? raw.text.trim() : "";
    if (!text) return null;

    let status = VALID_STATUSES.includes(raw.status) ? raw.status : null;
    if (!status) {
        status = raw.completed ? "done" : "todo";
    }
    const completed = status === "done";

    const subtasks = Array.isArray(raw.subtasks)
        ? raw.subtasks
            .filter(s => s && typeof s.text === "string" && s.text.trim())
            .map(s => ({
                id: String(s.id ?? generateId()),
                text: s.text.trim().slice(0, 100),
                done: Boolean(s.done)
            }))
        : [];

    return {
        id: String(raw.id ?? generateId()),
        text: text.slice(0, 120),
        note: typeof raw.note === "string" ? raw.note.trim().slice(0, 240) : "",
        completed,
        status,
        starred: Boolean(raw.starred),
        priority: VALID_PRIORITIES.includes(raw.priority) ? raw.priority : "medium",
        category: Object.prototype.hasOwnProperty.call(CATEGORY_LABELS, raw.category) ? raw.category : "personal",
        dueDate: typeof raw.dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.dueDate) ? raw.dueDate : "",
        subtasks,
        createdAt: typeof raw.createdAt === "number" ? raw.createdAt : Date.now()
    };
}

function createSvgIcon(paths, viewBox = "0 0 24 24") {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", viewBox);
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    paths.forEach(([tag, attrs]) => {
        const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
        Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
        svg.appendChild(el);
    });
    return svg;
}

/* =========================================
   THEME & LAYOUT PERSISTENCE
========================================= */

function applyTheme(theme) {
    const valid = VALID_THEMES.includes(theme) ? theme : "dark";
    document.documentElement.setAttribute("data-theme", valid);
    localStorage.setItem(THEME_KEY, valid);

    document.querySelectorAll("[data-set-theme]").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.setTheme === valid);
    });
}

function loadTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    applyTheme(VALID_THEMES.includes(saved) ? saved : "dark");
}

function applyLayout(layout) {
    currentLayout = layout === "board" ? "board" : "list";
    localStorage.setItem(LAYOUT_KEY, currentLayout);

    document.querySelectorAll("[data-layout]").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.layout === currentLayout);
    });

    renderAll();
}

function loadLayout() {
    const saved = localStorage.getItem(LAYOUT_KEY);
    currentLayout = saved === "board" ? "board" : "list";
    document.querySelectorAll("[data-layout]").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.layout === currentLayout);
    });
}

/* =========================================
   HEADER DATE
========================================= */

function updateHeaderDate() {
    dom.currentDate.textContent = new Date().toLocaleDateString(undefined, {
        weekday: "long",
        month: "short",
        day: "numeric"
    });
}

/* =========================================
   TOAST
========================================= */

function showToast(message, onUndo = null) {
    dom.toastMessage.textContent = message;
    undoHandler = onUndo;
    dom.toastUndoBtn.classList.toggle("hidden", !onUndo);
    dom.toast.classList.add("show");

    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, onUndo ? 5000 : 2800);
}

function hideToast() {
    dom.toast.classList.remove("show");
    undoHandler = null;
}

/* =========================================
   STORAGE
========================================= */

function loadTasks() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            tasks = [];
            return;
        }
        const parsed = JSON.parse(raw);
        tasks = Array.isArray(parsed) ? parsed.map(normalizeTask).filter(Boolean) : [];
    } catch {
        tasks = [];
    }
}

function saveTasks() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
        showToast("Storage full — unable to save changes.");
    }
}

/* =========================================
   FILTERING & SORTING
========================================= */

function getFilteredTasks() {
    const today = getTodayISO();
    const query = searchQuery.trim().toLowerCase();

    const filtered = tasks.filter(task => {
        if (currentCategory !== "all" && task.category !== currentCategory) {
            return false;
        }

        if (currentCategory === "all") {
            if (currentView === "today" && (task.dueDate !== today || task.completed)) return false;
            if (currentView === "upcoming" && (!task.dueDate || task.dueDate <= today || task.completed)) return false;
            if (currentView === "starred" && !task.starred) return false;
            if (currentView === "overdue" && !isOverdue(task)) return false;
            if (currentView === "completed" && !task.completed) return false;
        }

        if (query) {
            const subText = task.subtasks.map(s => s.text).join(" ");
            const haystack = `${task.text} ${task.note} ${subText} ${CATEGORY_LABELS[task.category]} ${STATUS_LABELS[task.status]}`.toLowerCase();
            if (!haystack.includes(query)) return false;
        }

        return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
        // Starred tasks float to the top when not sorting strictly by alpha/dueDate
        if (currentSort !== "alpha" && a.starred !== b.starred) {
            return a.starred ? -1 : 1;
        }

        switch (currentSort) {
            case "newest":
                return b.createdAt - a.createdAt;
            case "oldest":
                return a.createdAt - b.createdAt;
            case "priority": {
                const diff = PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
                return diff !== 0 ? diff : b.createdAt - a.createdAt;
            }
            case "dueDate":
                if (!a.dueDate && !b.dueDate) return b.createdAt - a.createdAt;
                if (!a.dueDate) return 1;
                if (!b.dueDate) return -1;
                return a.dueDate.localeCompare(b.dueDate);
            case "alpha":
                return a.text.localeCompare(b.text);
            default:
                return 0;
        }
    });

    return sorted;
}

/* =========================================
   STATS, SIDEBAR COUNTS & HEADER TITLE
========================================= */

function updateMetrics() {
    const today = getTodayISO();
    const total = tasks.length;
    const completed = tasks.filter(t => t.completed).length;
    const inProgress = tasks.filter(t => t.status === "in-progress").length;
    const overdue = tasks.filter(isOverdue).length;
    const starred = tasks.filter(t => t.starred).length;
    const todayCount = tasks.filter(t => t.dueDate === today && !t.completed).length;
    const upcomingCount = tasks.filter(t => t.dueDate && t.dueDate > today && !t.completed).length;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);

    dom.statTotal.textContent = total;
    dom.statInProgress.textContent = inProgress;
    dom.statCompleted.textContent = completed;
    dom.statOverdue.textContent = overdue;

    dom.navAll.textContent = total;
    dom.navToday.textContent = todayCount;
    dom.navUpcoming.textContent = upcomingCount;
    dom.navStarred.textContent = starred;
    dom.navOverdue.textContent = overdue;
    dom.navCompleted.textContent = completed;

    dom.catPersonal.textContent = tasks.filter(t => t.category === "personal").length;
    dom.catWork.textContent = tasks.filter(t => t.category === "work").length;
    dom.catStudy.textContent = tasks.filter(t => t.category === "study").length;
    dom.catHealth.textContent = tasks.filter(t => t.category === "health").length;
    dom.catShopping.textContent = tasks.filter(t => t.category === "shopping").length;

    dom.progressPercent.textContent = `${percent}%`;
    dom.miniProgressText.textContent = `${completed} of ${total} completed`;
    const offset = MINI_RING_CIRC - (percent / 100) * MINI_RING_CIRC;
    dom.progressRingFill.style.strokeDashoffset = String(offset);
    dom.progressRingFill.style.stroke = percent === 100 && total > 0 ? "var(--success)" : "var(--primary)";

    const allDone = total > 0 && completed === total;
    dom.toggleAllBtn.textContent = allDone ? "Mark All Active" : "Complete All";
    dom.toggleAllBtn.disabled = total === 0;
    dom.clearCompleted.disabled = completed === 0;
    dom.loadSampleBtn.classList.toggle("hidden", total > 0);

    // Update View Title
    if (currentCategory !== "all") {
        dom.viewTitle.textContent = CATEGORY_LABELS[currentCategory];
        dom.greetingText.textContent = `Viewing all ${CATEGORY_LABELS[currentCategory].toLowerCase()} tasks in your workspace.`;
    } else {
        const meta = VIEW_META[currentView] || VIEW_META.all;
        dom.viewTitle.textContent = meta.title;
        dom.greetingText.textContent = meta.subtitle;
    }

    // Active filter tags
    dom.activeFilterTags.innerHTML = "";
    if (currentCategory !== "all") {
        const tag = document.createElement("span");
        tag.className = "filter-tag";
        tag.textContent = `Category: ${CATEGORY_LABELS[currentCategory]}`;
        dom.activeFilterTags.appendChild(tag);
    } else if (currentView !== "all") {
        const tag = document.createElement("span");
        tag.className = "filter-tag";
        tag.textContent = `View: ${VIEW_META[currentView].title}`;
        dom.activeFilterTags.appendChild(tag);
    }
    if (searchQuery.trim()) {
        const tag = document.createElement("span");
        tag.className = "filter-tag";
        tag.textContent = `Search: "${searchQuery.trim()}"`;
        dom.activeFilterTags.appendChild(tag);
    }
}

/* =========================================
   RENDERING
========================================= */

function renderAll() {
    const visible = getFilteredTasks();
    updateMetrics();

    const showEmpty = visible.length === 0;
    dom.emptyState.classList.toggle("hidden", !showEmpty);

    if (showEmpty) {
        dom.listViewSection.classList.add("hidden");
        dom.boardViewSection.classList.add("hidden");

        const isBlankWorkspace = tasks.length === 0;
        dom.emptySampleBtn.classList.toggle("hidden", !isBlankWorkspace);

        if (isBlankWorkspace) {
            dom.emptyTitle.textContent = "Your workspace is ready";
            dom.emptyDescription.textContent = "Add your first task above, or load demo tasks to explore List, Kanban Board, Subtasks, and Focus Timer.";
        } else if (searchQuery.trim()) {
            dom.emptyTitle.textContent = "No matching tasks";
            dom.emptyDescription.textContent = "Try a different keyword or clear your search filter.";
        } else if (currentView === "overdue") {
            dom.emptyTitle.textContent = "All caught up on deadlines";
            dom.emptyDescription.textContent = "No overdue tasks right now — nice work!";
        } else {
            dom.emptyTitle.textContent = "No tasks in this view";
            dom.emptyDescription.textContent = "Switch views from the sidebar or add a new task above.";
        }
        return;
    }

    if (currentLayout === "board") {
        dom.listViewSection.classList.add("hidden");
        dom.boardViewSection.classList.remove("hidden");
        renderBoardView(visible);
    } else {
        dom.boardViewSection.classList.add("hidden");
        dom.listViewSection.classList.remove("hidden");
        renderListView(visible);
    }
}

function renderListView(visible) {
    dom.taskList.innerHTML = "";
    const canDrag = currentSort === "custom" && !searchQuery.trim() && currentCategory === "all" && currentView === "all";
    const frag = document.createDocumentFragment();
    visible.forEach(task => frag.appendChild(createListTaskItem(task, canDrag)));
    dom.taskList.appendChild(frag);
}

function buildMetaPills(task, includeSubtaskToggle = true) {
    const meta = document.createElement("div");
    meta.className = "task-meta";

    const statusPill = document.createElement("span");
    const statusClass = task.status === "done" ? "done" : task.status === "in-progress" ? "progress" : "todo";
    statusPill.className = `pill pill-status-${statusClass}`;
    statusPill.textContent = STATUS_LABELS[task.status];
    meta.appendChild(statusPill);

    const pPill = document.createElement("span");
    pPill.className = `pill pill-priority-${task.priority}`;
    pPill.textContent = task.priority.charAt(0).toUpperCase() + task.priority.slice(1);
    meta.appendChild(pPill);

    const cPill = document.createElement("span");
    cPill.className = "pill pill-category";
    cPill.textContent = CATEGORY_LABELS[task.category];
    meta.appendChild(cPill);

    if (task.dueDate) {
        const ds = getDueStatus(task.dueDate, task.completed);
        const dPill = document.createElement("span");
        dPill.className = `pill pill-due${ds === "overdue" ? " overdue" : ds === "today" ? " today" : ""}`;
        dPill.appendChild(createSvgIcon([
            ["rect", { x: "3", y: "4", width: "18", height: "18", rx: "2" }],
            ["line", { x1: "16", y1: "2", x2: "16", y2: "6" }],
            ["line", { x1: "8", y1: "2", x2: "8", y2: "6" }],
            ["line", { x1: "3", y1: "10", x2: "21", y2: "10" }]
        ]));
        const lbl = document.createElement("span");
        lbl.textContent = ds === "overdue" ? `Overdue · ${formatDueDate(task.dueDate)}` : formatDueDate(task.dueDate);
        dPill.appendChild(lbl);
        meta.appendChild(dPill);
    }

    if (includeSubtaskToggle) {
        const doneCount = task.subtasks.filter(s => s.done).length;
        const totalSub = task.subtasks.length;
        const subBtn = document.createElement("button");
        subBtn.type = "button";
        subBtn.className = "pill pill-subtask-toggle";
        subBtn.dataset.action = "toggle-subtasks";
        subBtn.textContent = totalSub > 0 ? `Subtasks ${doneCount}/${totalSub}` : "+ Subtask";
        meta.appendChild(subBtn);
    }

    return meta;
}

function createActionButtons(task) {
    const actions = document.createElement("div");
    actions.className = "task-actions";

    const starBtn = document.createElement("button");
    starBtn.type = "button";
    starBtn.className = `action-btn star-btn${task.starred ? " active" : ""}`;
    starBtn.title = task.starred ? "Unstar task" : "Star / pin task";
    starBtn.setAttribute("aria-label", starBtn.title);
    starBtn.dataset.action = "star";
    starBtn.appendChild(createSvgIcon([
        ["polygon", { points: "12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" }]
    ]));

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "action-btn edit-btn";
    editBtn.title = "Edit task";
    editBtn.setAttribute("aria-label", `Edit "${task.text}"`);
    editBtn.dataset.action = "edit";
    editBtn.appendChild(createSvgIcon([
        ["path", { d: "M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" }],
        ["path", { d: "M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" }]
    ]));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "action-btn delete-btn";
    delBtn.title = "Delete task";
    delBtn.setAttribute("aria-label", `Delete "${task.text}"`);
    delBtn.dataset.action = "delete";
    delBtn.appendChild(createSvgIcon([
        ["polyline", { points: "3 6 5 6 21 6" }],
        ["path", { d: "M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" }],
        ["path", { d: "M10 11v6" }],
        ["path", { d: "M14 11v6" }],
        ["path", { d: "M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" }]
    ]));

    actions.appendChild(starBtn);
    actions.appendChild(editBtn);
    actions.appendChild(delBtn);
    return actions;
}

function createSubtasksDrawer(task) {
    const box = document.createElement("div");
    box.className = "subtasks-box";

    if (task.subtasks.length > 0) {
        const doneCount = task.subtasks.filter(s => s.done).length;
        const pct = Math.round((doneCount / task.subtasks.length) * 100);

        const bar = document.createElement("div");
        bar.className = "subtask-progress-bar";
        const fill = document.createElement("div");
        fill.className = "subtask-progress-fill";
        fill.style.width = `${pct}%`;
        bar.appendChild(fill);
        box.appendChild(bar);

        const ul = document.createElement("ul");
        ul.className = "subtask-list";
        task.subtasks.forEach(sub => {
            const row = document.createElement("li");
            row.className = `subtask-row${sub.done ? " done" : ""}`;

            const cb = document.createElement("input");
            cb.type = "checkbox";
            cb.checked = sub.done;
            cb.addEventListener("change", () => {
                sub.done = cb.checked;
                saveTasks();
                renderAll();
            });

            const span = document.createElement("span");
            span.textContent = sub.text;

            const del = document.createElement("button");
            del.type = "button";
            del.className = "subtask-del";
            del.setAttribute("aria-label", "Remove subtask");
            del.textContent = "×";
            del.addEventListener("click", () => {
                task.subtasks = task.subtasks.filter(item => item.id !== sub.id);
                saveTasks();
                renderAll();
            });

            row.appendChild(cb);
            row.appendChild(span);
            row.appendChild(del);
            ul.appendChild(row);
        });
        box.appendChild(ul);
    }

    const form = document.createElement("form");
    form.className = "subtask-add-form";
    const input = document.createElement("input");
    input.type = "text";
    input.maxLength = 100;
    input.placeholder = "Add a checklist step...";
    const addBtn = document.createElement("button");
    addBtn.type = "submit";
    addBtn.textContent = "Add";

    form.appendChild(input);
    form.appendChild(addBtn);
    form.addEventListener("submit", e => {
        e.preventDefault();
        const val = input.value.trim();
        if (!val) return;
        task.subtasks.push({ id: generateId(), text: val, done: false });
        saveTasks();
        renderAll();
    });

    box.appendChild(form);
    return box;
}

function createListTaskItem(task, canDrag) {
    const li = document.createElement("li");
    li.className = `task-item priority-${task.priority}${task.completed ? " completed" : ""}${task.starred ? " pinned" : ""}`;
    li.dataset.id = task.id;

    const isEditing = editingTaskId === task.id;
    if (canDrag && !isEditing) li.draggable = true;

    const handle = document.createElement("div");
    handle.className = `drag-handle${canDrag && !isEditing ? "" : " disabled"}`;
    handle.title = canDrag ? "Drag to reorder" : "Switch to All Tasks + Manual sort to reorder";
    handle.appendChild(createSvgIcon([
        ["circle", { cx: "9", cy: "6", r: "1", fill: "currentColor", stroke: "none" }],
        ["circle", { cx: "15", cy: "6", r: "1", fill: "currentColor", stroke: "none" }],
        ["circle", { cx: "9", cy: "12", r: "1", fill: "currentColor", stroke: "none" }],
        ["circle", { cx: "15", cy: "12", r: "1", fill: "currentColor", stroke: "none" }],
        ["circle", { cx: "9", cy: "18", r: "1", fill: "currentColor", stroke: "none" }],
        ["circle", { cx: "15", cy: "18", r: "1", fill: "currentColor", stroke: "none" }]
    ]));

    const cbWrap = document.createElement("div");
    cbWrap.className = "checkbox-wrap";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.className = "task-checkbox";
    cb.checked = task.completed;
    cb.dataset.action = "toggle";
    cb.setAttribute("aria-label", `Toggle "${task.text}"`);
    cbWrap.appendChild(cb);

    li.appendChild(handle);
    li.appendChild(cbWrap);

    if (isEditing) {
        li.appendChild(createInlineEditForm(task));
        return li;
    }

    const content = document.createElement("div");
    content.className = "task-content";

    const text = document.createElement("span");
    text.className = "task-text";
    text.textContent = task.text;
    text.title = "Double-click to edit";
    text.dataset.action = "dbl-edit";
    content.appendChild(text);

    if (task.note) {
        const note = document.createElement("p");
        note.className = "task-note";
        note.textContent = task.note;
        content.appendChild(note);
    }

    content.appendChild(buildMetaPills(task, true));

    if (expandedSubtasks.has(task.id)) {
        content.appendChild(createSubtasksDrawer(task));
    }

    li.appendChild(content);
    li.appendChild(createActionButtons(task));
    return li;
}

function renderBoardView(visible) {
    dom.colTodo.innerHTML = "";
    dom.colProgress.innerHTML = "";
    dom.colDone.innerHTML = "";

    let cTodo = 0;
    let cProg = 0;
    let cDone = 0;

    visible.forEach(task => {
        const card = createKanbanCard(task);
        if (task.status === "in-progress") {
            dom.colProgress.appendChild(card);
            cProg++;
        } else if (task.status === "done") {
            dom.colDone.appendChild(card);
            cDone++;
        } else {
            dom.colTodo.appendChild(card);
            cTodo++;
        }
    });

    dom.colCountTodo.textContent = cTodo;
    dom.colCountProgress.textContent = cProg;
    dom.colCountDone.textContent = cDone;
}

function createKanbanCard(task) {
    const card = document.createElement("article");
    card.className = `kanban-card priority-${task.priority}${task.completed ? " completed" : ""}`;
    card.dataset.id = task.id;
    card.draggable = editingTaskId !== task.id;

    if (editingTaskId === task.id) {
        card.appendChild(createInlineEditForm(task));
        return card;
    }

    const top = document.createElement("div");
    top.className = "kanban-card-top";

    const title = document.createElement("span");
    title.className = "task-text";
    title.textContent = task.text;
    title.dataset.action = "dbl-edit";

    const starBtn = document.createElement("button");
    starBtn.type = "button";
    starBtn.className = `action-btn star-btn${task.starred ? " active" : ""}`;
    starBtn.dataset.action = "star";
    starBtn.setAttribute("aria-label", task.starred ? "Unstar task" : "Star task");
    starBtn.appendChild(createSvgIcon([
        ["polygon", { points: "12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" }]
    ]));

    top.appendChild(title);
    top.appendChild(starBtn);
    card.appendChild(top);

    if (task.note) {
        const note = document.createElement("p");
        note.className = "task-note";
        note.textContent = task.note;
        card.appendChild(note);
    }

    card.appendChild(buildMetaPills(task, false));

    if (task.subtasks.length > 0) {
        const doneCount = task.subtasks.filter(s => s.done).length;
        const barWrap = document.createElement("div");
        barWrap.className = "subtask-progress-bar";
        const fill = document.createElement("div");
        fill.className = "subtask-progress-fill";
        fill.style.width = `${Math.round((doneCount / task.subtasks.length) * 100)}%`;
        barWrap.appendChild(fill);
        card.appendChild(barWrap);
    }

    const footer = document.createElement("div");
    footer.className = "kanban-card-footer";

    const next = NEXT_STATUS[task.status];
    const moveBtn = document.createElement("button");
    moveBtn.type = "button";
    moveBtn.className = "kanban-status-btn";
    moveBtn.dataset.action = "cycle-status";
    moveBtn.textContent = `→ ${STATUS_LABELS[next]}`;

    const miniActions = document.createElement("div");
    miniActions.className = "task-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "action-btn edit-btn";
    editBtn.dataset.action = "edit";
    editBtn.setAttribute("aria-label", "Edit task");
    editBtn.appendChild(createSvgIcon([
        ["path", { d: "M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" }],
        ["path", { d: "M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" }]
    ]));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "action-btn delete-btn";
    delBtn.dataset.action = "delete";
    delBtn.setAttribute("aria-label", "Delete task");
    delBtn.appendChild(createSvgIcon([
        ["polyline", { points: "3 6 5 6 21 6" }],
        ["path", { d: "M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" }]
    ]));

    miniActions.appendChild(editBtn);
    miniActions.appendChild(delBtn);

    footer.appendChild(moveBtn);
    footer.appendChild(miniActions);
    card.appendChild(footer);

    return card;
}

function createInlineEditForm(task) {
    const form = document.createElement("form");
    form.className = "inline-edit-form";

    const textInput = document.createElement("input");
    textInput.type = "text";
    textInput.className = "edit-input";
    textInput.value = task.text;
    textInput.maxLength = 120;
    textInput.required = true;

    const noteInput = document.createElement("textarea");
    noteInput.className = "edit-note";
    noteInput.value = task.note;
    noteInput.maxLength = 240;
    noteInput.placeholder = "Optional note...";

    const row = document.createElement("div");
    row.className = "edit-meta-row";

    const statusSel = document.createElement("select");
    VALID_STATUSES.forEach(s => {
        const opt = document.createElement("option");
        opt.value = s;
        opt.textContent = STATUS_LABELS[s];
        opt.selected = task.status === s;
        statusSel.appendChild(opt);
    });

    const pSel = document.createElement("select");
    VALID_PRIORITIES.forEach(p => {
        const opt = document.createElement("option");
        opt.value = p;
        opt.textContent = p.charAt(0).toUpperCase() + p.slice(1);
        opt.selected = task.priority === p;
        pSel.appendChild(opt);
    });

    const cSel = document.createElement("select");
    Object.entries(CATEGORY_LABELS).forEach(([k, v]) => {
        const opt = document.createElement("option");
        opt.value = k;
        opt.textContent = v;
        opt.selected = task.category === k;
        cSel.appendChild(opt);
    });

    const dInput = document.createElement("input");
    dInput.type = "date";
    dInput.value = task.dueDate;

    const btns = document.createElement("div");
    btns.className = "edit-buttons";
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "btn-cancel";
    cancelBtn.textContent = "Cancel";
    const saveBtn = document.createElement("button");
    saveBtn.type = "submit";
    saveBtn.className = "btn-save";
    saveBtn.textContent = "Save";
    btns.appendChild(cancelBtn);
    btns.appendChild(saveBtn);

    row.appendChild(statusSel);
    row.appendChild(pSel);
    row.appendChild(cSel);
    row.appendChild(dInput);
    row.appendChild(btns);

    form.appendChild(textInput);
    form.appendChild(noteInput);
    form.appendChild(row);

    const cancel = () => {
        editingTaskId = null;
        renderAll();
    };

    form.addEventListener("submit", e => {
        e.preventDefault();
        const clean = textInput.value.trim();
        if (!clean) {
            textInput.focus();
            showToast("Task title cannot be empty.");
            return;
        }
        task.text = clean;
        task.note = noteInput.value.trim();
        task.status = statusSel.value;
        task.completed = task.status === "done";
        task.priority = pSel.value;
        task.category = cSel.value;
        task.dueDate = dInput.value;
        editingTaskId = null;
        saveTasks();
        renderAll();
        showToast("Task updated.");
    });

    cancelBtn.addEventListener("click", cancel);
    form.addEventListener("keydown", e => {
        if (e.key === "Escape") {
            e.preventDefault();
            cancel();
        }
    });

    requestAnimationFrame(() => {
        textInput.focus();
        textInput.setSelectionRange(textInput.value.length, textInput.value.length);
    });

    return form;
}

/* =========================================
   CRUD ACTIONS
========================================= */

function findTask(id) {
    return tasks.find(t => t.id === id);
}

function createTask({ text, priority, category, status, dueDate, note }) {
    const newTask = {
        id: generateId(),
        text: text.trim(),
        note: note.trim(),
        status,
        completed: status === "done",
        starred: false,
        priority,
        category,
        dueDate,
        subtasks: [],
        createdAt: Date.now()
    };
    tasks.unshift(newTask);
    saveTasks();
    renderAll();
    showToast("Task added to workspace.");
}

function toggleTaskCompleted(id) {
    const task = findTask(id);
    if (!task) return;
    task.completed = !task.completed;
    task.status = task.completed ? "done" : "todo";
    saveTasks();
    renderAll();
    if (task.completed) showToast("Task completed!");
}

function toggleStar(id) {
    const task = findTask(id);
    if (!task) return;
    task.starred = !task.starred;
    saveTasks();
    renderAll();
}

function cycleTaskStatus(id) {
    const task = findTask(id);
    if (!task) return;
    task.status = NEXT_STATUS[task.status];
    task.completed = task.status === "done";
    saveTasks();
    renderAll();
    showToast(`Moved to ${STATUS_LABELS[task.status]}`);
}

function deleteTask(id) {
    const idx = tasks.findIndex(t => t.id === id);
    if (idx === -1) return;
    const removed = tasks[idx];
    tasks.splice(idx, 1);
    expandedSubtasks.delete(id);
    if (editingTaskId === id) editingTaskId = null;
    saveTasks();
    renderAll();

    showToast("Task deleted.", () => {
        tasks.splice(Math.min(idx, tasks.length), 0, removed);
        saveTasks();
        renderAll();
    });
}

function toggleAllTasks() {
    if (tasks.length === 0) return;
    const snapshot = tasks.map(t => ({ id: t.id, status: t.status, completed: t.completed }));
    const markDone = tasks.some(t => !t.completed);
    tasks.forEach(t => {
        t.completed = markDone;
        t.status = markDone ? "done" : "todo";
    });
    saveTasks();
    renderAll();
    showToast(markDone ? "All tasks marked done." : "All tasks marked active.", () => {
        snapshot.forEach(s => {
            const t = findTask(s.id);
            if (t) {
                t.status = s.status;
                t.completed = s.completed;
            }
        });
        saveTasks();
        renderAll();
    });
}

function clearCompletedTasks() {
    const count = tasks.filter(t => t.completed).length;
    if (count === 0) return;
    const snapshot = [...tasks];
    tasks = tasks.filter(t => !t.completed);
    saveTasks();
    renderAll();
    showToast(`Cleared ${count} completed task${count > 1 ? "s" : ""}.`, () => {
        tasks = snapshot;
        saveTasks();
        renderAll();
    });
}

function loadDemoTasks() {
    const now = Date.now();
    const demo = [
        {
            id: generateId(),
            text: "Finalize glassmorphic portfolio design",
            note: "Refine hero lighting, responsive cards, and theme transitions.",
            status: "in-progress",
            completed: false,
            starred: true,
            priority: "high",
            category: "work",
            dueDate: getTodayISO(),
            subtasks: [
                { id: generateId(), text: "Test Dark, Light & Aurora modes", done: true },
                { id: generateId(), text: "Polish mobile navigation drawer", done: true },
                { id: generateId(), text: "Run Lighthouse accessibility pass", done: false }
            ],
            createdAt: now - 40000
        },
        {
            id: generateId(),
            text: "Complete JavaScript async/await module",
            note: "Review Promises, fetch error handling, and Promise.all patterns.",
            status: "todo",
            completed: false,
            starred: true,
            priority: "high",
            category: "study",
            dueDate: getOffsetISO(1),
            subtasks: [
                { id: generateId(), text: "Read MDN async patterns", done: true },
                { id: generateId(), text: "Build mini API fetcher demo", done: false }
            ],
            createdAt: now - 30000
        },
        {
            id: generateId(),
            text: "Evening workout & stretching routine",
            note: "45 min cardio + core strength session.",
            status: "todo",
            completed: false,
            starred: false,
            priority: "medium",
            category: "health",
            dueDate: getTodayISO(),
            subtasks: [],
            createdAt: now - 20000
        },
        {
            id: generateId(),
            text: "Buy desk lamp and mechanical keyboard mat",
            note: "",
            status: "todo",
            completed: false,
            starred: false,
            priority: "low",
            category: "shopping",
            dueDate: getOffsetISO(3),
            subtasks: [],
            createdAt: now - 15000
        },
        {
            id: generateId(),
            text: "Push TaskFlow Pro update to GitHub",
            note: "Commit new glass UI, Kanban board, subtasks, and Pomodoro timer.",
            status: "done",
            completed: true,
            starred: false,
            priority: "medium",
            category: "work",
            dueDate: getOffsetISO(-1),
            subtasks: [
                { id: generateId(), text: "Update README documentation", done: true },
                { id: generateId(), text: "Verify JSON export/import", done: true }
            ],
            createdAt: now - 50000
        }
    ];
    tasks = [...demo, ...tasks];
    saveTasks();
    renderAll();
    showToast("Demo tasks loaded — try Board view!");
}

/* =========================================
   EXPORT & IMPORT
========================================= */

function exportTasks() {
    if (tasks.length === 0) {
        showToast("No tasks to export.");
        return;
    }
    const payload = {
        app: "TaskFlow Pro",
        developer: "Sahil Gondaliya",
        exportedAt: new Date().toISOString(),
        tasks
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `taskflow-pro-backup-${getTodayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Workspace exported as JSON.");
}

function importTasks(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        try {
            const parsed = JSON.parse(String(reader.result));
            const list = Array.isArray(parsed) ? parsed : parsed?.tasks;
            if (!Array.isArray(list)) {
                showToast("Invalid backup format.");
                return;
            }
            const normalized = list.map(normalizeTask).filter(Boolean);
            if (normalized.length === 0) {
                showToast("No valid tasks found.");
                return;
            }
            const seen = new Set(tasks.map(t => t.id));
            normalized.forEach(item => {
                if (seen.has(item.id)) item.id = generateId();
                tasks.push(item);
            });
            saveTasks();
            renderAll();
            showToast(`Imported ${normalized.length} task${normalized.length > 1 ? "s" : ""}.`);
        } catch {
            showToast("Failed to parse JSON file.");
        }
    };
    reader.readAsText(file);
}

/* =========================================
   POMODORO FOCUS TIMER
========================================= */

function updateTimerUI() {
    const formatted = formatClock(timerRemainingSec);
    dom.timerClock.textContent = formatted;
    dom.sidebarTimerBadge.textContent = formatted;

    const fraction = timerDurationSec > 0 ? timerRemainingSec / timerDurationSec : 0;
    const offset = TIMER_RING_CIRC * (1 - fraction);
    dom.timerRing.style.strokeDashoffset = String(offset);

    dom.timerStartBtn.textContent = timerRunning ? "Pause" : (timerRemainingSec < timerDurationSec ? "Resume" : "Start");
    dom.timerStatusLabel.textContent = timerRunning
        ? (timerMode === "focus" ? "Deep focus active" : "Break in progress")
        : (timerRemainingSec === 0 ? "Session complete!" : "Ready to focus");
}

function setTimerMode(minutes, mode) {
    stopTimer();
    timerMode = mode;
    timerDurationSec = minutes * 60;
    timerRemainingSec = timerDurationSec;

    document.querySelectorAll(".timer-mode").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.mode === mode);
    });
    updateTimerUI();
}

function stopTimer() {
    timerRunning = false;
    clearInterval(timerInterval);
    timerInterval = null;
}

function toggleTimer() {
    if (timerRunning) {
        stopTimer();
        updateTimerUI();
        return;
    }

    if (timerRemainingSec === 0) {
        timerRemainingSec = timerDurationSec;
    }

    timerRunning = true;
    updateTimerUI();

    timerInterval = setInterval(() => {
        timerRemainingSec -= 1;
        if (timerRemainingSec <= 0) {
            timerRemainingSec = 0;
            stopTimer();
            updateTimerUI();
            showToast(timerMode === "focus" ? "Focus session complete! Take a break." : "Break finished — back to focus!");
            return;
        }
        updateTimerUI();
    }, 1000);
}

/* =========================================
   SIDEBAR & MODALS
========================================= */

function openSidebar() {
    dom.sidebar.classList.add("open");
    dom.sidebarBackdrop.classList.remove("hidden");
}

function closeSidebar() {
    dom.sidebar.classList.remove("open");
    dom.sidebarBackdrop.classList.add("hidden");
}

function openModal(modal) {
    modal.classList.remove("hidden");
}

function closeAllModals() {
    dom.timerModal.classList.add("hidden");
    dom.shortcutsModal.classList.add("hidden");
}

/* =========================================
   SHARED TASK ACTION DELEGATION
========================================= */

function handleTaskAreaClick(event) {
    const actionEl = event.target.closest("[data-action]");
    if (!actionEl) return;

    const container = actionEl.closest("[data-id]");
    if (!container) return;

    const id = container.dataset.id;
    const action = actionEl.dataset.action;

    if (action === "star") toggleStar(id);
    if (action === "edit") {
        editingTaskId = id;
        renderAll();
    }
    if (action === "delete") deleteTask(id);
    if (action === "cycle-status") cycleTaskStatus(id);
    if (action === "toggle-subtasks") {
        if (expandedSubtasks.has(id)) expandedSubtasks.delete(id);
        else expandedSubtasks.add(id);
        renderAll();
    }
}

function handleTaskAreaDblClick(event) {
    const target = event.target.closest("[data-action='dbl-edit']");
    if (!target) return;
    const container = target.closest("[data-id]");
    if (!container) return;
    editingTaskId = container.dataset.id;
    renderAll();
}

/* =========================================
   DRAG & DROP (LIST + KANBAN)
========================================= */

function setupDragAndDrop() {
    // List drag reorder
    dom.taskList.addEventListener("dragstart", e => {
        const item = e.target.closest(".task-item");
        if (!item || !item.draggable) return;
        draggedTaskId = item.dataset.id;
        item.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", draggedTaskId);
    });

    dom.taskList.addEventListener("dragover", e => {
        if (!draggedTaskId) return;
        e.preventDefault();
        const target = e.target.closest(".task-item");
        dom.taskList.querySelectorAll(".drag-over").forEach(el => el.classList.remove("drag-over"));
        if (target && target.dataset.id !== draggedTaskId) target.classList.add("drag-over");
    });

    dom.taskList.addEventListener("drop", e => {
        if (!draggedTaskId) return;
        e.preventDefault();
        const target = e.target.closest(".task-item");
        dom.taskList.querySelectorAll(".drag-over").forEach(el => el.classList.remove("drag-over"));
        if (!target || target.dataset.id === draggedTaskId) return;

        const from = tasks.findIndex(t => t.id === draggedTaskId);
        const to = tasks.findIndex(t => t.id === target.dataset.id);
        if (from === -1 || to === -1) return;
        const [moved] = tasks.splice(from, 1);
        tasks.splice(to, 0, moved);
        saveTasks();
        renderAll();
    });

    dom.taskList.addEventListener("dragend", () => {
        draggedTaskId = null;
        dom.taskList.querySelectorAll(".dragging, .drag-over").forEach(el => el.classList.remove("dragging", "drag-over"));
    });

    // Kanban drag across columns
    dom.boardViewSection.addEventListener("dragstart", e => {
        const card = e.target.closest(".kanban-card");
        if (!card || !card.draggable) return;
        draggedTaskId = card.dataset.id;
        card.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", draggedTaskId);
    });

    dom.boardViewSection.addEventListener("dragend", () => {
        draggedTaskId = null;
        document.querySelectorAll(".dragging, .drop-active").forEach(el => el.classList.remove("dragging", "drop-active"));
    });

    document.querySelectorAll(".column-dropzone").forEach(zone => {
        zone.addEventListener("dragover", e => {
            if (!draggedTaskId) return;
            e.preventDefault();
            zone.classList.add("drop-active");
        });

        zone.addEventListener("dragleave", e => {
            if (!zone.contains(e.relatedTarget)) zone.classList.remove("drop-active");
        });

        zone.addEventListener("drop", e => {
            if (!draggedTaskId) return;
            e.preventDefault();
            zone.classList.remove("drop-active");
            const task = findTask(draggedTaskId);
            const newStatus = zone.dataset.status;
            if (!task || !VALID_STATUSES.includes(newStatus) || task.status === newStatus) return;

            task.status = newStatus;
            task.completed = newStatus === "done";
            saveTasks();
            renderAll();
            showToast(`Moved to ${STATUS_LABELS[newStatus]}`);
        });
    });
}

/* =========================================
   EVENT BINDINGS
========================================= */

function bindEvents() {
    // Theme switcher
    document.querySelectorAll("[data-set-theme]").forEach(btn => {
        btn.addEventListener("click", () => applyTheme(btn.dataset.setTheme));
    });

    // Layout switcher
    document.querySelectorAll("[data-layout]").forEach(btn => {
        btn.addEventListener("click", () => applyLayout(btn.dataset.layout));
    });

    // Mobile sidebar
    dom.openSidebarBtn.addEventListener("click", openSidebar);
    dom.closeSidebarBtn.addEventListener("click", closeSidebar);
    dom.sidebarBackdrop.addEventListener("click", closeSidebar);

    // Sidebar smart views
    document.querySelectorAll(".nav-item[data-view]").forEach(btn => {
        btn.addEventListener("click", () => {
            currentView = btn.dataset.view;
            currentCategory = "all";
            document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active"));
            btn.classList.add("active");
            closeSidebar();
            renderAll();
        });
    });

    // Sidebar categories
    document.querySelectorAll(".nav-item[data-cat]").forEach(btn => {
        btn.addEventListener("click", () => {
            currentCategory = btn.dataset.cat;
            currentView = "all";
            document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active"));
            btn.classList.add("active");
            closeSidebar();
            renderAll();
        });
    });

    // Composer
    dom.taskInput.addEventListener("input", () => {
        const len = dom.taskInput.value.length;
        dom.charCounter.textContent = `${len}/120`;
        dom.charCounter.classList.toggle("near-limit", len >= 100);
        if (len > 0) dom.formError.classList.add("hidden");
    });

    dom.toggleNoteBtn.addEventListener("click", () => {
        const open = dom.noteWrapper.classList.toggle("hidden") === false;
        dom.toggleNoteBtn.setAttribute("aria-expanded", String(open));
        dom.toggleNoteBtn.textContent = open ? "− Hide note" : "+ Note / Details";
        if (open) dom.taskNote.focus();
    });

    dom.taskForm.addEventListener("submit", e => {
        e.preventDefault();
        const text = dom.taskInput.value.trim();
        if (!text) {
            dom.formError.textContent = "Please enter a task title first.";
            dom.formError.classList.remove("hidden");
            dom.taskInput.focus();
            return;
        }
        createTask({
            text,
            priority: dom.taskPriority.value,
            category: dom.taskCategory.value,
            status: dom.taskStatus.value,
            dueDate: dom.taskDueDate.value,
            note: dom.taskNote.value
        });
        dom.taskInput.value = "";
        dom.taskNote.value = "";
        dom.charCounter.textContent = "0/120";
        dom.charCounter.classList.remove("near-limit");
        dom.formError.classList.add("hidden");
        dom.taskInput.focus();
    });

    // Search & sort
    dom.searchInput.addEventListener("input", () => {
        searchQuery = dom.searchInput.value;
        dom.clearSearch.classList.toggle("hidden", !searchQuery);
        renderAll();
    });

    dom.clearSearch.addEventListener("click", () => {
        searchQuery = "";
        dom.searchInput.value = "";
        dom.clearSearch.classList.add("hidden");
        dom.searchInput.focus();
        renderAll();
    });

    dom.sortSelect.addEventListener("change", () => {
        currentSort = dom.sortSelect.value;
        renderAll();
    });

    // Bulk & demo actions
    dom.toggleAllBtn.addEventListener("click", toggleAllTasks);
    dom.clearCompleted.addEventListener("click", clearCompletedTasks);
    dom.loadSampleBtn.addEventListener("click", loadDemoTasks);
    dom.emptySampleBtn.addEventListener("click", loadDemoTasks);

    // Export / Import
    dom.exportBtn.addEventListener("click", exportTasks);
    dom.importInput.addEventListener("change", () => {
        const file = dom.importInput.files?.[0];
        importTasks(file);
        dom.importInput.value = "";
    });

    // Task area delegation (List + Board)
    dom.taskList.addEventListener("click", handleTaskAreaClick);
    dom.taskList.addEventListener("dblclick", handleTaskAreaDblClick);
    dom.taskList.addEventListener("change", e => {
        if (!e.target.matches(".task-checkbox")) return;
        const item = e.target.closest("[data-id]");
        if (item) toggleTaskCompleted(item.dataset.id);
    });

    dom.boardViewSection.addEventListener("click", handleTaskAreaClick);
    dom.boardViewSection.addEventListener("dblclick", handleTaskAreaDblClick);

    // Timer modal
    dom.openTimerBtn.addEventListener("click", () => {
        closeSidebar();
        openModal(dom.timerModal);
    });
    dom.closeTimerBtn.addEventListener("click", () => dom.timerModal.classList.add("hidden"));
    dom.timerModal.addEventListener("click", e => {
        if (e.target === dom.timerModal) dom.timerModal.classList.add("hidden");
    });

    document.querySelectorAll(".timer-mode").forEach(btn => {
        btn.addEventListener("click", () => setTimerMode(Number(btn.dataset.minutes), btn.dataset.mode));
    });
    dom.timerStartBtn.addEventListener("click", toggleTimer);
    dom.timerResetBtn.addEventListener("click", () => {
        stopTimer();
        timerRemainingSec = timerDurationSec;
        updateTimerUI();
    });

    // Shortcuts modal
    dom.shortcutsBtn.addEventListener("click", () => openModal(dom.shortcutsModal));
    dom.closeShortcutsBtn.addEventListener("click", () => dom.shortcutsModal.classList.add("hidden"));
    dom.shortcutsModal.addEventListener("click", e => {
        if (e.target === dom.shortcutsModal) dom.shortcutsModal.classList.add("hidden");
    });

    // Toast undo
    dom.toastUndoBtn.addEventListener("click", () => {
        if (typeof undoHandler === "function") {
            const fn = undoHandler;
            hideToast();
            fn();
        }
    });

    // Global keyboard shortcuts
    document.addEventListener("keydown", e => {
        const tag = document.activeElement?.tagName;
        const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

        if (e.key === "Escape") {
            closeAllModals();
            closeSidebar();
            return;
        }

        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
            e.preventDefault();
            dom.searchInput.focus();
            return;
        }

        if (typing) return;

        if (e.key === "/") {
            e.preventDefault();
            dom.searchInput.focus();
        } else if (e.key.toLowerCase() === "n") {
            e.preventDefault();
            dom.taskInput.focus();
        } else if (e.key.toLowerCase() === "v") {
            applyLayout(currentLayout === "list" ? "board" : "list");
        } else if (e.key.toLowerCase() === "t") {
            openModal(dom.timerModal);
        } else if (e.key === "?") {
            openModal(dom.shortcutsModal);
        }
    });

    setupDragAndDrop();
}

/* =========================================
   INITIALIZE
========================================= */

loadTheme();
loadLayout();
updateHeaderDate();
loadTasks();
updateTimerUI();
bindEvents();
renderAll();
