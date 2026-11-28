import {
  activitiesData,
  coursesData,
  lmsNotificationsData,
  materialsData,
} from '../utils/store.js'
import { showToast, openModal, closeModal, escapeHtml } from './uiHelpers.js'
import { markTaskNotificationRead } from '../services/lms.js'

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
            <input id="upload-file-input" type="file" accept=".pdf,.ppt,.pptx,.doc,.docx,.jpg,.jpeg,.png" required class="w-full text-xs text-elevora-ink file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:bg-elevora-purpleLight file:text-elevora-purple file:font-bold" />
          </div>

          <div>
            <label for="upload-title-input" class="block text-xs font-semibold text-elevora-ink mb-1">Material Title</label>
            <input id="upload-title-input" type="text" placeholder="e.g., Week 4 Lecture Notes" required class="w-full min-h-[44px] px-3.5 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs text-elevora-ink focus:outline-none focus:border-elevora-purple" />
          </div>

          <div>
            <label for="upload-desc-input" class="block text-xs font-semibold text-elevora-ink mb-1">Description (Optional)</label>
            <textarea id="upload-desc-input" rows="2" placeholder="Add a short note for your classmates or students..." class="w-full p-3.5 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs text-elevora-ink focus:outline-none focus:border-elevora-purple"></textarea>
          </div>

          <div class="flex gap-2.5 mt-1">
            <button type="button" data-close-modal="upload-modal" class="flex-1 min-h-[46px] rounded-xl bg-[#F3F0FA] text-elevora-inkMuted font-display font-bold text-xs">Cancel</button>
            <button type="submit" class="flex-1 min-h-[46px] rounded-xl bg-elevora-purple text-white font-display font-bold text-xs shadow-btn">Share Material</button>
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
    item.className = `w-full text-left rounded-2xl p-3.5 border ${
      overdue ? 'border-red-200 bg-red-50' : 'border-amber-200 bg-amber-50'
    } ${notification.is_read ? 'opacity-60' : ''}`

    const title = document.createElement('p')
    title.className = `text-xs font-bold ${overdue ? 'text-red-700' : 'text-amber-800'}`
    title.textContent = notification.title

    const message = document.createElement('p')
    message.className = 'text-xs text-elevora-ink mt-1'
    message.textContent = notification.message

    const time = document.createElement('p')
    time.className = 'text-[10px] text-elevora-inkMuted mt-1.5'
    time.textContent = `${new Date(notification.created_at).toLocaleString()}${notification.is_read ? ' · Read' : ' · Tap to mark read'}`

    item.append(title, message, time)
    notificationsList.append(item)
  })

  activitiesData.slice(0, 5).forEach((activity) => {
    const item = document.createElement('div')
    item.className = 'bg-elevora-surface rounded-2xl p-3.5 border border-[#E5E0F0]'

    const title = document.createElement('p')
    title.className = 'text-xs font-semibold text-elevora-ink'
    title.textContent = activity.title

    const time = document.createElement('p')
    time.className = 'text-[11px] text-elevora-inkMuted mt-1'
    time.textContent = activity.time

    item.append(title, time)
    notificationsList.append(item)
  })
}

export function initModalsAndSearch(onMaterialUploaded) {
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
    renderNotificationsList()
    openModal('notifications-modal')
  })

  document.getElementById('notifications-list')?.addEventListener('click', async (event) => {
    const item = event.target.closest('[data-task-notification-id]')
    if (!item) return

    const notification = lmsNotificationsData.find(
      (record) => record.id === item.dataset.taskNotificationId
    )
    if (!notification || notification.is_read) return

    try {
      await markTaskNotificationRead(notification.id)
      notification.is_read = true
      renderNotificationsList()
    } catch (error) {
      showToast(error.message || 'Could not mark the reminder as read.')
    }
  })

  // Storage is intentionally deferred from Stage 2, so do not save fake local uploads.
  document.getElementById('upload-material-form')?.addEventListener('submit', (e) => {
    e.preventDefault()
    showToast('File uploads will be available after Supabase Storage is configured.')
  })

  // Dedicated Search Screen Input
  document.getElementById('global-search-input')?.addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase()
    const resultsEl = document.getElementById('global-search-results')
    if (!q) {
      resultsEl.innerHTML = `<p class="text-xs text-elevora-inkMuted text-center mt-8">Type to search across shared learning materials and courses.</p>`
      return
    }

    const matchedMats = materialsData.filter((m) => m.title.toLowerCase().includes(q) || m.uploaderName.toLowerCase().includes(q))
    const matchedCourses = coursesData.filter((c) => c.title.toLowerCase().includes(q) || c.uploader.toLowerCase().includes(q))

    if (matchedMats.length === 0 && matchedCourses.length === 0) {
      resultsEl.innerHTML = `<p class="text-xs text-elevora-inkMuted text-center mt-8">No results found for "${escapeHtml(e.target.value)}".</p>`
      return
    }

    resultsEl.innerHTML = [
      ...matchedMats.map(
        (m) => `
        <div class="bg-white rounded-2xl p-3.5 border border-[#E5E0F0]">
          <span class="text-[10px] font-bold text-elevora-purple uppercase">${m.fileType} Material</span>
          <p class="font-display text-xs font-bold text-elevora-ink mt-0.5">${escapeHtml(m.title)}</p>
          <p class="text-[11px] text-elevora-inkMuted">${escapeHtml(m.uploaderName)} • ${escapeHtml(m.uploaderRole)}</p>
        </div>
      `
      ),
      ...matchedCourses.map(
        (c) => `
        <div class="bg-white rounded-2xl p-3.5 border border-[#E5E0F0]">
          <span class="text-[10px] font-bold text-elevora-amber uppercase">Course</span>
          <p class="font-display text-xs font-bold text-elevora-ink mt-0.5">${escapeHtml(c.title)}</p>
          <p class="text-[11px] text-elevora-inkMuted">${escapeHtml(c.uploader)}</p>
        </div>
      `
      ),
    ].join('')
  })
}