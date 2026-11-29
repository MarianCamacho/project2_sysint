import { coursesData, materialsData, userState, lmsDataLoading } from '../utils/store.js'
import { escapeHtml, linkifyText, showToast } from '../components/uiHelpers.js'
import {
  addComment,
  deleteComment,
  deleteCourseDocument,
  deleteCourseTask,
  deleteLearningMaterial,
  getCourseDocumentUrl,
  getLearningMaterialUrl,
  getTaskSubmissionUrl,
  listComments,
  submitCourseTask,
  unsubmitCourseTask,
  updateCourseDocument,
  updateCourseTask,
} from '../services/lms.js'

let detailState = null
let detailComments = []
let detailCommentsLoading = false
let detailCommentsError = ''
let goToScreenCallback = null
let switchToTabCallback = null
let refreshLmsDataCallback = null

function formatDate(value) {
  if (!value) return 'No date'
  return new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
}

function relativeTime(value) {
  const time = new Date(value).getTime()
  if (!Number.isFinite(time)) return ''
  const seconds = Math.max(0, Math.floor((Date.now() - time) / 1000))
  if (seconds < 60) return 'Just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hr ago`
  const days = Math.floor(hours / 24)
  return `${days} day${days === 1 ? '' : 's'} ago`
}

export function detailScreenTemplate() {
  return `
    <section class="screen bg-elevora-surface" id="screen-item-detail" aria-label="Item details">
      <header class="shrink-0 flex items-center gap-3 px-5 pt-4 pb-3 border-b border-[#E5E0F0]">
        <button type="button" id="item-detail-back" aria-label="Back" class="w-10 h-10 rounded-xl bg-white border border-[#E5E0F0] text-elevora-ink flex items-center justify-center">
          <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <div class="min-w-0">
          <p id="item-detail-kicker" class="text-[11px] text-elevora-inkMuted">Details</p>
          <p id="item-detail-header" class="font-display text-sm font-bold text-elevora-ink truncate">Item</p>
        </div>
      </header>
      <div id="item-detail-scroll" class="flex-1 overflow-y-auto no-scrollbar px-5 pb-6">
        <div id="item-detail-loading" class="hidden mt-4 flex flex-col gap-3">
          <div class="h-32 animate-pulse rounded-2xl bg-white"></div>
          <div class="h-20 animate-pulse rounded-2xl bg-white"></div>
        </div>
        <div id="item-detail-error" class="hidden mt-6 rounded-2xl border border-dashed border-red-200 bg-white p-5 text-center">
          <p class="font-display text-sm font-bold text-elevora-ink">Item unavailable</p>
          <p id="item-detail-error-message" class="mt-1 text-xs text-elevora-inkMuted"></p>
          <button type="button" id="item-detail-retry" class="mt-3 rounded-xl bg-elevora-purple px-4 py-2 text-xs font-bold text-white">Retry</button>
        </div>
        <div id="item-detail-content"></div>
      </div>
    </section>
  `
}

function taskStatus(task) {
  const due = task.dueAt ? new Date(task.dueAt).getTime() : null
  const own = (task.submissions || []).find((submission) => submission.studentId === userState.id)
  if (userState.role === 'Professor') {
    return `${(task.submissions || []).length} submitted`
  }
  if (own) {
    const late = due !== null && new Date(own.submittedAt).getTime() > due
    return late ? 'Submitted late' : 'Submitted'
  }
  if (due !== null && due <= Date.now()) return 'Overdue'
  return 'Not submitted'
}

function statusClass(status) {
  if (status === 'Overdue' || status === 'Submitted late') return 'bg-red-100 text-red-700'
  if (status === 'Submitted') return 'bg-green-100 text-green-700'
  return 'bg-amber-100 text-amber-800'
}

