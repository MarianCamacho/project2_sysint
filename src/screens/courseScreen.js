import { coursesData, userState } from '../utils/store.js'
import { escapeHtml, showToast } from '../components/uiHelpers.js'
import {
  deleteCourse,
  deleteCourseDocument,
  createCourseTask,
  fetchCourseMembers,
  getCourseDocumentUrl,
  getTaskSubmissionUrl,
  submitCourseTask,
  updateCourse,
  updateCourseDocument,
  updateCourseTask,
  uploadCourseDocument,
} from '../services/lms.js'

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

function localDateTimeInputValue(value) {
  if (!value) return ''
  const date = new Date(value)
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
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
                <p id="course-detail-description" class="text-xs text-elevora-inkMuted mt-1 whitespace-pre-wrap"></p>
              </div>
              <div id="course-detail-join-code" class="hidden shrink-0"></div>
            </div>
            <div id="course-owner-actions" class="hidden gap-2 mt-4">
              <button type="button" id="course-edit-toggle" class="flex-1 min-h-[40px] rounded-xl border border-[#E5E0F0] bg-elevora-surface text-xs font-bold text-elevora-ink">Edit Course</button>
              <button type="button" id="course-delete" class="flex-1 min-h-[40px] rounded-xl border border-red-200 bg-red-50 text-xs font-bold text-red-700">Delete Course</button>
            </div>
            <form id="edit-course-form" class="hidden mt-4 flex-col gap-2">
              <input name="title" type="text" maxlength="200" required aria-label="Course title" class="w-full min-h-[42px] px-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs focus:outline-none focus:border-elevora-purple" />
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
            <div id="course-upload-section" class="hidden bg-white rounded-2xl p-4 border border-[#E5E0F0] shadow-card mb-3">
              <h2 class="font-display text-sm font-bold text-elevora-ink mb-3">Upload a Course File</h2>
              <form id="course-detail-upload-form" class="flex flex-col gap-2">
                <input name="file" type="file" accept=".pdf,.ppt,.pptx,.doc,.docx,.jpg,.jpeg,.png" required class="w-full text-[11px] text-elevora-ink file:mr-2 file:rounded-lg file:border-0 file:bg-elevora-purpleLight file:px-3 file:py-2 file:font-bold file:text-elevora-purple" />
                <input name="title" type="text" maxlength="200" required placeholder="File title" aria-label="File title" class="w-full min-h-[40px] px-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs focus:outline-none focus:border-elevora-purple" />
                <textarea name="description" rows="2" placeholder="Description (optional)" aria-label="File description" class="w-full p-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs focus:outline-none focus:border-elevora-purple"></textarea>
                <button type="submit" class="w-full min-h-[42px] rounded-xl bg-elevora-purple text-xs font-bold text-white">Upload File</button>
              </form>
            </div>
            <div id="course-detail-documents" class="flex flex-col gap-3"></div>
          </div>

          <div id="course-tasks-panel" class="hidden mt-4">
            <div id="course-task-create-section" class="hidden bg-white rounded-2xl p-4 border border-[#E5E0F0] shadow-card mb-3">
              <h2 class="font-display text-sm font-bold text-elevora-ink mb-3">Create a Task</h2>
              <form id="course-task-create-form" class="flex flex-col gap-2">
                <input name="title" type="text" maxlength="200" required placeholder="Task title" aria-label="Task title" class="w-full min-h-[40px] px-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs focus:outline-none focus:border-elevora-purple" />
                <textarea name="description" rows="3" placeholder="Instructions (optional)" aria-label="Task instructions" class="w-full p-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs focus:outline-none focus:border-elevora-purple"></textarea>
                <label class="text-[11px] font-semibold text-elevora-inkMuted">Due date and time
                  <input name="dueAt" type="datetime-local" required class="mt-1 w-full min-h-[40px] px-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs text-elevora-ink" />
                </label>
                <button type="submit" class="w-full min-h-[42px] rounded-xl bg-elevora-purple text-xs font-bold text-white">Create Task</button>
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
  document.getElementById('course-detail-description').textContent = course.description || ''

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
      <article class="bg-white rounded-2xl p-3.5 border border-[#E5E0F0] shadow-card">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-elevora-purpleLight text-elevora-purple flex items-center justify-center shrink-0 text-[10px] font-extrabold">${escapeHtml(document.fileType)}</div>
          <div class="min-w-0 flex-1">
            <p class="text-xs font-bold text-elevora-ink truncate">${escapeHtml(document.title)}</p>
            <p class="text-[10px] text-elevora-inkMuted mt-0.5">${escapeHtml(document.uploadedAt || '')}</p>
            ${document.description ? `<p class="text-[11px] text-elevora-inkMuted mt-1">${escapeHtml(document.description)}</p>` : ''}
          </div>
          <button type="button" data-course-document="${escapeHtml(document.id)}" class="shrink-0 rounded-lg bg-elevora-purple px-3 py-2 text-[10px] font-bold text-white">Open</button>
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
  taskContainer.innerHTML = course.tasks?.length
    ? course.tasks.map((task) => {
      const dueTime = task.dueAt ? new Date(task.dueAt).getTime() : null
      const overdue = dueTime !== null && dueTime <= Date.now()
      const submissions = task.submissions || []
      const ownSubmission = submissions.find((submission) => submission.studentId === userState.id)
      const isLate = ownSubmission && dueTime !== null
        && new Date(ownSubmission.submittedAt).getTime() > dueTime
      const status = isProfessor
        ? (overdue ? 'Past due' : 'Open')
        : ownSubmission
          ? (isLate ? 'Submitted late' : 'Submitted')
          : overdue ? 'OVERDUE' : 'Not submitted'
      const statusClass = status === 'OVERDUE' || status === 'Submitted late'
        ? 'bg-red-100 text-red-700'
        : status === 'Submitted'
          ? 'bg-green-100 text-green-700'
          : 'bg-amber-100 text-amber-800'

      return `
        <article class="bg-white rounded-2xl p-4 border border-[#E5E0F0] shadow-card">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <h3 class="text-sm font-bold text-elevora-ink break-words">${escapeHtml(task.title)}</h3>
              <p class="text-[10px] text-elevora-inkMuted mt-1">Due ${escapeHtml(formatDueDate(task.dueAt))}</p>
            </div>
            <span class="shrink-0 rounded-full px-2.5 py-1 text-[9px] font-extrabold ${statusClass}">${escapeHtml(status)}</span>
          </div>
          ${task.description ? `<p class="text-xs text-elevora-inkMuted mt-3 whitespace-pre-wrap">${escapeHtml(task.description)}</p>` : ''}
          ${isProfessor ? `
            <button type="button" data-task-edit="${escapeHtml(task.id)}" class="mt-3 min-h-[34px] rounded-lg border border-[#E5E0F0] px-3 text-[10px] font-bold text-elevora-ink">Edit Task / Due Date</button>
            <form data-task-edit-form="${escapeHtml(task.id)}" class="hidden mt-3 flex-col gap-2 border-t border-[#F1EEF8] pt-3">
              <input name="title" type="text" maxlength="200" required value="${escapeHtml(task.title)}" aria-label="Task title" class="w-full min-h-[40px] px-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs" />
              <textarea name="description" rows="3" aria-label="Task instructions" class="w-full p-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs">${escapeHtml(task.description || '')}</textarea>
              <label class="text-[10px] font-semibold text-elevora-inkMuted">Due date and time
                <input name="dueAt" type="datetime-local" required value="${escapeHtml(localDateTimeInputValue(task.dueAt))}" class="mt-1 w-full min-h-[40px] px-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs text-elevora-ink" />
              </label>
              <button type="submit" class="min-h-[38px] rounded-lg bg-elevora-purple text-[10px] font-bold text-white">Save Task</button>
            </form>
            <div class="mt-4 border-t border-[#F1EEF8] pt-3">
              <p class="text-xs font-bold text-elevora-ink mb-2">Student submissions (${submissions.length})</p>
              ${submissions.length ? submissions.map((submission) => {
                const late = dueTime !== null
                  && new Date(submission.submittedAt).getTime() > dueTime
                return `
                  <div class="py-2 border-t border-[#F1EEF8] first:border-0">
                    <div class="flex items-center justify-between gap-2">
                      <p class="text-[11px] font-semibold text-elevora-ink">${escapeHtml(submission.studentName)}</p>
                      <span class="text-[9px] font-bold ${late ? 'text-red-700' : 'text-green-700'}">${late ? 'LATE' : 'Submitted'}</span>
                    </div>
                    <p class="text-[10px] text-elevora-inkMuted">${escapeHtml(formatDueDate(submission.submittedAt))}</p>
                    ${submission.answerText ? `<p class="text-xs text-elevora-ink mt-2 whitespace-pre-wrap break-words">${escapeHtml(submission.answerText)}</p>` : ''}
                    ${submission.storagePath ? `<button type="button" data-task-submission="${escapeHtml(submission.storagePath)}" class="mt-2 text-[10px] font-bold text-elevora-purple underline">Open attached file</button>` : ''}
                  </div>
                `
              }).join('') : '<p class="text-[11px] text-elevora-inkMuted">No submissions yet.</p>'}
            </div>
          ` : `
            ${ownSubmission ? `
              <div class="mt-3 rounded-xl bg-elevora-surface p-3">
                <p class="text-[10px] font-bold text-elevora-ink">Your submission · ${escapeHtml(formatDueDate(ownSubmission.submittedAt))}</p>
                ${ownSubmission.answerText ? `<p class="text-xs text-elevora-ink mt-2 whitespace-pre-wrap break-words">${escapeHtml(ownSubmission.answerText)}</p>` : ''}
                ${ownSubmission.storagePath ? `<button type="button" data-task-submission="${escapeHtml(ownSubmission.storagePath)}" class="mt-2 text-[10px] font-bold text-elevora-purple underline">Open your attached file</button>` : ''}
              </div>
            ` : ''}
            <form data-task-submit-form="${escapeHtml(task.id)}" class="mt-3 flex flex-col gap-2 border-t border-[#F1EEF8] pt-3">
              <label class="text-[10px] font-semibold text-elevora-inkMuted">${ownSubmission ? 'Update your response' : 'Your response'}
                <textarea name="answerText" maxlength="20000" rows="3" placeholder="Write your answer (optional if attaching a file)" class="mt-1 w-full p-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs">${escapeHtml(ownSubmission?.answerText || '')}</textarea>
              </label>
              <label class="text-[10px] font-semibold text-elevora-inkMuted">Attach a file (optional)
                <input name="file" type="file" accept=".pdf,.ppt,.pptx,.doc,.docx,.jpg,.jpeg,.png" class="mt-1 w-full text-[10px]" />
              </label>
              <button type="submit" class="min-h-[40px] rounded-lg bg-elevora-purple text-[10px] font-bold text-white">${ownSubmission ? 'Update Submission' : 'Submit Task'}</button>
            </form>
          `}
        </article>
      `
    }).join('')
    : '<div class="rounded-2xl border border-dashed border-[#DCD5EE] bg-white p-5 text-center text-xs text-elevora-inkMuted">No tasks have been posted to this course yet.</div>'

  const students = courseMembers.filter((member) => member.member_role === 'student')
  const professor = courseMembers.find((member) => member.member_role === 'instructor')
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
            <p class="text-xs font-semibold text-elevora-ink">${escapeHtml(student.member_name || 'Student')}</p>
            ${student.is_current_user ? '<span class="ml-auto text-[10px] text-elevora-purple font-semibold">You</span>' : ''}
          </div>
        `).join('')}</div>`
        : '<p class="text-[11px] text-elevora-inkMuted">No students have joined this course yet.</p>'}
    </div>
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

