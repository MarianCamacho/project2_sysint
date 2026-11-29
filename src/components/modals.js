import {
  activitiesData,
  coursesData,
  lmsNotificationsData,
  materialsData,
  addActivity,
} from '../utils/store.js'
import { showToast, openModal, closeModal, escapeHtml } from './uiHelpers.js'
import {
  markAllTaskNotificationsRead,
  markTaskNotificationRead,
  uploadLearningMaterial,
} from '../services/lms.js'

export function modalsAndSearchTemplate() {
  return `
    <!-- DEDICATED SEARCH SCREEN -->
    <section id="screen-search" aria-label="Search Elevora" class="screen-view flex flex-col bg-elevora-surface px-5 pt-4 pb-6">
      <div class="flex items-center gap-2.5 mb-4">
        <button type="button" data-go="screen-app-shell" class="w-9 h-9 rounded-xl bg-white border border-[#E5E0F0] flex items-center justify-center text-elevora-ink shrink-0">
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <div class="relative flex-1">
          <svg class="w-4 h-4 text-elevora-inkMuted absolute left-3.5 top-1/2 -translate-y-1/2" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <input id="global-search-input" type="search" placeholder="Search courses or learning materials..." class="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-white border border-elevora-purple text-xs text-elevora-ink focus:outline-none" />
        </div>
      </div>

      <div id="global-search-results" class="flex-1 overflow-y-auto no-scrollbar flex flex-col gap-2.5">
        <p class="text-xs text-elevora-inkMuted text-center mt-8">Type to search across shared learning materials and courses.</p>
      </div>
    </section>

    <!-- UPLOAD MATERIAL MODAL (Clean: No Community Pill, No Quick Samples) -->
    <div id="upload-modal" class="absolute inset-0 bg-[#261E35]/50 backdrop-blur-[2px] z-40 flex items-end opacity-0 pointer-events-none transition-opacity">
      <div class="modal-sheet w-full bg-white rounded-t-3xl p-5 pb-7 translate-y-full transition-transform duration-300">
        <div class="w-10 h-1 rounded-full bg-[#DED9EA] mx-auto mb-4"></div>
        <h3 class="font-display text-lg font-extrabold text-elevora-ink">Upload Learning Material</h3>
        <p class="text-xs text-elevora-inkMuted mt-0.5 mb-4">Supported: PDF, PPT, PPTX, DOC, DOCX, JPG, PNG</p>

        <form id="upload-material-form" class="flex flex-col gap-3">
          <div>
            <label for="upload-file-input" class="block text-xs font-semibold text-elevora-ink mb-1">Select File</label>
            <input id="upload-file-input" name="file" type="file" accept=".pdf,.ppt,.pptx,.doc,.docx,.jpg,.jpeg,.png" required class="w-full text-xs text-elevora-ink file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:bg-elevora-purpleLight file:text-elevora-purple file:font-bold" />
          </div>

          <div>
            <label for="upload-title-input" class="block text-xs font-semibold text-elevora-ink mb-1">Material Title</label>
            <input id="upload-title-input" name="title" type="text" maxlength="200" placeholder="e.g., Week 4 Lecture Notes" required class="w-full min-h-[44px] px-3.5 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs text-elevora-ink focus:outline-none focus:border-elevora-purple" />
          </div>

          <div>
            <label for="upload-desc-input" class="block text-xs font-semibold text-elevora-ink mb-1">Description (Optional)</label>
            <textarea id="upload-desc-input" name="description" rows="2" placeholder="Add a short note for your classmates or students..." class="w-full p-3.5 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs text-elevora-ink focus:outline-none focus:border-elevora-purple"></textarea>
          </div>

          <div class="flex gap-2.5 mt-1">
            <button type="button" data-close-modal="upload-modal" class="flex-1 min-h-[46px] rounded-xl bg-[#F3F0FA] text-elevora-inkMuted font-display font-bold text-xs">Cancel</button>
            <button type="submit" disabled class="flex-1 min-h-[46px] rounded-xl bg-elevora-purple text-white font-display font-bold text-xs shadow-btn disabled:opacity-50">Share Material</button>
          </div>
        </form>
      </div>
    </div>

    <!-- PREVIEW MODAL -->
    <div id="preview-modal" class="absolute inset-0 bg-[#261E35]/50 backdrop-blur-[2px] z-40 flex items-end opacity-0 pointer-events-none transition-opacity">
      <div class="modal-sheet w-full bg-white rounded-t-3xl p-5 pb-7 translate-y-full transition-transform duration-300">
        <div class="w-10 h-1 rounded-full bg-[#DED9EA] mx-auto mb-4"></div>
        <h3 id="preview-title" class="font-display text-lg font-extrabold text-elevora-ink"></h3>
        <p id="preview-meta" class="text-xs font-semibold text-elevora-purple mt-1"></p>
        <p id="preview-desc" class="text-xs text-elevora-inkMuted mt-3 leading-relaxed"></p>
        <button type="button" data-close-modal="preview-modal" class="mt-5 w-full min-h-[46px] rounded-xl bg-elevora-purple text-white font-display font-bold text-xs">Close Preview</button>
      </div>
    </div>

    <!-- FORGOT PASSWORD MODAL -->
    <div id="forgot-modal" class="absolute inset-0 bg-[#261E35]/50 backdrop-blur-[2px] z-40 flex items-end opacity-0 pointer-events-none transition-opacity">
      <div class="modal-sheet w-full bg-white rounded-t-3xl p-5 pb-7 translate-y-full transition-transform duration-300">
        <div class="w-10 h-1 rounded-full bg-[#DED9EA] mx-auto mb-4"></div>
        <h3 class="font-display text-lg font-extrabold text-elevora-ink">Reset Password</h3>
        <p class="text-xs text-elevora-inkMuted mt-1 mb-4">Enter your institutional email to receive a password reset link.</p>
        <input id="forgot-email-input" type="email" placeholder="you@university.edu.ph" class="w-full min-h-[46px] px-4 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs mb-3 focus:outline-none focus:border-elevora-purple" />
        <div class="flex gap-2">
          <button type="button" data-close-modal="forgot-modal" class="flex-1 min-h-[46px] rounded-xl bg-[#F3F0FA] text-elevora-inkMuted font-display font-bold text-xs">Cancel</button>
          <button type="button" id="send-reset-btn" class="flex-1 min-h-[46px] rounded-xl bg-elevora-purple text-white font-display font-bold text-xs">Send Link</button>
        </div>
      </div>
    </div>

    <!-- LEGAL MODAL -->
    <div id="legal-modal" class="absolute inset-0 bg-[#261E35]/50 backdrop-blur-[2px] z-40 flex items-end opacity-0 pointer-events-none transition-opacity">
      <div class="modal-sheet w-full bg-white rounded-t-3xl p-5 pb-7 translate-y-full transition-transform duration-300">
        <div class="w-10 h-1 rounded-full bg-[#DED9EA] mx-auto mb-4"></div>
        <h3 id="legal-title" class="font-display text-lg font-extrabold text-elevora-ink"></h3>
        <p id="legal-body" class="text-xs text-elevora-inkMuted mt-2 leading-relaxed"></p>
        <button type="button" data-close-modal="legal-modal" class="mt-5 w-full min-h-[46px] rounded-xl bg-elevora-purple text-white font-display font-bold text-xs">Got It</button>
      </div>
    </div>

    <!-- NOTIFICATIONS MODAL -->
    <div id="notifications-modal" class="absolute inset-0 bg-[#261E35]/50 backdrop-blur-[2px] z-40 flex items-end opacity-0 pointer-events-none transition-opacity">
      <div class="modal-sheet w-full bg-white rounded-t-3xl p-5 pb-7 translate-y-full transition-transform duration-300">
        <div class="w-10 h-1 rounded-full bg-[#DED9EA] mx-auto mb-4"></div>
        <h3 class="font-display text-lg font-extrabold text-elevora-ink">Notifications</h3>
        <div id="notifications-list" class="mt-4 flex flex-col gap-2.5"></div>
        <button type="button" data-close-modal="notifications-modal" class="mt-5 w-full min-h-[46px] rounded-xl bg-elevora-purple text-white font-display font-bold text-xs">Close</button>
      </div>
    </div>
  `
}