async function loadComments() {
  if (!detailState) return
  detailCommentsLoading = true
  detailCommentsError = ''
  renderDetail()
  try {
    detailComments = await listComments(
      detailState.kind,
      detailState.id,
      detailState.courseId
    )
  } catch (error) {
    detailComments = []
    detailCommentsError = error.message || 'Could not load comments.'
  } finally {
    detailCommentsLoading = false
    renderDetail()
  }
}

function commentsTemplate() {
  const isProfessor = userState.role === 'Professor'
  return `
    <section class="mt-4 rounded-2xl border border-[#E5E0F0] bg-white p-4">
      <h2 class="text-sm font-bold text-elevora-ink">Class comments</h2>
      ${detailCommentsLoading
        ? '<div class="mt-3 h-16 animate-pulse rounded-xl bg-elevora-surface"></div>'
        : detailCommentsError
          ? `<div class="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-700">${escapeHtml(detailCommentsError)}</div>`
          : detailComments.length
            ? `<div class="mt-3 flex flex-col gap-3">${detailComments.map((comment) => {
              const author = comment.author || {}
              const canDelete = comment.author_id === userState.id
                || (isProfessor && detailState?.courseId && comment.course_id === detailState.courseId)
                || (isProfessor && detailState?.kind === 'material' && comment.course_id === null)
              const role = String(author.role || '').toLowerCase() === 'instructor' ? 'Professor' : 'Student'
              return `
                <article class="rounded-xl bg-elevora-surface p-3">
                  <div class="flex items-start gap-2">
                    <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-elevora-purpleLight text-[10px] font-bold text-elevora-purple">
                      ${escapeHtml((author.full_name || 'U').trim().slice(0, 1).toUpperCase())}
                    </div>
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center gap-1.5">
                        <p class="min-w-0 break-words text-xs font-bold text-elevora-ink">${escapeHtml(author.full_name || 'User')}</p>
                        <span class="rounded bg-elevora-purpleSoft px-1.5 py-0.5 text-[9px] font-bold text-elevora-purple">${role}</span>
                        ${canDelete ? `<button type="button" data-delete-comment="${escapeHtml(comment.id)}" aria-label="Delete comment" class="ml-auto text-[10px] font-bold text-red-600">Delete</button>` : ''}
                      </div>
                      <p class="mt-0.5 text-[10px] text-elevora-inkMuted">${escapeHtml(relativeTime(comment.created_at))}</p>
                      <div class="mt-2 text-xs text-elevora-ink">${linkifyText(comment.body)}</div>
                    </div>
                  </div>
                </article>
              `
            }).join('')}</div>`
            : '<p class="mt-3 rounded-xl bg-elevora-surface p-4 text-center text-xs text-elevora-inkMuted">No comments yet. Start the conversation.</p>'
      }
      <form id="detail-comment-form" class="mt-3 flex gap-2">
        <input name="body" type="text" maxlength="2000" placeholder="Add a comment..." aria-label="Comment" class="min-w-0 flex-1 min-h-[42px] px-3 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs focus:outline-none focus:border-elevora-purple" />
        <button type="submit" disabled class="shrink-0 min-h-[42px] rounded-xl bg-elevora-purple px-4 text-xs font-bold text-white disabled:opacity-50">Send</button>
      </form>
    </section>
  `
}

