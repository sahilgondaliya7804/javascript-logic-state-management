# TaskFlow Pro — Glass Workspace To-Do App

**Developed by Sahil Gondaliya**

An industry-level, glassmorphic task management workspace built with pure **HTML5, CSS3, and Vanilla JavaScript** — zero frameworks, zero dependencies, instant offline use.

## Highlights

- **Frosted Glass Design System** — Multi-layered `backdrop-filter` glass panels with specular edge highlights, animated aurora mesh orbs, architectural grid overlay, and subtle noise texture
- **3 Switchable Glass Themes** — **Light Glass**, **Obsidian Dark Glass**, and **Aurora Glass** (persisted in `localStorage`)
- **Workspace Sidebar Navigation** — Smart views (`All Tasks`, `Today`, `Upcoming`, `Starred`, `Overdue`, `Completed`) and color-coded categories (`Personal`, `Work`, `Study`, `Health`, `Shopping`) with live badge counts; collapses to a slide-over drawer on mobile
- **List View & Kanban Board View** — Switch seamlessly between List and Kanban (`To Do`, `In Progress`, `Done`) with drag-and-drop reordering and cross-column drops
- **Subtasks / Checklists** — Expand any task to manage step-by-step subtasks with a live mini progress bar
- **Pin / Star Priorities** — Star important tasks so they float to the top of your workspace
- **Pomodoro Focus Timer** — Built-in glass modal with `25m Focus`, `5m Short Break`, and `15m Long Break`, SVG progress ring, and live sidebar timer badge
- **One-Click Demo Tasks** — Load curated sample tasks instantly to explore the full workspace
- **Full CRUD & Inline Editing** — Edit task title, note, status, priority, category, and due date inline
- **Undo Toast Notifications** — Recover deleted tasks, cleared items, or bulk status toggles
- **Search, Sort & Keyboard Shortcuts** — Instant search (`Ctrl+K` or `/`), 6 sort modes, and a dedicated Keyboard Shortcuts dialog (`?`)
- **Export / Import JSON** — Back up and restore your tasks as portable `.json` files
- **Backward Compatible Storage** — Automatically upgrades legacy `taskflow_tasks` entries to the new schema

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `N` | Focus new task input |
| `/` or `Ctrl+K` | Focus search bar |
| `V` | Toggle List / Kanban Board view |
| `T` | Open Pomodoro Focus Timer |
| `Enter` | Add task / save inline edit |
| `Esc` | Cancel edit / close modal or mobile sidebar |
| `?` | Open Keyboard Shortcuts modal |

## Project Structure

```text
javascript-todo-list-main
│
├── index.html   # Glass workspace shell, sidebar, views, and modals
├── style.css    # 3-theme glassmorphism system, aurora background & responsive layout
├── script.js    # State engine, Kanban drag & drop, subtasks, timer, import/export
└── README.md    # Documentation
```

## Author

**Developed by Sahil Gondaliya**