export function renderNotificationsList() {
  const notificationsList = document.getElementById('notifications-list')
  if (!notificationsList) return

  notificationsList.replaceChildren()
  const unreadCount = lmsNotificationsData.filter((notification) => !notification.is_read).length
  const badge = document.getElementById('notifications-unread-count')
  if (badge) {
    badge.textContent = unreadCount > 9 ? '9+' : String(unreadCount)
    badge.classList.toggle('hidden', unreadCount === 0)
  }

  if (lmsNotificationsData.length === 0 && activitiesData.length === 0) {
    const emptyState = document.createElement('p')
    emptyState.className = 'text-xs text-elevora-inkMuted text-center py-5'
    emptyState.textContent = "You're all caught up."
    notificationsList.append(emptyState)
    return
  }

  lmsNotificationsData.forEach((notification) => {
    const overdue = notification.notification_type === 'overdue_warning'
    const item = document.createElement('button')
    item.type = 'button'
    item.dataset.taskNotificationId = notification.id
    item.className = `w-full text-left rounded-2xl p-3.5 border cursor-pointer transition hover:shadow-card ${
      overdue ? 'border-red-200 bg-red-50' : 'border-amber-200 bg-amber-50'
    } ${notification.is_read ? 'opacity-60' : ''}`

    const heading = document.createElement('div')
    heading.className = 'flex items-start justify-between gap-2'
    const title = document.createElement('p')
    title.className = `text-xs font-bold ${overdue ? 'text-red-700' : 'text-amber-800'}`
    title.textContent = notification.title

    const chevron = document.createElement('span')
    chevron.className = 'shrink-0 text-lg leading-4 text-elevora-inkMuted'
    chevron.setAttribute('aria-hidden', 'true')
    chevron.textContent = '›'
    heading.append(title, chevron)

    const message = document.createElement('p')
    message.className = 'text-xs text-elevora-ink mt-1'
    message.textContent = notification.message

    const time = document.createElement('p')
    time.className = 'text-[10px] text-elevora-inkMuted mt-1.5'
    time.textContent = `${new Date(notification.created_at).toLocaleString()}${notification.is_read ? ' · Read' : ' · Unread'}`

    item.append(heading, message, time)
    notificationsList.append(item)
  })

  activitiesData.slice(0, 5).forEach((activity, index) => {
    const item = document.createElement('button')
    item.type = 'button'
    item.dataset.activityIndex = String(index)
    item.className = 'w-full text-left bg-elevora-surface rounded-2xl p-3.5 border border-[#E5E0F0] cursor-pointer transition hover:shadow-card'

    const heading = document.createElement('div')
    heading.className = 'flex items-start justify-between gap-2'
    const title = document.createElement('p')
    title.className = 'text-xs font-semibold text-elevora-ink'
    title.textContent = activity.title

    const chevron = document.createElement('span')
    chevron.className = 'shrink-0 text-lg leading-4 text-elevora-inkMuted'
    chevron.setAttribute('aria-hidden', 'true')
    chevron.textContent = '›'
    heading.append(title, chevron)

    const time = document.createElement('p')
    time.className = 'text-[11px] text-elevora-inkMuted mt-1'
    time.textContent = activity.time

    item.append(heading, time)
    notificationsList.append(item)
  })
}