function taskDetailTemplate(task, course) {
  const isProfessor = userState.role === 'Professor'
  const own = (task.submissions || []).find((submission) => submission.studentId === userState.id)
  const status = taskStatus(task)
  const due = task.dueAt ? new Date(task.dueAt).getTime() : null
  const afterDue = due !== null && due <= Date.now()

  return `
    <article class="mt-4 rounded-2xl border border-[#E5E0F0] bg-white p-4">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-[11px] text-elevora-purple font-bold">${escapeHtml(course.title)}</p>
          <h1 class="mt-1 break-words font-display text-lg font-extrabold text-elevora-ink">${escapeHtml(task.title)}</h1>
          <p class="mt-1 text-[11px] text-elevora-inkMuted">Posted ${escapeHtml(formatDate(task.createdAt))} · Professor</p>
        </div>
        <span class="shrink-0 rounded-full px-2.5 py-1 text-[9px] font-extrabold ${statusClass(status)}">${escapeHtml(status)}</span>
      </div>
      <p class="mt-3 text-[11px] text-elevora-inkMuted">Due ${escapeHtml(task.dueAt ? formatDate(task.dueAt) : 'No deadline')}</p>
      ${task.description ? `<div class="mt-4 text-sm text-elevora-ink">${linkifyText(task.description)}</div>` : ''}

      ${isProfessor ? `
        <div class="mt-4 flex gap-2 border-t border-[#F1EEF8] pt-4">
          <button type="button" id="detail-edit-task" class="flex-1 min-h-[40px] rounded-xl border border-[#E5E0F0] text-xs font-bold text-elevora-ink">Edit Task</button>
          <button type="button" id="detail-delete-task" class="flex-1 min-h-[40px] rounded-xl border border-red-200 bg-red-50 text-xs font-bold text-red-700">Delete Task</button>
        </div>
        <form id="detail-task-edit-form" class="hidden mt-3 flex-col gap-2 rounded-xl bg-elevora-surface p-3">
          <input name="title" type="text" maxlength="200" required value="${escapeHtml(task.title)}" aria-label="Task title" class="min-h-[40px] w-full rounded-xl border border-[#E5E0F0] bg-white px-3 text-xs" />
          <textarea name="description" rows="3" aria-label="Task description" class="w-full rounded-xl border border-[#E5E0F0] bg-white p-3 text-xs">${escapeHtml(task.description || '')}</textarea>
          <input name="dueAt" type="datetime-local" value="${escapeHtml(task.dueAt ? new Date(task.dueAt).toISOString().slice(0, 16) : '')}" class="min-h-[40px] w-full rounded-xl border border-[#E5E0F0] bg-white px-3 text-xs" />
          <button type="submit" class="min-h-[40px] rounded-xl bg-elevora-purple text-xs font-bold text-white">Save Task</button>
        </form>
        <div class="mt-4 border-t border-[#F1EEF8] pt-4">
          <div class="mb-2 flex items-center justify-between">
            <h2 class="text-sm font-bold text-elevora-ink">Student submissions</h2>
            <span class="text-[10px] font-bold text-elevora-inkMuted">${(task.submissions || []).length} submitted</span>
          </div>
          ${(task.submissions || []).length ? (task.submissions || []).map((submission) => {
            const late = due !== null && new Date(submission.submittedAt).getTime() > due
            return `
              <div class="border-t border-[#F1EEF8] py-3 first:border-0">
                <div class="flex items-center justify-between gap-2">
                  <p class="break-words text-xs font-bold text-elevora-ink">${escapeHtml(submission.studentName)}</p>
                  <span class="text-[9px] font-bold ${late ? 'text-red-700' : 'text-green-700'}">${late ? 'Late' : 'Submitted'}</span>
                </div>
                ${submission.answerText ? `<div class="mt-2 text-xs text-elevora-ink">${linkifyText(submission.answerText)}</div>` : ''}
                ${submission.storagePath ? `<button type="button" data-detail-submission="${escapeHtml(submission.storagePath)}" class="mt-2 text-[10px] font-bold text-elevora-purple underline">Open attached file</button>` : ''}
              </div>
            `
          }).join('') : '<p class="text-xs text-elevora-inkMuted">No submissions yet.</p>'}
        </div>
      ` : `
        <section class="mt-4 border-t border-[#F1EEF8] pt-4">
          <h2 class="text-sm font-bold text-elevora-ink">Your work</h2>
          ${own ? `
            <div class="mt-3 rounded-xl bg-elevora-surface p-3">
              <p class="text-[10px] font-bold text-elevora-ink">Submitted ${escapeHtml(formatDate(own.submittedAt))}</p>
              ${own.answerText ? `<div class="mt-2 text-xs text-elevora-ink">${linkifyText(own.answerText)}</div>` : ''}
              ${own.storagePath ? `<button type="button" data-detail-submission="${escapeHtml(own.storagePath)}" class="mt-2 text-[10px] font-bold text-elevora-purple underline">Open attached file</button>` : ''}
            </div>
          ` : ''}
          ${task.isPublished !== false && !afterDue ? `
            <form id="detail-task-submit-form" class="mt-3 flex flex-col gap-2">
              <textarea name="answerText" maxlength="20000" rows="3" placeholder="Write your answer (optional if attaching a file)" class="w-full rounded-xl border border-[#E5E0F0] bg-elevora-surface p-3 text-xs">${escapeHtml(own?.answerText || '')}</textarea>
              <input name="file" type="file" accept=".pdf,.ppt,.pptx,.doc,.docx,.jpg,.jpeg,.png" class="w-full text-[10px] text-elevora-ink file:mr-2 file:rounded-lg file:border-0 file:bg-elevora-purpleLight file:px-3 file:py-2 file:font-bold file:text-elevora-purple" />
              <button type="submit" class="min-h-[42px] rounded-xl bg-elevora-purple text-xs font-bold text-white">${own ? 'Update Submission' : 'Submit Task'}</button>
            </form>
            ${own ? `<button type="button" id="detail-unsubmit-task" class="mt-2 w-full min-h-[40px] rounded-xl border border-red-200 bg-red-50 text-xs font-bold text-red-700">Unsubmit</button>` : ''}
          ` : '<p class="mt-3 rounded-xl bg-elevora-surface p-3 text-xs text-elevora-inkMuted">Submission is closed because the deadline has passed or the task is closed.</p>'}
        </section>
      `}
    </article>
    ${commentsTemplate()}
  `
}