export async function openCourseDetail(courseId, goToScreen) {
  if (!coursesData.some((course) => course.id === courseId)) {
    showToast('This course is no longer available.')
    return
  }
  selectedCourseId = courseId
  courseMembers = []
  renderCourseDetail()
  setCourseTab('materials')
  goToScreen('course-detail')
  await refreshSelectedCourseMembers()
}

export function clearSelectedCourse() {
  selectedCourseId = null
  courseMembers = []
  memberRequestId += 1
}

export function initCourseScreen(goToScreen, refreshLmsData) {
  const screen = document.getElementById('screen-course-detail')

  document.getElementById('course-detail-back')?.addEventListener('click', () => {
    goToScreen('dashboard')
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
    button.disabled = true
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
      button.disabled = false
    }
  })

  document.getElementById('course-delete')?.addEventListener('click', async (event) => {
    const course = selectedCourse()
    if (!course) return
    const confirmed = window.confirm(
      `Delete "${course.title}"? This will remove the course, enrollments, and its uploaded files.`
    )
    if (!confirmed) return

    const button = event.currentTarget
    button.disabled = true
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
      button.disabled = false
    }
  })

  document.getElementById('course-detail-upload-form')?.addEventListener('submit', async (event) => {
    event.preventDefault()
    const course = selectedCourse()
    if (!course) return
    const form = event.currentTarget
    const button = form.querySelector('button[type="submit"]')
    button.disabled = true
    try {
      await uploadCourseDocument({
        courseId: course.id,
        file: form.elements.namedItem('file').files?.[0],
        title: form.elements.namedItem('title').value,
        description: form.elements.namedItem('description').value,
      })
      form.reset()
      await refreshLmsData()
      showToast('File uploaded to the course.')
    } catch (error) {
      showToast(error.message || 'Could not upload the file.')
    } finally {
      button.disabled = false
    }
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
      const button = form.querySelector('button[type="submit"]')
      button.disabled = true
      try {
        await createCourseTask({
          courseId: course.id,
          title: form.elements.namedItem('title').value,
          description: form.elements.namedItem('description').value,
          dueAt: form.elements.namedItem('dueAt').value,
        })
        form.reset()
        await refreshLmsData()
        showToast('Task posted to the course.')
      } catch (error) {
        showToast(error.message || 'Could not create the task.')
      } finally {
        button.disabled = false
      }
      return
    }

    if (form.matches('[data-task-edit-form]')) {
      event.preventDefault()
      const button = form.querySelector('button[type="submit"]')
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
        button.disabled = false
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
      button.disabled = true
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
        button.disabled = false
      }
    }
  })

  screen?.addEventListener('click', async (event) => {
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