export function initModalsAndSearch(onMaterialUploaded, onNotificationOpened, onSearchResultOpened) {
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal))
  })

  document.getElementById('send-reset-btn')?.addEventListener('click', () => {
    const val = document.getElementById('forgot-email-input').value.trim()
    if (!val || !val.includes('@')) {
      showToast('Please enter a valid email.')
      return
    }
    closeModal('forgot-modal')
    showToast(`Recovery link sent to ${val}`)
  })

  document.getElementById('open-notifications-btn')?.addEventListener('click', () => {
    const notificationsList = document.getElementById('notifications-list')
    if (!notificationsList) throw new Error('Elevora could not find the notifications list.')
    const unreadNotifications = lmsNotificationsData.filter((notification) => !notification.is_read)
    unreadNotifications.forEach((notification) => { notification.is_read = true })
    renderNotificationsList()
    openModal('notifications-modal')
    if (unreadNotifications.length) {
      void markAllTaskNotificationsRead().catch((error) => {
        unreadNotifications.forEach((notification) => { notification.is_read = false })
        renderNotificationsList()
        showToast(error.message || 'Could not mark notifications as read.')
      })
    }
  })

  document.getElementById('notifications-list')?.addEventListener('click', async (event) => {
    const notificationItem = event.target.closest('[data-task-notification-id]')
    const activityItem = event.target.closest('[data-activity-index]')

    if (notificationItem) {
      const notification = lmsNotificationsData.find(
        (record) => record.id === notificationItem.dataset.taskNotificationId
      )
      if (!notification) return

      closeModal('notifications-modal')
      if (!notification.is_read) {
        notification.is_read = true
        renderNotificationsList()
        void markTaskNotificationRead(notification.id).catch((error) => {
          notification.is_read = false
          renderNotificationsList()
          showToast(error.message || 'Could not mark the notification as read.')
        })
      }

      try {
        await onNotificationOpened?.({ kind: 'notification', item: notification })
      } catch (error) {
        showToast(error.message || 'Could not open this notification.')
      }
      return
    }

    if (activityItem) {
      const activity = activitiesData[Number(activityItem.dataset.activityIndex)]
      closeModal('notifications-modal')
      if (!activity) return
      try {
        await onNotificationOpened?.({ kind: 'activity', item: activity })
      } catch (error) {
        showToast(error.message || 'Could not open this activity.')
      }
    }
  })

  const uploadMaterialForm = document.getElementById('upload-material-form')
  uploadMaterialForm?.querySelector('#upload-file-input')?.addEventListener('change', (event) => {
    const submitButton = uploadMaterialForm.querySelector('button[type="submit"]')
    submitButton.disabled = !event.currentTarget.files?.length
  })

  uploadMaterialForm?.addEventListener('submit', async (e) => {
    e.preventDefault()
    const form = e.currentTarget
    const submitButton = form.querySelector('button[type="submit"]')
    const file = form.elements.namedItem('file').files?.[0]
    if (!file || submitButton.disabled) return

    const originalLabel = submitButton.textContent
    submitButton.disabled = true
    submitButton.textContent = 'Uploading...'
    try {
      const title = form.elements.namedItem('title').value.trim()
      const material = await uploadLearningMaterial({
        file,
        title,
        description: form.elements.namedItem('description').value,
      })
      addActivity(`Shared "${title}"`, { type: 'material', id: material.id })
      form.reset()
      await onMaterialUploaded()
      closeModal('upload-modal')
      showToast('Material uploaded successfully.')
    } catch {
      showToast('Upload failed. Please try again.')
    } finally {
      submitButton.textContent = originalLabel
      submitButton.disabled = !form.elements.namedItem('file').files?.length
    }
  })

  let searchTimeout
  const searchInput = document.getElementById('global-search-input')
  searchInput?.addEventListener('input', (e) => {
    clearTimeout(searchTimeout)
    const queryText = e.target.value.trim()
    searchTimeout = setTimeout(() => {
      const q = queryText.toLowerCase()
      const resultsEl = document.getElementById('global-search-results')
    if (!q) {
      resultsEl.innerHTML = `<p class="text-xs text-elevora-inkMuted text-center mt-8">Type to search across shared learning materials and courses.</p>`
      return
    }

      const matchedMaterials = materialsData.filter((material) =>
        `${material.title} ${material.description} ${material.uploaderName}`.toLowerCase().includes(q)
      )
      const matchedCourses = coursesData.filter((course) =>
        `${course.title} ${course.description} ${course.uploader}`.toLowerCase().includes(q)
      )
      const matchedTasks = coursesData.flatMap((course) =>
        (course.tasks || [])
          .filter((task) => `${task.title} ${task.description} ${course.title}`.toLowerCase().includes(q))
          .map((task) => ({ ...task, courseTitle: course.title }))
      )

      if (matchedMaterials.length === 0 && matchedCourses.length === 0 && matchedTasks.length === 0) {
        resultsEl.innerHTML = `<p class="text-xs text-elevora-inkMuted text-center mt-8">No results for "${escapeHtml(queryText)}".</p>`
      return
    }

      const renderGroup = (heading, records, renderRecord) => records.length
        ? `<section><h2 class="mb-2 mt-1 text-[11px] font-extrabold uppercase tracking-wide text-elevora-inkMuted">${heading}</h2><div class="flex flex-col gap-2">${records.map(renderRecord).join('')}</div></section>`
        : ''

      resultsEl.innerHTML = [
        renderGroup('Courses', matchedCourses, (course) => `
          <article class="rounded-2xl border border-[#E5E0F0] bg-white p-3.5">
            <p class="font-display text-xs font-bold text-elevora-ink">${escapeHtml(course.title)}</p>
            <p class="text-[11px] text-elevora-inkMuted">${escapeHtml(course.uploader)}</p>
          </article>
        `),
        renderGroup('Materials', matchedMaterials, (material) => `
          <button type="button" data-search-material="${escapeHtml(material.id)}" class="w-full text-left cursor-pointer rounded-2xl border border-[#E5E0F0] bg-white p-3.5">
            <span class="text-[10px] font-bold uppercase text-elevora-purple">${escapeHtml(material.fileType)} Material</span>
            <p class="mt-0.5 font-display text-xs font-bold text-elevora-ink">${escapeHtml(material.title)}</p>
            <p class="text-[11px] text-elevora-inkMuted">${escapeHtml(material.uploaderName)} · ${escapeHtml(material.uploaderRole)}</p>
          </button>
        `),
        renderGroup('Tasks', matchedTasks, (task) => `
          <button type="button" data-search-task="${escapeHtml(task.id)}" data-search-course="${escapeHtml(task.courseId)}" class="w-full text-left cursor-pointer rounded-2xl border border-[#E5E0F0] bg-white p-3.5">
            <span class="text-[10px] font-bold uppercase text-elevora-amber">Task · ${escapeHtml(task.courseTitle)}</span>
            <p class="mt-0.5 font-display text-xs font-bold text-elevora-ink">${escapeHtml(task.title)}</p>
          </button>
        `),
      ].join('')
    }, 300)
  })

  document.getElementById('global-search-results')?.addEventListener('click', (event) => {
    const materialButton = event.target.closest('[data-search-material]')
    if (materialButton) {
      onSearchResultOpened?.({ type: 'material', id: materialButton.dataset.searchMaterial })
      return
    }
    const taskButton = event.target.closest('[data-search-task]')
    if (taskButton) {
      onSearchResultOpened?.({
        type: 'task',
        id: taskButton.dataset.searchTask,
        courseId: taskButton.dataset.searchCourse,
      })
      return
    }
  })
}