async function openSignedUrl(getUrl, storagePath) {
  if (!storagePath) {
    showToast('This item has no file.')
    return
  }
  const openedWindow = window.open('about:blank', '_blank')
  if (!openedWindow) {
    showToast('Allow pop-ups to open this file.')
    return
  }
  openedWindow.opener = null
  try {
    const url = await getUrl(storagePath)
    openedWindow.location.replace(url)
  } catch (error) {
    openedWindow.close()
    showToast(error.message || 'Could not open this file.')
  }
}

function materialDetailTemplate(material, courseTitle) {
  const isShared = !detailState.courseId
  const canDelete = isShared
    ? material.uploaderEmail === userState.email
    : userState.role === 'Professor'
  return `
    <article class="mt-4 rounded-2xl border border-[#E5E0F0] bg-white p-4">
      <p class="text-[11px] font-bold text-elevora-purple">${escapeHtml(courseTitle || 'Shared library')}</p>
      <h1 class="mt-1 break-words font-display text-lg font-extrabold text-elevora-ink">${escapeHtml(material.title)}</h1>
      <p class="mt-1 text-[11px] text-elevora-inkMuted">${escapeHtml(material.uploaderName || 'Professor')} · ${escapeHtml(material.uploaderRole || 'Professor')} · ${escapeHtml(material.uploadedAt || formatDate(material.createdAt))}</p>
      ${material.description ? `<div class="mt-4 text-sm text-elevora-ink">${linkifyText(material.description)}</div>` : ''}
      <div id="detail-material-preview" class="mt-4 rounded-xl border border-[#E5E0F0] bg-elevora-surface p-3">
        <div class="animate-pulse h-20 rounded-lg bg-white"></div>
      </div>
      ${canDelete ? `<button type="button" id="detail-delete-material" class="mt-3 w-full min-h-[40px] rounded-xl border border-red-200 bg-red-50 text-xs font-bold text-red-700">Delete Material</button>` : ''}
    </article>
    ${commentsTemplate()}
  `
}

