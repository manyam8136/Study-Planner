(function () {
  "use strict";

  // DOM elements
  const form = document.getElementById("taskForm");
  const subjectInput = document.getElementById("subjectInput");
  const taskInput = document.getElementById("taskInput");
  const deadlineInput = document.getElementById("deadlineInput");
  const addBtn = document.getElementById("addBtn");
  const clearCompletedBtn = document.getElementById("clearCompletedBtn");
  const taskList = document.getElementById("taskList");
  const emptyState = document.getElementById("emptyState");
  const progressFill = document.getElementById("progressFill");
  const progressText = document.getElementById("progressText");
  const progressBar = document.querySelector(".progress-bar");

  const STORAGE_KEY = "studyPlanner.tasks";

  // Utilities
  function todayIso() {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    return yyyy + "-" + mm + "-" + dd;
  }

  function parseISODate(dateStr) {
    // Use midnight local time for comparisons
    const parts = dateStr.split("-").map(Number);
    const y = parts[0];
    const m = parts[1];
    const d = parts[2];
    return new Date(y, m - 1, d, 0, 0, 0, 0);
  }

  function daysUntil(dateStr) {
    const target = parseISODate(dateStr);
    const startOfToday = parseISODate(todayIso());
    const msPerDay = 24 * 60 * 60 * 1000;
    const diff = Math.floor((target - startOfToday) / msPerDay);
    return diff; // negative if overdue
  }

  function readTasks() {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) return [];
      const parsed = JSON.parse(data);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      console.warn("Failed to read tasks from localStorage", e);
      return [];
    }
  }

  function saveTasks(tasks) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (e) {
      console.warn("Failed to save tasks to localStorage", e);
    }
  }

  function sortByDeadline(tasks) {
    return tasks.slice().sort(function (a, b) {
      const aTime = parseISODate(a.deadline).getTime();
      const bTime = parseISODate(b.deadline).getTime();
      if (aTime !== bTime) return aTime - bTime;
      return (a.createdAt || 0) - (b.createdAt || 0);
    });
    }

  // CRUD operations
  function addTask(subject, title, deadline) {
    const newTask = {
      id: String(Date.now()) + "_" + Math.random().toString(36).slice(2, 8),
      subject: subject.trim(),
      title: title.trim(),
      deadline: deadline,
      completed: false,
      createdAt: Date.now(),
    };

    const tasks = readTasks();
    tasks.push(newTask);
    saveTasks(tasks);
    renderTasks();
    updateProgress();
  }

  function toggleComplete(taskId, isCompleted) {
    const tasks = readTasks();
    const idx = tasks.findIndex(function (t) { return t.id === taskId; });
    if (idx !== -1) {
      tasks[idx].completed = !!isCompleted;
      saveTasks(tasks);
      renderTasks();
      updateProgress();
    }
  }

  function deleteTask(taskId) {
    const tasks = readTasks();
    const remaining = tasks.filter(function (t) { return t.id !== taskId; });
    saveTasks(remaining);
    renderTasks();
    updateProgress();
  }

  function clearCompleted() {
    const tasks = readTasks();
    const remaining = tasks.filter(function (t) { return !t.completed; });
    saveTasks(remaining);
    renderTasks();
    updateProgress();
  }

  // Rendering
  function renderTasks() {
    const tasks = sortByDeadline(readTasks());
    taskList.innerHTML = "";

    if (tasks.length === 0) {
      emptyState.hidden = false;
      return;
    }
    emptyState.hidden = true;

    for (let i = 0; i < tasks.length; i += 1) {
      const task = tasks[i];
      const card = document.createElement("article");
      card.className = "task-card";

      // Determine state classes
      const remainingDays = daysUntil(task.deadline);
      if (task.completed) {
        card.classList.add("completed");
      } else if (remainingDays < 0) {
        card.classList.add("overdue");
      } else if (remainingDays <= 2) {
        card.classList.add("due-soon");
      }

      // Top row: subject badge + deadline
      const top = document.createElement("div");
      top.className = "task-top";

      const subject = document.createElement("span");
      subject.className = "subject-badge";
      subject.textContent = task.subject || "General";

      const deadline = document.createElement("span");
      deadline.className = "deadline";
      const dateObj = parseISODate(task.deadline);
      deadline.textContent = "Due: " + dateObj.toLocaleDateString();

      top.appendChild(subject);
      top.appendChild(deadline);

      // Title / description
      const title = document.createElement("p");
      title.className = "task-title";
      title.textContent = task.title;

      // Actions row: checkbox + delete
      const actions = document.createElement("div");
      actions.className = "task-actions";

      const left = document.createElement("div");
      left.className = "left-actions";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.setAttribute("aria-label", "Mark task completed");
      checkbox.checked = !!task.completed;
      checkbox.addEventListener("change", function () {
        toggleComplete(task.id, checkbox.checked);
      });

      const statusLabel = document.createElement("span");
      statusLabel.style.color = "#9ca3af";
      statusLabel.style.fontSize = "12px";
      statusLabel.textContent =
        checkbox.checked
          ? "Completed"
          : remainingDays < 0
            ? "Overdue"
            : remainingDays === 0
              ? "Due today"
              : remainingDays === 1
                ? "Due tomorrow"
                : "In " + remainingDays + " days";

      left.appendChild(checkbox);
      left.appendChild(statusLabel);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn delete-btn";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", function () {
        deleteTask(task.id);
      });

      actions.appendChild(left);
      actions.appendChild(delBtn);

      card.appendChild(top);
      card.appendChild(title);
      card.appendChild(actions);

      taskList.appendChild(card);
    }
  }

  function updateProgress() {
    const tasks = readTasks();
    const total = tasks.length;
    const completed = tasks.filter(function (t) { return t.completed; }).length;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);

    progressFill.style.width = String(percent) + "%";
    progressText.textContent = percent + "% complete (" + completed + "/" + total + ")";
    progressBar.setAttribute("aria-valuenow", String(percent));
  }

  // Form handling
  function setMinDateToday() {
    deadlineInput.min = todayIso();
  }

  function handleSubmit(event) {
    event.preventDefault();
    const subject = subjectInput.value.trim();
    const title = taskInput.value.trim();
    const deadline = deadlineInput.value;

    if (!subject || !title || !deadline) {
      if (!subject) subjectInput.focus();
      else if (!title) taskInput.focus();
      else if (!deadline) deadlineInput.focus();
      return;
    }

    addTask(subject, title, deadline);
    form.reset();
    setMinDateToday();
    subjectInput.focus();
  }

  // Init
  function init() {
    setMinDateToday();
    form.addEventListener("submit", handleSubmit);
    addBtn.addEventListener("click", function () { /* handled by submit */ });
    clearCompletedBtn.addEventListener("click", clearCompleted);
    renderTasks();
    updateProgress();
  }

  document.addEventListener("DOMContentLoaded", init);
})();