import { coursesData, lmsDataLoading, userState } from '../utils/store.js'
import { escapeHtml, linkifyText, showToast } from '../components/uiHelpers.js'
import {
  deleteCourse,
  deleteCourseDocument,
  deleteCourseTask,
  createCourseTask,
  fetchCourseMembers,
  getCourseDocumentUrl,
  getTaskSubmissionUrl,
  leaveCourse,
  removeCourseStudent,
  submitCourseTask,
  setCourseTaskPublished,
  updateCourse,
  updateCourseDocument,
  updateCourseTask,
  uploadCourseDocument,
} from '../services/lms.js'
import { openTaskDetail, openMaterialDetail } from './detailScreen.js'

let selectedCourseId = null
let courseMembers = []
let memberRequestId = 0

function selectedCourse() {
  return coursesData.find((course) => course.id === selectedCourseId)
}

function formatDueDate(value) {
  if (!value) return 'No deadline'
  return new Date(value).toLocaleString([], {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function formatTimelineDue(value) {
  if (!value) return 'No due date'
  const due = new Date(value)
  if (Number.isNaN(due.getTime())) return 'No due date'
  const now = new Date()
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startDue = new Date(due.getFullYear(), due.getMonth(), due.getDate())
  const dayDiff = Math.round((startDue - startToday) / 86_400_000)
  const time = due.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if (dayDiff === 0) return `Today, ${time}`
  if (dayDiff === 1) return `Tomorrow, ${time}`
  if (dayDiff === -1) return `Yesterday, ${time}`
  return due.toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

function timelineGroupForTask(task) {
  if (!task.dueAt) return 'No due date'
  const due = new Date(task.dueAt)
  if (Number.isNaN(due.getTime())) return 'No due date'
  const now = new Date()
  if (due.getTime() <= now.getTime()) return 'Overdue'
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startDue = new Date(due.getFullYear(), due.getMonth(), due.getDate())
  const dayDiff = Math.round((startDue - startToday) / 86_400_000)
  if (dayDiff <= 7) return 'This week'
  if (dayDiff <= 14) return 'Next week'
  return 'Later'
}

function localDateTimeInputValue(value) {
  if (!value) return ''
  const date = new Date(value)
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
}

function taskDeadlineState(value) {
  const timestamp = new Date(value).getTime()
  if (!Number.isFinite(timestamp) || timestamp <= Date.now()) {
    return { label: 'Overdue', overdue: true }
  }
  const days = Math.ceil((timestamp - Date.now()) / 86_400_000)
  return { label: `Due in ${days} ${days === 1 ? 'day' : 'days'}`, overdue: false }
}

function validateTaskForm(form, showErrors = true) {
  const title = form.elements.namedItem('title').value.trim()
  const dueValue = form.elements.namedItem('dueAt').value
  const dueTime = new Date(dueValue).getTime()
  const titleValid = Boolean(title)
  const dueValid = Boolean(dueValue) && Number.isFinite(dueTime) && dueTime > Date.now()
  const titleError = form.querySelector('[data-task-field-error="title"]')
  const dueError = form.querySelector('[data-task-field-error="dueAt"]')

  if (titleError) {
    titleError.textContent = 'Task title is required.'
    titleError.classList.toggle('hidden', titleValid || !showErrors)
  }
  if (dueError) {
    dueError.textContent = dueValue ? 'Choose a deadline in the future.' : 'Due date is required.'
    dueError.classList.toggle('hidden', dueValid || !showErrors)
  }

  const valid = titleValid && dueValid
  form.querySelector('button[type="submit"]').disabled = !valid
  return valid
}

function setCourseTab(tab) {
  document.querySelectorAll('[data-course-detail-tab]').forEach((button) => {
    const active = button.dataset.courseDetailTab === tab
    button.classList.toggle('bg-elevora-purple', active)
    button.classList.toggle('text-white', active)
    button.classList.toggle('text-elevora-inkMuted', !active)
  })
  document.getElementById('course-files-panel')?.classList.toggle('hidden', tab !== 'materials')
  document.getElementById('course-tasks-panel')?.classList.toggle('hidden', tab !== 'tasks')
  document.getElementById('course-people-panel')?.classList.toggle('hidden', tab !== 'people')
}

export function courseDetailScreenTemplate() {
  return `
    <section class="screen bg-elevora-surface" id="screen-course-detail" aria-label="Course details">
      <header class="shrink-0 flex items-center gap-3 px-5 pt-4 pb-3 border-b border-[#E5E0F0]">
        <button type="button" id="course-detail-back" aria-label="Back to courses" class="w-10 h-10 rounded-xl bg-white border border-[#E5E0F0] text-elevora-ink flex items-center justify-center">
          <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/><path d="M9 12h12"/></svg>
        </button>
        <div class="min-w-0">
          <p class="text-[11px] text-elevora-inkMuted">Course workspace</p>
          <p class="font-display text-sm font-bold text-elevora-ink truncate" id="course-detail-header-title">Course</p>
        </div>
      </header>

      <div class="flex-1 overflow-y-auto no-scrollbar px-5 pb-6">
        <div id="course-detail-content">
          <div class="bg-white rounded-2xl p-4 border border-[#E5E0F0] shadow-card mt-4">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <h1 id="course-detail-title" class="font-display text-lg font-extrabold text-elevora-ink break-words"></h1>
                <p id="course-detail-description" class="text-xs text-elevora-inkMuted mt-1"></p>
              </div>
              <div id="course-detail-join-code" class="hidden shrink-0"></div>
            </div>
            <div id="course-owner-actions" class="hidden gap-2 mt-4">
              <button type="button" id="course-edit-toggle" class="flex-1 min-h-[40px] rounded-xl border border-[#E5E0F0] bg-elevora-surface text-xs font-bold text-elevora-ink">Edit Course</button>
              <button type="button" id="course-delete" class="flex-1 min-h-[40px] rounded-xl border border-red-200 bg-red-50 text-xs font-bold text-red-700">Delete Course</button>
            </div>
            <form id="edit-course-form" class="hidden mt-4 flex-col gap-2">
              <input name="title" type="text" maxlength="200" required aria-label="Course title" aria-describedby="edit-course-title-error" class="w-full min-h-[42px] px-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs focus:outline-none focus:border-elevora-purple" />
              <p id="edit-course-title-error" class="hidden text-[11px] text-red-600" role="alert"></p>
              <textarea name="description" rows="3" aria-label="Course description" placeholder="Description (optional)" class="w-full p-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs focus:outline-none focus:border-elevora-purple"></textarea>
              <div class="flex gap-2">
                <button type="button" id="course-edit-cancel" class="flex-1 min-h-[40px] rounded-xl border border-[#E5E0F0] text-xs font-bold text-elevora-ink">Cancel</button>
                <button type="submit" class="flex-1 min-h-[40px] rounded-xl bg-elevora-purple text-xs font-bold text-white">Save Changes</button>
              </div>
            </form>
          </div>

          <div class="mt-4 flex gap-2 rounded-xl bg-[#EAE6F4] p-1" role="tablist" aria-label="Course sections">
            <button type="button" data-course-detail-tab="materials" role="tab" aria-selected="true" class="flex-1 min-h-[38px] rounded-lg bg-elevora-purple px-3 text-xs font-bold text-white">Materials</button>
            <button type="button" data-course-detail-tab="tasks" role="tab" aria-selected="false" class="flex-1 min-h-[38px] rounded-lg px-3 text-xs font-bold text-elevora-inkMuted">Tasks</button>
            <button type="button" data-course-detail-tab="people" role="tab" aria-selected="false" class="flex-1 min-h-[38px] rounded-lg px-3 text-xs font-bold text-elevora-inkMuted">People</button>
          </div>

          <div id="course-files-panel" class="mt-4">
            <div id="course-upload-section" class="hidden mb-3">
              <button type="button" id="course-upload-toggle" class="w-full min-h-[44px] rounded-xl bg-elevora-purple text-xs font-bold text-white shadow-btn">+ Upload Course File</button>
              <form id="course-detail-upload-form" class="hidden mt-2 flex-col gap-2 rounded-2xl border border-[#E5E0F0] bg-white p-4 shadow-card">
                <h2 class="font-display text-sm font-bold text-elevora-ink">Upload a Course File</h2>
                <input name="file" type="file" accept=".pdf,.ppt,.pptx,.doc,.docx,.jpg,.jpeg,.png" required class="w-full text-[11px] text-elevora-ink file:mr-2 file:rounded-lg file:border-0 file:bg-elevora-purpleLight file:px-3 file:py-2 file:font-bold file:text-elevora-purple" />
                <input name="title" type="text" maxlength="200" required placeholder="File title" aria-label="File title" class="w-full min-h-[40px] px-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs focus:outline-none focus:border-elevora-purple" />
                <textarea name="description" rows="2" placeholder="Description (optional)" aria-label="File description" class="w-full p-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs focus:outline-none focus:border-elevora-purple"></textarea>
                <button type="submit" disabled class="w-full min-h-[42px] rounded-xl bg-elevora-purple text-xs font-bold text-white disabled:opacity-50">Upload to Course</button>
                <button type="button" id="course-upload-cancel" class="w-full min-h-[40px] rounded-xl border border-[#E5E0F0] text-xs font-bold text-elevora-ink">Cancel</button>
              </form>
            </div>
            <div id="course-detail-documents" class="flex flex-col gap-3"></div>
          </div>

          <div id="course-tasks-panel" class="hidden mt-4">
            <div id="course-task-create-section" class="hidden mb-3">
              <button type="button" id="course-task-create-toggle" class="w-full min-h-[44px] rounded-xl bg-elevora-purple text-xs font-bold text-white shadow-btn">+ Create Task</button>
              <form id="course-task-create-form" class="hidden mt-2 flex-col gap-2 rounded-2xl border border-[#E5E0F0] bg-white p-4 shadow-card">
                <h2 class="font-display text-sm font-bold text-elevora-ink">Create a Task</h2>
                <input name="title" type="text" maxlength="200" required placeholder="Task title" aria-label="Task title" aria-describedby="course-task-title-error" class="w-full min-h-[40px] px-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs focus:outline-none focus:border-elevora-purple" />
                <p id="course-task-title-error" data-task-field-error="title" class="hidden text-[11px] text-red-600" role="alert"></p>
                <textarea name="description" rows="3" placeholder="Instructions (optional)" aria-label="Task instructions" class="w-full p-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs focus:outline-none focus:border-elevora-purple"></textarea>
                <label class="text-[11px] font-semibold text-elevora-inkMuted">Due date and time
                  <input name="dueAt" type="datetime-local" required aria-describedby="course-task-due-error" class="mt-1 w-full min-h-[40px] px-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs text-elevora-ink" />
                </label>
                <p id="course-task-due-error" data-task-field-error="dueAt" class="hidden text-[11px] text-red-600" role="alert"></p>
                <button type="submit" disabled class="w-full min-h-[42px] rounded-xl bg-elevora-purple text-xs font-bold text-white disabled:opacity-50">Create Task</button>
                <button type="button" id="course-task-create-cancel" class="w-full min-h-[40px] rounded-xl border border-[#E5E0F0] text-xs font-bold text-elevora-ink">Cancel</button>
              </form>
            </div>
            <div id="course-detail-tasks" class="flex flex-col gap-3"></div>
          </div>

          <div id="course-people-panel" class="hidden mt-4">
            <div id="course-detail-members" class="flex flex-col gap-2"></div>
          </div>
        </div>
        <div id="course-detail-empty" class="hidden mt-6 rounded-2xl border border-dashed border-[#DCD5EE] bg-white p-5 text-center">
          <p class="font-display text-sm font-bold text-elevora-ink">Course unavailable</p>
          <p class="text-xs text-elevora-inkMuted mt-1">This course may have been deleted or you no longer have access.</p>
        </div>
      </div>
    </section>
  `
}

export function renderCourseDetail() {
  const content = document.getElementById('course-detail-content')
  if (!content) return

  const course = selectedCourse()
  const empty = document.getElementById('course-detail-empty')
  content.classList.toggle('hidden', !course)
  empty?.classList.toggle('hidden', Boolean(course))
  if (!course) return

  document.getElementById('course-detail-header-title').textContent = course.title
  document.getElementById('course-detail-title').textContent = course.title
  document.getElementById('course-detail-description').innerHTML = linkifyText(course.description || '')

  const ownerActions = document.getElementById('course-owner-actions')
  const isProfessor = userState.role === 'Professor'
  ownerActions.classList.toggle('hidden', !isProfessor)
  ownerActions.classList.toggle('flex', isProfessor)
  document.getElementById('course-upload-section').classList.toggle('hidden', userState.role !== 'Professor')

  const joinCode = document.getElementById('course-detail-join-code')
  if (course.joinCode && userState.role === 'Professor') {
    joinCode.className = 'shrink-0'
    joinCode.innerHTML = `
      <button type="button" data-course-copy-code="${escapeHtml(course.joinCode)}" class="rounded-xl bg-elevora-purpleSoft px-3 py-2 text-[10px] font-bold text-elevora-purple">
        Join code<br /><span class="text-sm tracking-wider">${escapeHtml(course.joinCode)}</span>
      </button>
    `
  } else {
    joinCode.className = 'hidden'
    joinCode.innerHTML = ''
  }

  const editForm = document.getElementById('edit-course-form')
  const editToggle = document.getElementById('course-edit-toggle')
  editToggle.textContent = editForm.classList.contains('hidden') ? 'Edit Course' : 'Close Editor'
  if (editForm.classList.contains('hidden')) {
    editForm.elements.namedItem('title').value = course.title
    editForm.elements.namedItem('description').value = course.description || ''
  }

  const documents = document.getElementById('course-detail-documents')
  documents.innerHTML = course.documents?.length
    ? course.documents.map((document) => `
      <article data-course-material-open="${escapeHtml(document.id)}" class="cursor-pointer bg-white rounded-2xl p-3.5 border border-[#E5E0F0] shadow-card">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-elevora-purpleLight text-elevora-purple flex items-center justify-center shrink-0 text-[10px] font-extrabold">${escapeHtml(document.fileType)}</div>
          <div class="min-w-0 flex-1">
            <p class="text-xs font-bold text-elevora-ink truncate">${escapeHtml(document.title)}</p>
            <p class="text-[10px] text-elevora-inkMuted mt-0.5">${escapeHtml(document.uploadedAt || '')}</p>
            ${document.description ? `<p class="text-[11px] text-elevora-inkMuted mt-1">${linkifyText(document.description)}</p>` : ''}
          </div>
          <button type="button" data-course-document-open="${escapeHtml(document.id)}" class="shrink-0 rounded-lg bg-elevora-purple px-3 py-2 text-[10px] font-bold text-white">Open</button>
        </div>
        ${isProfessor ? `
          <div class="flex gap-2 mt-3">
            <button type="button" data-course-document-edit="${escapeHtml(document.id)}" class="flex-1 min-h-[36px] rounded-lg border border-[#E5E0F0] text-[10px] font-bold text-elevora-ink">Edit / Replace</button>
            <button type="button" data-course-document-delete="${escapeHtml(document.id)}" class="flex-1 min-h-[36px] rounded-lg border border-red-200 bg-red-50 text-[10px] font-bold text-red-700">Delete</button>
          </div>
          <form data-course-document-form="${escapeHtml(document.id)}" class="hidden mt-3 flex-col gap-2 border-t border-[#F1EEF8] pt-3">
            <input name="title" type="text" maxlength="200" required value="${escapeHtml(document.title)}" aria-label="Material title" class="w-full min-h-[40px] px-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs" />
            <textarea name="description" rows="2" placeholder="Description (optional)" aria-label="Material description" class="w-full p-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs">${escapeHtml(document.description || '')}</textarea>
            <label class="text-[10px] font-semibold text-elevora-inkMuted">Optional replacement file
              <input name="file" type="file" accept=".pdf,.ppt,.pptx,.doc,.docx,.jpg,.jpeg,.png" class="mt-1 w-full text-[10px]" />
            </label>
            <button type="submit" class="min-h-[38px] rounded-lg bg-elevora-purple text-[10px] font-bold text-white">Save Material</button>
          </form>
        ` : ''}
      </article>
    `).join('')
    : '<div class="rounded-2xl border border-dashed border-[#DCD5EE] bg-white p-5 text-center text-xs text-elevora-inkMuted">No files have been uploaded to this course yet.</div>'

  document.getElementById('course-task-create-section').classList.toggle('hidden', !isProfessor)
  const taskContainer = document.getElementById('course-detail-tasks')
  if (lmsDataLoading) {
    taskContainer.innerHTML = '<div class="h-28 animate-pulse rounded-2xl bg-white"></div><div class="h-28 animate-pulse rounded-2xl bg-white"></div>'
  } else if (!course.tasks?.length) {
    taskContainer.innerHTML = `<div class="rounded-2xl border border-dashed border-[#DCD5EE] bg-white p-5 text-center">
      <p class="font-display text-sm font-bold text-elevora-ink">No tasks yet</p>
      <p class="mt-1 text-xs text-elevora-inkMuted">${isProfessor ? 'Post a task with a due date for your students.' : 'Your professor has not posted any tasks yet.'}</p>
    </div>`
  } else {
    const studentCount = courseMembers.filter((member) => member.member_role === 'student').length
    const groups = new Map([
      ['Overdue', []],
      ['This week', []],
      ['Next week', []],
      ['Later', []],
      ['No due date', []],
    ])

    const ownCompleted = []
    course.tasks.forEach((task) => {
      const ownSubmission = (task.submissions || []).find((submission) => submission.studentId === userState.id)
      if (!isProfessor && ownSubmission) {
        ownCompleted.push(task)
        return
      }
      groups.get(timelineGroupForTask(task)).push(task)
    })

    const sortTasks = (tasks) => [...tasks].sort((a, b) => {
      if (!a.dueAt) return 1
      if (!b.dueAt) return -1
      return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime()
    })

    const renderTaskRow = (task) => {
      const submissions = task.submissions || []
      const ownSubmission = submissions.find((submission) => submission.studentId === userState.id)
      const dueTime = task.dueAt ? new Date(task.dueAt).getTime() : null
      const overdue = dueTime !== null && dueTime <= Date.now()
      let status = 'Not submitted'
      let statusClass = 'text-amber-800'
      if (isProfessor) {
        status = `${submissions.length}/${studentCount} submitted`
        statusClass = submissions.length ? 'text-green-700' : 'text-elevora-inkMuted'
      } else if (ownSubmission) {
        const late = dueTime !== null && new Date(ownSubmission.submittedAt).getTime() > dueTime
        status = late ? 'Submitted late' : 'Submitted'
        statusClass = late ? 'text-red-700' : 'text-green-700'
      } else if (overdue) {
        status = 'Overdue'
        statusClass = 'text-red-700'
      }

      return `
        <article id="course-task-${escapeHtml(task.id)}" data-task-open="${escapeHtml(task.id)}" class="cursor-pointer border-b border-[#F1EEF8] bg-white px-3.5 py-3 last:border-0 first:rounded-t-2xl last:rounded-b-2xl hover:bg-elevora-surface">
          <div class="flex items-start gap-3">
            <div class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-elevora-purpleLight text-elevora-purple">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h6M9 11h6M9 15h4"/></svg>
            </div>
            <div class="min-w-0 flex-1">
              <h3 class="break-words text-xs font-bold text-elevora-ink">${escapeHtml(task.title)}</h3>
              ${task.description ? `<p class="mt-1 line-clamp-1 text-[10px] text-elevora-inkMuted">${escapeHtml(task.description)}</p>` : ''}
              <p class="mt-1 text-[10px] font-bold ${statusClass}">${escapeHtml(status)}</p>
            </div>
            <div class="shrink-0 text-right">
              <p class="max-w-[118px] break-words text-[10px] font-bold ${overdue ? 'text-red-700' : 'text-elevora-purple'}">${escapeHtml(formatTimelineDue(task.dueAt))}</p>
              <span class="mt-1 block text-[14px] leading-none text-elevora-inkMuted">›</span>
            </div>
          </div>
        </article>
      `
    }

    const visibleGroups = ['Overdue', 'This week', 'Next week', 'Later', 'No due date'].filter((name) => name === 'No due date' || name === 'This week' || name === 'Next week' || name === 'Later' || groups.get(name).length)
    taskContainer.innerHTML = visibleGroups.map((name) => {
      const tasks = sortTasks(groups.get(name))
      const open = name !== 'Later' && name !== 'No due date'
      return `<details class="mb-2 rounded-2xl border border-[#E5E0F0] bg-white shadow-card" ${open ? 'open' : ''}>
        <summary class="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-bold ${name === 'Overdue' ? 'text-red-700' : 'text-elevora-ink'}">
          <span>${name}</span>
          <span class="text-xs font-bold text-elevora-inkMuted">${tasks.length} <span class="ml-1">⌄</span></span>
        </summary>
        ${tasks.length ? `<div>${tasks.map(renderTaskRow).join('')}</div>` : '<p class="px-4 pb-4 text-xs text-elevora-inkMuted">No tasks.</p>'}
      </details>`
    }).join('') + (ownCompleted.length && !isProfessor ? `
      <details class="mt-2 rounded-2xl border border-[#E5E0F0] bg-white shadow-card">
        <summary class="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-bold text-elevora-ink">
          <span>Completed</span>
          <span class="text-xs font-bold text-elevora-inkMuted">${ownCompleted.length} <span class="ml-1">⌄</span></span>
        </summary>
        <div>${sortTasks(ownCompleted).map(renderTaskRow).join('')}</div>
      </details>
    ` : '')
  }

  const taskCreateForm = document.getElementById('course-task-create-form')
  if (taskCreateForm) {
    taskCreateForm.elements.namedItem('dueAt').min = localDateTimeInputValue(Date.now() + 60_000)
    validateTaskForm(taskCreateForm, false)
  }
  taskContainer.querySelectorAll('[data-task-edit-form]').forEach((form) => {
    form.elements.namedItem('dueAt').min = localDateTimeInputValue(Date.now() + 60_000)
    validateTaskForm(form, false)
  })

  const students = courseMembers.filter((member) => member.member_role === 'student')
  const professor = courseMembers.find((member) => member.member_role === 'instructor')
  const isCourseOwner = isProfessor && professor?.is_current_user
  const membersContainer = document.getElementById('course-detail-members')
  membersContainer.innerHTML = `
    ${professor ? `
      <div class="bg-white rounded-2xl p-4 border border-[#E5E0F0] shadow-card">
        <p class="text-[10px] uppercase tracking-wide text-elevora-inkMuted mb-2">Professor</p>
        <p class="text-sm font-bold text-elevora-ink">${escapeHtml(professor.member_name || 'Professor')}</p>
        ${professor.is_current_user ? '<p class="text-[10px] text-elevora-purple font-semibold mt-1">You</p>' : ''}
      </div>
    ` : ''}
    <div class="bg-white rounded-2xl p-4 border border-[#E5E0F0] shadow-card">
      <div class="flex items-center justify-between mb-3">
        <p class="text-xs font-bold text-elevora-ink">Students</p>
        <span class="text-[10px] font-bold text-elevora-inkMuted">${students.length}</span>
      </div>
      ${students.length
        ? `<div class="flex flex-col divide-y divide-[#F1EEF8]">${students.map((student) => `
          <div class="flex items-center gap-2 py-2 first:pt-0 last:pb-0">
            <div class="w-8 h-8 rounded-full bg-elevora-purpleLight text-elevora-purple flex items-center justify-center text-[10px] font-bold">${escapeHtml((student.member_name || 'S').trim().slice(0, 1).toUpperCase())}</div>
            <p class="min-w-0 flex-1 break-words text-xs font-semibold text-elevora-ink">${escapeHtml(student.member_name || 'Student')}</p>
            ${student.is_current_user ? '<span class="ml-auto text-[10px] text-elevora-purple font-semibold">You</span>' : ''}
            ${isCourseOwner && !student.is_current_user ? `<button type="button" data-remove-course-student="${escapeHtml(student.member_id)}" data-student-name="${escapeHtml(student.member_name || 'Student')}" class="shrink-0 px-2 py-1 text-[10px] font-bold text-red-600">Remove</button>` : ''}
          </div>
        `).join('')}</div>`
        : '<p class="text-[11px] text-elevora-inkMuted">No students have joined this course yet.</p>'}
    </div>
    ${userState.role === 'Student' ? '<button type="button" data-leave-course class="w-full min-h-[40px] rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-700">Leave Course</button>' : ''}
    ${!courseMembers.length ? '<p class="text-[11px] text-elevora-inkMuted text-center">Loading course members...</p>' : ''}
  `
}

export async function refreshSelectedCourseMembers() {
  if (!selectedCourseId) return
  const courseId = selectedCourseId
  const requestId = ++memberRequestId
  try {
    const members = await fetchCourseMembers(courseId)
    if (requestId !== memberRequestId || selectedCourseId !== courseId) return
    courseMembers = members
    renderCourseDetail()
  } catch (error) {
    if (requestId !== memberRequestId || selectedCourseId !== courseId) return
    showToast(error.message || 'Could not load course members.')
  }
}

export async function openCourseDetail(courseId, goToScreen, tab = 'materials') {
  if (!coursesData.some((course) => course.id === courseId)) {
    showToast('This course is no longer available.')
    return
  }
  selectedCourseId = courseId
  courseMembers = []
  renderCourseDetail()
  setCourseTab(tab)
  goToScreen('course-detail')
  await refreshSelectedCourseMembers()
}

export function clearSelectedCourse() {
  selectedCourseId = null
  courseMembers = []
  memberRequestId += 1
}

export function getSelectedCourseId() {
  return selectedCourseId
}

export function initCourseScreen(goToScreen, refreshLmsData, switchToTab) {
  const screen = document.getElementById('screen-course-detail')

  document.getElementById('course-detail-back')?.addEventListener('click', () => {
    goToScreen('dashboard')
  })

  document.getElementById('course-upload-toggle')?.addEventListener('click', () => {
    const form = document.getElementById('course-detail-upload-form')
    form?.classList.toggle('hidden')
    form?.classList.toggle('flex')
  })

  document.getElementById('course-upload-cancel')?.addEventListener('click', () => {
    const form = document.getElementById('course-detail-upload-form')
    form?.classList.add('hidden')
    form?.classList.remove('flex')
  })

  document.getElementById('course-task-create-toggle')?.addEventListener('click', () => {
    const form = document.getElementById('course-task-create-form')
    form?.classList.toggle('hidden')
    form?.classList.toggle('flex')
  })

  document.getElementById('course-task-create-cancel')?.addEventListener('click', () => {
    const form = document.getElementById('course-task-create-form')
    form?.classList.add('hidden')
    form?.classList.remove('flex')
  })

  document.getElementById('edit-course-form')?.addEventListener('input', (event) => {
    const title = event.currentTarget.elements.namedItem('title').value.trim()
    const error = document.getElementById('edit-course-title-error')
    error.textContent = 'Course title is required.'
    error.classList.toggle('hidden', Boolean(title))
    event.currentTarget.querySelector('button[type="submit"]').disabled = !title
  })

  screen?.addEventListener('input', (event) => {
    const form = event.target.closest('#course-task-create-form, [data-task-edit-form]')
    if (form) validateTaskForm(form)
  })

  screen?.addEventListener('click', (event) => {
    if (!event.target.closest('[data-create-first-task]')) return
    const form = document.getElementById('course-task-create-form')
    form?.classList.remove('hidden')
    form?.classList.add('flex')
    form?.elements.namedItem('title')?.focus()
  })

  screen?.querySelectorAll('[data-course-detail-tab]').forEach((button) => {
    button.addEventListener('click', () => {
      button.setAttribute('aria-selected', 'true')
      screen.querySelectorAll('[data-course-detail-tab]').forEach((otherButton) => {
        if (otherButton !== button) otherButton.setAttribute('aria-selected', 'false')
      })
      setCourseTab(button.dataset.courseDetailTab)
    })
  })

  document.getElementById('course-edit-toggle')?.addEventListener('click', () => {
    const form = document.getElementById('edit-course-form')
    const shouldShow = form.classList.contains('hidden')
    form.classList.toggle('hidden', !shouldShow)
    form.classList.toggle('flex', shouldShow)
    renderCourseDetail()
  })

  document.getElementById('course-edit-cancel')?.addEventListener('click', () => {
    const form = document.getElementById('edit-course-form')
    form.classList.add('hidden')
    form.classList.remove('flex')
    renderCourseDetail()
  })

  document.getElementById('edit-course-form')?.addEventListener('submit', async (event) => {
    event.preventDefault()
    const course = selectedCourse()
    if (!course) return
    const form = event.currentTarget
    const button = form.querySelector('button[type="submit"]')
    const originalLabel = button.textContent
    button.disabled = true
    button.textContent = 'Saving...'
    try {
      await updateCourse(
        course.id,
        form.elements.namedItem('title').value,
        form.elements.namedItem('description').value
      )
      form.classList.add('hidden')
      form.classList.remove('flex')
      await refreshLmsData()
      showToast('Course details updated.')
    } catch (error) {
      showToast(error.message || 'Could not update the course.')
    } finally {
      button.textContent = originalLabel
      button.disabled = false
    }
  })

  document.getElementById('course-delete')?.addEventListener('click', async (event) => {
    const course = selectedCourse()
    if (!course) return
    const confirmed = window.confirm(
      `Delete "${course.title}"? Its tasks, submissions, enrollments, and uploaded materials will be removed and cannot be undone.`
    )
    if (!confirmed) return

    const button = event.currentTarget
    const originalLabel = button.textContent
    button.disabled = true
    button.textContent = 'Deleting...'
    try {
      await deleteCourse(course.id, course.documents?.map((document) => document.storagePath))
      clearSelectedCourse()
      goToScreen('dashboard')
      await refreshLmsData()
      showToast('Course deleted.')
    } catch (error) {
      if (error.courseDeleted) {
        clearSelectedCourse()
        goToScreen('dashboard')
        await refreshLmsData()
      }
      showToast(error.message || 'Could not delete the course.')
    } finally {
      button.textContent = originalLabel
      button.disabled = false
    }
  })

  document.getElementById('course-detail-upload-form')?.addEventListener('submit', async (event) => {
    event.preventDefault()
    const course = selectedCourse()
    if (!course) return
    const form = event.currentTarget
    const button = form.querySelector('button[type="submit"]')
    const originalLabel = button.textContent
    button.disabled = true
    button.textContent = 'Uploading...'
    try {
      await uploadCourseDocument({
        courseId: course.id,
        file: form.elements.namedItem('file').files?.[0],
        title: form.elements.namedItem('title').value,
        description: form.elements.namedItem('description').value,
      })
      form.reset()
      button.disabled = true
      await refreshLmsData()
      showToast('File uploaded to the course.')
    } catch {
      showToast('Upload failed. Please try again.')
    } finally {
      button.textContent = originalLabel
      button.disabled = !form.elements.namedItem('file').files?.length
    }
  })

  document.getElementById('course-detail-upload-form')?.elements
    .namedItem('file')?.addEventListener('change', (event) => {
      const button = document.querySelector('#course-detail-upload-form button[type="submit"]')
      if (button) button.disabled = !event.currentTarget.files?.length
    })

  screen?.addEventListener('submit', async (event) => {
    const form = event.target
    const course = selectedCourse()
    if (!course) return

    if (form.matches('[data-course-document-form]')) {
      event.preventDefault()
      const documentRecord = course.documents?.find(
        (document) => document.id === form.dataset.courseDocumentForm
      )
      if (!documentRecord) {
        showToast('That material is no longer available. Refresh the course.')
        return
      }

      const button = form.querySelector('button[type="submit"]')
      button.disabled = true
      try {
        await updateCourseDocument({
          courseId: course.id,
          documentId: documentRecord.id,
          oldStoragePath: documentRecord.storagePath,
          file: form.elements.namedItem('file').files?.[0],
          title: form.elements.namedItem('title').value,
          description: form.elements.namedItem('description').value,
        })
        await refreshLmsData()
        showToast('Course material updated.')
      } catch (error) {
        if (error.documentUpdated) await refreshLmsData()
        showToast(error.message || 'Could not update the course material.')
      } finally {
        button.disabled = false
      }
      return
    }

    if (form.matches('#course-task-create-form')) {
      event.preventDefault()
      if (!validateTaskForm(form)) return
      const button = form.querySelector('button[type="submit"]')
      button.textContent = 'Creating...'
      button.disabled = true
      try {
        await createCourseTask({
          courseId: course.id,
          title: form.elements.namedItem('title').value,
          description: form.elements.namedItem('description').value,
          dueAt: form.elements.namedItem('dueAt').value,
        })
        form.reset()
        validateTaskForm(form, false)
        await refreshLmsData()
        showToast('Task posted to the course.')
      } catch (error) {
        showToast(error.message || 'Could not create the task.')
      } finally {
        button.textContent = 'Create Task'
        validateTaskForm(form, false)
      }
      return
    }

    if (form.matches('[data-task-edit-form]')) {
      event.preventDefault()
      if (!validateTaskForm(form)) return
      const button = form.querySelector('button[type="submit"]')
      button.textContent = 'Saving...'
      button.disabled = true
      try {
        await updateCourseTask({
          taskId: form.dataset.taskEditForm,
          title: form.elements.namedItem('title').value,
          description: form.elements.namedItem('description').value,
          dueAt: form.elements.namedItem('dueAt').value,
        })
        await refreshLmsData()
        showToast('Task and deadline updated.')
      } catch (error) {
        showToast(error.message || 'Could not update the task.')
      } finally {
        button.textContent = 'Save Task'
        validateTaskForm(form, false)
      }
      return
    }

    if (form.matches('[data-task-submit-form]')) {
      event.preventDefault()
      const task = course.tasks?.find((record) => record.id === form.dataset.taskSubmitForm)
      if (!task) {
        showToast('That task is no longer available. Refresh the course.')
        return
      }
      const previousSubmission = task.submissions?.find(
        (submission) => submission.studentId === userState.id
      )
      const button = form.querySelector('button[type="submit"]')
      const originalLabel = button.textContent
      button.disabled = true
      button.textContent = 'Submitting...'
      try {
        await submitCourseTask({
          courseId: course.id,
          taskId: task.id,
          answerText: form.elements.namedItem('answerText').value,
          file: form.elements.namedItem('file').files?.[0],
          previousSubmission,
        })
        await refreshLmsData()
        showToast('Task submission saved.')
      } catch (error) {
        if (error.submissionSaved) await refreshLmsData()
        showToast(error.message || 'Could not submit the task.')
      } finally {
        button.textContent = originalLabel
        button.disabled = false
      }
    }
  })

  screen?.addEventListener('click', async (event) => {
    if (event.target.closest('[data-task-edit], [data-task-toggle-published], [data-task-delete], [data-task-edit-form]')) {
      // Existing task edit/delete controls handle themselves below.
    } else {
    const taskOpen = event.target.closest('[data-task-open]')
    if (taskOpen) {
      const course = selectedCourse()
      if (course) openTaskDetail(taskOpen.dataset.taskOpen, course.id, goToScreen, {
        courseId: course.id,
        tab: 'tasks',
      })
      return
    }
    }

    if (!event.target.closest('[data-course-document-edit], [data-course-document-delete]')) {
    const materialOpen = event.target.closest('[data-course-document-open], [data-course-material-open]')
    if (materialOpen) {
      const course = selectedCourse()
      const materialId = materialOpen.dataset.courseDocumentOpen || materialOpen.dataset.courseMaterialOpen
      if (course && materialId) openMaterialDetail(materialId, course.id, goToScreen, {
        courseId: course.id,
        tab: 'materials',
      })
      return
    }
    }

    const leaveButton = event.target.closest('[data-leave-course]')
    if (leaveButton) {
      const course = selectedCourse()
      if (!course || !window.confirm(
        `Leave '${course.title}'? You will lose access to its tasks and materials. You can rejoin later with the join code.`
      )) return

      leaveButton.disabled = true
      leaveButton.textContent = 'Leaving...'
      try {
        await leaveCourse(course.id)
        clearSelectedCourse()
        goToScreen('dashboard')
        switchToTab?.('tab-learning')
        await refreshLmsData()
        showToast('You left the course.')
      } catch (error) {
        showToast(error.message || 'Could not leave the course.')
      } finally {
        leaveButton.disabled = false
        leaveButton.textContent = 'Leave Course'
      }
      return
    }

    const removeStudentButton = event.target.closest('[data-remove-course-student]')
    if (removeStudentButton) {
      const course = selectedCourse()
      const studentName = removeStudentButton.dataset.studentName || 'this student'
      if (!course || !window.confirm(
        `Remove ${studentName} from '${course.title}'? They will lose access. They can rejoin with the join code.`
      )) return

      removeStudentButton.disabled = true
      try {
        await removeCourseStudent(course.id, removeStudentButton.dataset.removeCourseStudent)
        await refreshSelectedCourseMembers()
        showToast(`${studentName} was removed from the course.`)
      } catch (error) {
        showToast(error.message || 'Could not remove the student.')
      } finally {
        removeStudentButton.disabled = false
      }
      return
    }

    const copyButton = event.target.closest('[data-course-copy-code]')
    if (copyButton) {
      try {
        await navigator.clipboard.writeText(copyButton.dataset.courseCopyCode)
        showToast('Course code copied.')
      } catch {
        showToast(`Course join code: ${copyButton.dataset.courseCopyCode}`)
      }
      return
    }

    const documentEditButton = event.target.closest('[data-course-document-edit]')
    if (documentEditButton) {
      const form = documentEditButton.closest('article')?.querySelector('[data-course-document-form]')
      if (form) {
        form.classList.toggle('hidden')
        form.classList.toggle('flex')
      }
      return
    }

    const documentDeleteButton = event.target.closest('[data-course-document-delete]')
    if (documentDeleteButton) {
      const course = selectedCourse()
      const record = course?.documents?.find(
        (document) => document.id === documentDeleteButton.dataset.courseDocumentDelete
      )
      if (!record || !window.confirm(`Delete "${record.title}" from this course?`)) return

      documentDeleteButton.disabled = true
      try {
        await deleteCourseDocument(record.id, record.storagePath)
        await refreshLmsData()
        showToast('Course material deleted.')
      } catch (error) {
        if (error.documentDeleted) await refreshLmsData()
        showToast(error.message || 'Could not delete the course material.')
      } finally {
        documentDeleteButton.disabled = false
      }
      return
    }

    const taskEditButton = event.target.closest('[data-task-edit]')
    if (taskEditButton) {
      const form = taskEditButton.closest('article')?.querySelector('[data-task-edit-form]')
      if (form) {
        form.classList.toggle('hidden')
        form.classList.toggle('flex')
      }
      return
    }

    const taskToggleButton = event.target.closest('[data-task-toggle-published]')
    if (taskToggleButton) {
      taskToggleButton.disabled = true
      const originalLabel = taskToggleButton.textContent
      taskToggleButton.textContent = 'Saving...'
      try {
        await setCourseTaskPublished(
          taskToggleButton.dataset.taskTogglePublished,
          taskToggleButton.dataset.nextPublished === 'true'
        )
        await refreshLmsData()
        showToast(taskToggleButton.dataset.nextPublished === 'true' ? 'Task reopened.' : 'Task closed.')
      } catch (error) {
        showToast(error.message || 'Could not update the task status.')
      } finally {
        taskToggleButton.textContent = originalLabel
        taskToggleButton.disabled = false
      }
      return
    }

    const taskDeleteButton = event.target.closest('[data-task-delete]')
    if (taskDeleteButton) {
      const task = selectedCourse()?.tasks?.find(
        (record) => record.id === taskDeleteButton.dataset.taskDelete
      )
      if (!task || !window.confirm(`Delete "${task.title}" and its submissions? This cannot be undone.`)) return

      taskDeleteButton.disabled = true
      try {
        await deleteCourseTask(task.id)
        await refreshLmsData()
        showToast('Task deleted.')
      } catch (error) {
        showToast(error.message || 'Could not delete the task.')
      } finally {
        taskDeleteButton.disabled = false
      }
      return
    }

    const submissionButton = event.target.closest('[data-task-submission]')
    if (submissionButton) {
      const openedWindow = window.open('about:blank', '_blank')
      if (!openedWindow) {
        showToast('Allow pop-ups to open submission files.')
        return
      }
      openedWindow.opener = null
      try {
        const signedUrl = await getTaskSubmissionUrl(submissionButton.dataset.taskSubmission)
        openedWindow.location.replace(signedUrl)
      } catch (error) {
        openedWindow.close()
        showToast(error.message || 'Could not open the submission file.')
      }
      return
    }

    const documentButton = event.target.closest('[data-course-document]')
    if (!documentButton) return
    const course = selectedCourse()
    const documentRecord = course?.documents?.find(
      (document) => document.id === documentButton.dataset.courseDocument
    )
    if (!documentRecord) {
      showToast('That file is no longer available. Refresh the course.')
      return
    }

    const openedWindow = window.open('about:blank', '_blank')
    if (!openedWindow) {
      showToast('Allow pop-ups to open course files.')
      return
    }
    openedWindow.opener = null
    try {
      const signedUrl = await getCourseDocumentUrl(documentRecord.storagePath)
      openedWindow.location.replace(signedUrl)
    } catch (error) {
      openedWindow.close()
      showToast(error.message || 'Could not open the course file.')
    }
  })
}