export function renderDetail() {
  const content = document.getElementById('item-detail-content')
  const loading = document.getElementById('item-detail-loading')
  const error = document.getElementById('item-detail-error')
  if (!detailState || !content) return

  loading?.classList.toggle('hidden', !lmsDataLoading)
  error?.classList.add('hidden')
  content.classList.toggle('hidden', lmsDataLoading)

  if (detailState.kind === 'task') {
    const course = coursesData.find((record) => record.id === detailState.courseId)
    const task = course?.tasks?.find((record) => record.id === detailState.id)
    if (!task) {
      content.innerHTML = ''
      error?.classList.remove('hidden')
      document.getElementById('item-detail-error-message').textContent =
        'This task was deleted or you are no longer a member of this course.'
      document.getElementById('item-detail-kicker').textContent = 'Course task'
      document.getElementById('item-detail-header').textContent = 'Task unavailable'
      return
    }
    document.getElementById('item-detail-kicker').textContent = course.title
    document.getElementById('item-detail-header').textContent = task.title
    content.innerHTML = taskDetailTemplate(task, course)
  } else {
    let material = null
    let courseTitle = 'Shared library'
    if (detailState.courseId) {
      const course = coursesData.find((record) => record.id === detailState.courseId)
      material = course?.documents?.find((record) => record.id === detailState.id)
      courseTitle = course?.title || 'Course'
    } else {
      material = materialsData.find((record) => record.id === detailState.id)
      if (material) {
        material = {
          ...material,
          createdAt: material.createdAt,
          uploadedAt: material.uploadedAt,
        }
      }
    }
    if (!material) {
      content.innerHTML = ''
      error?.classList.remove('hidden')
      document.getElementById('item-detail-error-message').textContent =
        'This material was deleted or you no longer have access.'
      document.getElementById('item-detail-kicker').textContent = 'Learning material'
      document.getElementById('item-detail-header').textContent = 'Material unavailable'
      return
    }
    document.getElementById('item-detail-kicker').textContent = courseTitle
    document.getElementById('item-detail-header').textContent = material.title
    content.innerHTML = materialDetailTemplate(material, courseTitle)
  }

  void loadMaterialPreview()
}

async function loadMaterialPreview() {
  if (!detailState || detailState.kind !== 'material') return
  const target = document.getElementById('detail-material-preview')
  if (!target) return

  let material
  if (detailState.courseId) {
    const course = coursesData.find((record) => record.id === detailState.courseId)
    material = course?.documents?.find((record) => record.id === detailState.id)
  } else {
    material = materialsData.find((record) => record.id === detailState.id)
  }
  if (!material?.storagePath) return

  try {
    const url = detailState.courseId
      ? await getCourseDocumentUrl(material.storagePath)
      : await getLearningMaterialUrl(material.storagePath)
    const type = String(material.fileType || '').toUpperCase()
    if (type === 'PDF') {
      target.innerHTML = `<iframe title="${escapeHtml(material.title)}" src="${escapeHtml(url)}" class="h-[260px] w-full rounded-lg border border-[#E5E0F0]"></iframe>`
    } else if (type === 'JPG' || type === 'PNG') {
      target.innerHTML = `<img src="${escapeHtml(url)}" alt="${escapeHtml(material.title)}" class="max-h-[320px] w-full rounded-lg object-contain" />`
    } else {
      target.innerHTML = `
        <p class="text-xs text-elevora-inkMuted">Preview isn't available for this file type.</p>
        <button type="button" id="detail-download-material" class="mt-3 min-h-[40px] w-full rounded-xl bg-elevora-purple text-xs font-bold text-white">Download</button>
      `
    }
  } catch (error) {
    target.innerHTML = `<p class="text-xs text-red-700">${escapeHtml(error.message || 'Could not load the file preview.')}</p><button type="button" id="detail-download-material" class="mt-3 min-h-[40px] w-full rounded-xl bg-elevora-purple text-xs font-bold text-white">Retry Preview</button>`
  }
}

export function openTaskDetail(taskId, courseId, goToScreen, origin = null) {
  detailState = { kind: 'task', id: taskId, courseId, origin }
  detailComments = []
  detailCommentsError = ''
  goToScreenCallback = goToScreen
  renderDetail()
  goToScreen('item-detail')
  void loadComments()
  return true
}

export function openMaterialDetail(materialId, courseId = null, goToScreen, origin = null) {
  detailState = { kind: 'material', id: materialId, courseId, origin }
  detailComments = []
  detailCommentsError = ''
  goToScreenCallback = goToScreen
  renderDetail()
  goToScreen('item-detail')
  void loadComments()
  return true
}

export function initDetailScreen({ goToScreen, switchToTab, refreshLmsData }) {
  goToScreenCallback = goToScreen
  switchToTabCallback = switchToTab
  refreshLmsDataCallback = refreshLmsData

  document.getElementById('item-detail-back')?.addEventListener('click', () => {
    const origin = detailState?.origin
    if (origin?.courseId) {
      goToScreen('course-detail')
      if (origin.tab) {
        document.querySelectorAll('[data-course-detail-tab]').forEach((button) => {
          button.classList.toggle('bg-elevora-purple', button.dataset.courseDetailTab === origin.tab)
        })
      }
      return
    }
    if (origin?.screen === 'search') {
      goToScreen('search')
      return
    }
    goToScreen('dashboard')
    if (origin?.tab) switchToTab?.(origin.tab)
  })

  document.getElementById('item-detail-retry')?.addEventListener('click', () => {
    renderDetail()
    void loadComments()
  })

  document.getElementById('item-detail-scroll')?.addEventListener('input', (event) => {
    const form = event.target.closest('#detail-comment-form')
    if (!form) return
    form.querySelector('button[type="submit"]').disabled =
      !form.elements.namedItem('body').value.trim()
  })

  document.getElementById('item-detail-scroll')?.addEventListener('submit', async (event) => {
    const form = event.target
    if (form.matches('#detail-comment-form')) {
      event.preventDefault()
      const body = form.elements.namedItem('body').value
      const button = form.querySelector('button[type="submit"]')
      if (!body.trim()) return
      button.disabled = true
      try {
        await addComment({
          courseId: detailState.courseId,
          targetType: detailState.kind,
          targetId: detailState.id,
          body,
        })
        form.reset()
        await loadComments()
      } catch (error) {
        showToast(error.message || 'Could not post your comment.')
      } finally {
        button.disabled = !form.elements.namedItem('body').value.trim()
      }
    }

    if (form.matches('#detail-task-submit-form') && detailState?.kind === 'task') {
      event.preventDefault()
      const course = coursesData.find((record) => record.id === detailState.courseId)
      const task = course?.tasks?.find((record) => record.id === detailState.id)
      if (!task) return
      const previous = (task.submissions || []).find((submission) => submission.studentId === userState.id)
      const button = form.querySelector('button[type="submit"]')
      button.disabled = true
      try {
        await submitCourseTask({
          courseId: course.id,
          taskId: task.id,
          answerText: form.elements.namedItem('answerText').value,
          file: form.elements.namedItem('file').files?.[0],
          previousSubmission: previous,
        })
        await refreshLmsDataCallback?.()
        showToast('Task submission saved.')
      } catch (error) {
        showToast(error.message || 'Could not submit the task.')
      } finally {
        button.disabled = false
      }
    }

    if (form.matches('#detail-task-edit-form') && detailState?.kind === 'task') {
      event.preventDefault()
      const button = form.querySelector('button[type="submit"]')
      button.disabled = true
      try {
        await updateCourseTask({
          taskId: detailState.id,
          title: form.elements.namedItem('title').value,
          description: form.elements.namedItem('description').value,
          dueAt: form.elements.namedItem('dueAt').value,
        })
        await refreshLmsDataCallback?.()
        showToast('Task updated.')
      } catch (error) {
        showToast(error.message || 'Could not update the task.')
      } finally {
        button.disabled = false
      }
    }
  })

  document.getElementById('item-detail-scroll')?.addEventListener('click', async (event) => {
    const deleteCommentButton = event.target.closest('[data-delete-comment]')
    if (deleteCommentButton) {
      if (!window.confirm('Delete this comment?')) return
      deleteCommentButton.disabled = true
      try {
        await deleteComment(deleteCommentButton.dataset.deleteComment)
        await loadComments()
        showToast('Comment deleted.')
      } catch (error) {
        showToast(error.message || 'Could not delete the comment.')
      }
      return
    }

    const editTaskButton = event.target.closest('#detail-edit-task')
    if (editTaskButton) {
      const form = document.getElementById('detail-task-edit-form')
      form?.classList.toggle('hidden')
      form?.classList.toggle('flex')
      return
    }

    const deleteTaskButton = event.target.closest('#detail-delete-task')
    if (deleteTaskButton) {
      const course = coursesData.find((record) => record.id === detailState.courseId)
      const task = course?.tasks?.find((record) => record.id === detailState.id)
      if (!task || !window.confirm(`Delete "${task.title}" and its submissions? This cannot be undone.`)) return
      try {
        await deleteCourseTask(task.id)
        await refreshLmsDataCallback?.()
        showToast('Task deleted.')
        goToScreenCallback?.('course-detail')
      } catch (error) {
        showToast(error.message || 'Could not delete the task.')
      }
      return
    }

    const unsubmitButton = event.target.closest('#detail-unsubmit-task')
    if (unsubmitButton) {
      if (!window.confirm('Unsubmit your work for this task?')) return
      unsubmitButton.disabled = true
      try {
        await unsubmitCourseTask(detailState.id)
        await refreshLmsDataCallback?.()
        showToast('Submission removed.')
      } catch (error) {
        showToast(error.message || 'Could not unsubmit the task.')
      } finally {
        unsubmitButton.disabled = false
      }
      return
    }

    const submissionButton = event.target.closest('[data-detail-submission]')
    if (submissionButton) {
      await openSignedUrl(getTaskSubmissionUrl, submissionButton.dataset.detailSubmission)
      return
    }

    const downloadButton = event.target.closest('#detail-download-material')
    if (downloadButton) {
      let material
      if (detailState.courseId) {
        const course = coursesData.find((record) => record.id === detailState.courseId)
        material = course?.documents?.find((record) => record.id === detailState.id)
      } else {
        material = materialsData.find((record) => record.id === detailState.id)
      }
      await openSignedUrl(
        detailState.courseId ? getCourseDocumentUrl : getLearningMaterialUrl,
        material?.storagePath
      )
      return
    }

    const deleteMaterialButton = event.target.closest('#detail-delete-material')
    if (deleteMaterialButton) {
      let material
      if (detailState.courseId) {
        const course = coursesData.find((record) => record.id === detailState.courseId)
        material = course?.documents?.find((record) => record.id === detailState.id)
        if (!material || !window.confirm(`Delete "${material.title}" from this course?`)) return
        try {
          await deleteCourseDocument(material.id, material.storagePath)
        } catch (error) {
          showToast(error.message || 'Could not delete the course material.')
          return
        }
      } else {
        material = materialsData.find((record) => record.id === detailState.id)
        if (!material || !window.confirm(`Delete "${material.title}"?`)) return
        try {
          await deleteLearningMaterial(material.id, material.storagePath)
        } catch (error) {
          showToast(error.message || 'Could not delete the material.')
          return
        }
      }
      await refreshLmsDataCallback?.()
      showToast('Material deleted.')
      goToScreenCallback?.('dashboard')
    }
  })
}
