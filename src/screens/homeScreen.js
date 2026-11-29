import {
  userState,
  coursesData,
  activitiesData,
  lmsDataLoading,
  renderAvatarHtml,
  setUserFromAuth,
} from '../utils/store.js'
import { showToast, openModal, escapeHtml, linkifyText } from '../components/uiHelpers.js'
import { signOutUser, getAuthErrorMessage } from '../services/auth.js'
import {
  createCourse,
  getCourseDocumentUrl,
  joinCourse,
} from '../services/lms.js'

export function homeTabsTemplate() {
  return `
    <!-- TAB 1: HOME -->
    <div id="tab-home" class="tab-panel active">
      <!-- Greeting Banner (No Role Eyebrow) -->
      <div class="rounded-3xl bg-gradient-to-br from-elevora-purple to-elevora-purpleDark text-white p-5 shadow-btn mb-4 relative overflow-hidden">
        <div class="relative z-10">
          <h1 id="dashboard-greeting" class="break-words font-display text-xl font-extrabold leading-snug">Hello, Iskolar!</h1>
          <p class="text-xs text-white/85 mt-1">Ready to explore, share, and elevate your learning today?</p>
        </div>
        <img src="/owl-mascot.svg" alt="" aria-hidden="true" class="w-24 h-24 opacity-15 absolute -right-2 -bottom-3 pointer-events-none" />
      </div>

      <!-- Facebook-Style Compact Upload Composer -->
      <button type="button" id="home-quick-upload" class="w-full bg-white rounded-2xl p-3 border border-[#E5E0F0] shadow-card flex items-center gap-3 mb-5 hover:border-elevora-purple/40 active:scale-[0.99] transition text-left">
        <div class="js-user-avatar w-9 h-9 rounded-full overflow-hidden shrink-0 border border-elevora-purple/20"></div>
        <span class="flex-1 text-xs text-elevora-inkMuted bg-elevora-surface px-3.5 py-2.5 rounded-full border border-[#ECE8F5]">
          Share a learning material...
        </span>
        <span class="w-8 h-8 rounded-xl bg-elevora-purpleLight text-elevora-purple flex items-center justify-center shrink-0">
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
        </span>
      </button>

      <!-- Continue Learning (Compact: Course Title + Uploader Only) -->
      <div class="flex items-center justify-between mb-2.5">
        <h2 class="font-display text-sm font-extrabold text-elevora-ink">Continue Learning</h2>
        <button type="button" id="home-courses-view-all" data-switch-tab="tab-learning" class="text-xs font-bold text-elevora-purple hover:underline">View All</button>
      </div>
      <div id="home-courses-list" class="flex gap-3 overflow-x-auto no-scrollbar pb-1 mb-5"></div>

      <!-- Recent Activity -->
      <div class="flex items-center justify-between mb-2.5">
        <h2 class="font-display text-sm font-extrabold text-elevora-ink">Recent Activity</h2>
      </div>
      <div id="home-activity-list" class="flex flex-col gap-2.5"></div>
    </div>

    <!-- TAB 2: MY LEARNING -->
    <div id="tab-learning" class="tab-panel">
    <div class="mb-1 flex items-center justify-between gap-2">
      <h2 class="font-display text-lg font-extrabold text-elevora-ink">My Learning</h2>
      <button type="button" id="create-course-toggle" aria-label="Create a course" title="Create a course" class="hidden h-9 w-9 shrink-0 rounded-xl bg-elevora-purple text-lg font-bold text-white" aria-expanded="false">+</button>
    </div>
      <p class="text-xs text-elevora-inkMuted mb-4">Your active courses and enrolled classes.</p>

    <div id="instructor-course-tools" class="hidden bg-white rounded-2xl p-4 border border-[#E5E0F0] shadow-card mb-4">
      <form id="create-course-form" class="hidden flex-col gap-2.5">
        <label for="create-course-title" class="text-xs font-semibold text-elevora-ink">Course title</label>
        <input id="create-course-title" name="title" type="text" maxlength="200" required placeholder="Course title" aria-describedby="create-course-title-error" class="w-full min-h-[42px] px-3.5 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs focus:outline-none focus:border-elevora-purple" />
        <p id="create-course-title-error" class="hidden text-[11px] text-red-600" role="alert"></p>
          <textarea name="description" rows="2" placeholder="Description (optional)" aria-label="Course description" class="w-full p-3.5 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs focus:outline-none focus:border-elevora-purple"></textarea>
        <div class="flex gap-2">
          <button type="button" id="create-course-cancel" class="min-h-[44px] flex-1 rounded-xl border border-[#E5E0F0] text-xs font-bold text-elevora-inkMuted">Cancel</button>
          <button type="submit" disabled class="min-h-[44px] flex-1 rounded-xl bg-elevora-purple text-white font-display font-bold text-xs disabled:opacity-50">Create Course</button>
        </div>
        </form>
      <p id="create-course-hint" class="text-[11px] text-elevora-inkMuted">Create a course to share materials with your students.</p>
      </div>

      <div id="student-course-tools" class="hidden bg-white rounded-2xl p-4 border border-[#E5E0F0] shadow-card mb-4">
        <h3 class="font-display text-sm font-bold text-elevora-ink mb-3">Join a Course</h3>
        <form id="join-course-form" class="flex gap-2">
          <input name="joinCode" type="text" maxlength="20" required placeholder="Enter course code" aria-label="Course join code" class="min-w-0 flex-1 min-h-[42px] px-3.5 rounded-xl bg-elevora-surface border border-[#E5E0F0] text-xs uppercase focus:outline-none focus:border-elevora-purple" />
          <button type="submit" class="min-h-[42px] px-4 rounded-xl bg-elevora-purple text-white font-display font-bold text-xs">Join</button>
        </form>
      </div>

      <div id="all-courses-list" class="flex flex-col gap-3"></div>
    </div>

    <!-- TAB 4: SETTINGS -->
    <div id="tab-settings" class="tab-panel">
      <h2 class="font-display text-lg font-extrabold text-elevora-ink mb-1">Settings</h2>
      <p class="text-xs text-elevora-inkMuted mb-4">Manage your account and app preferences.</p>

      <div class="bg-white rounded-2xl border border-[#E5E0F0] divide-y divide-[#F1EEF8] shadow-card overflow-hidden">
        <button type="button" data-go="screen-profile" class="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-elevora-purpleSoft transition">
          <span class="text-sm font-semibold text-elevora-ink">View & Edit Profile</span>
          <svg class="w-4 h-4 text-elevora-inkMuted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
        </button>
        <div class="px-4 py-3.5 flex items-center justify-between">
          <span class="text-sm font-semibold text-elevora-ink">Push Notifications</span>
          <input type="checkbox" checked class="w-4 h-4 accent-elevora-purple" />
        </div>
        <button type="button" id="logout-btn" class="w-full px-4 py-3.5 flex items-center justify-between text-left text-red-600 hover:bg-red-50 transition">
          <span class="text-sm font-bold">Log Out</span>
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>
        </button>
      </div>
    </div>
  `
}

export function renderHomeSections() {
  const instructorTools = document.getElementById('instructor-course-tools')
  if (instructorTools) instructorTools.classList.toggle('hidden', userState.role !== 'Professor')
  const createCourseToggle = document.getElementById('create-course-toggle')
  if (createCourseToggle) createCourseToggle.classList.toggle('hidden', userState.role !== 'Professor')
  const studentTools = document.getElementById('student-course-tools')
  if (studentTools) studentTools.classList.toggle('hidden', userState.role !== 'Student')

  const homeCourses = document.getElementById('home-courses-list')
  if (homeCourses) {
    const emptyCoursesDescription = userState.role === 'Professor'
      ? 'Create a course to share materials with your students.'
      : 'Join a course with the code provided by your professor.'
    homeCourses.innerHTML = lmsDataLoading
      ? '<div class="h-24 min-w-[205px] animate-pulse rounded-2xl bg-white"></div><div class="h-24 min-w-[205px] animate-pulse rounded-2xl bg-white"></div>'
      : coursesData.length === 0
      ? `
        <div class="w-full bg-white rounded-2xl p-4 border border-dashed border-[#DCD5EE] text-center">
          <p class="font-display text-xs font-bold text-elevora-ink">No courses yet</p>
          <p class="text-[11px] text-elevora-inkMuted mt-1">${emptyCoursesDescription}</p>
        </div>
      `
      : coursesData
      .map(
        (c) => `
        <button type="button" data-open-course="${escapeHtml(c.id)}" class="min-w-[205px] max-w-[205px] bg-white rounded-2xl p-3.5 border border-[#E5E0F0] shadow-card flex flex-col justify-between text-left hover:border-elevora-purple/50 transition">
          <h3 class="font-display text-[13px] font-bold text-elevora-ink leading-snug line-clamp-2">${escapeHtml(c.title)}</h3>
          <p class="text-[11px] text-elevora-inkMuted mt-2 truncate">${escapeHtml(c.uploader)}</p>
        </button>
      `
      )
      .join('')
  }

  const viewAllCoursesButton = document.getElementById('home-courses-view-all')
  if (viewAllCoursesButton) viewAllCoursesButton.hidden = coursesData.length === 0

  const allCourses = document.getElementById('all-courses-list')
  if (allCourses) {
    const emptyCoursesDescription = userState.role === 'Professor'
      ? 'Create a course above to share materials with your students.'
      : 'Enter a course code above to join your first course.'
    allCourses.innerHTML = lmsDataLoading
      ? '<div class="h-28 animate-pulse rounded-2xl bg-white"></div><div class="h-28 animate-pulse rounded-2xl bg-white"></div>'
      : coursesData.length === 0
      ? `
        <div class="bg-white rounded-2xl p-5 border border-dashed border-[#DCD5EE] text-center">
          <p class="font-display text-sm font-bold text-elevora-ink">No courses yet</p>
          <p class="text-xs text-elevora-inkMuted mt-1">${emptyCoursesDescription}</p>
          <button type="button" data-empty-course-action class="mt-3 rounded-xl bg-elevora-purple px-4 py-2 text-xs font-bold text-white">${userState.role === 'Professor' ? 'Create your first course' : 'Join a course'}</button>
        </div>
      `
      : coursesData
      .map(
        (c) => {
          const documents = c.documents || []
          return `
        <div class="bg-white rounded-2xl p-4 border border-[#E5E0F0] shadow-card">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <button type="button" data-open-course="${escapeHtml(c.id)}" class="font-display text-sm font-bold text-elevora-ink text-left hover:text-elevora-purple">${escapeHtml(c.title)}</button>
              <p class="text-xs text-elevora-inkMuted mt-0.5">${escapeHtml(c.uploader)}</p>
              ${c.description ? `<p class="mt-2 text-xs text-elevora-inkMuted">${linkifyText(c.description)}</p>` : ''}
            </div>
            ${c.joinCode ? `<button type="button" data-copy-course-code="${escapeHtml(c.joinCode)}" class="shrink-0 rounded-lg bg-elevora-purpleSoft px-2.5 py-1.5 text-[10px] font-bold text-elevora-purple">Code: ${escapeHtml(c.joinCode)}</button>` : ''}
          </div>
          <div class="mt-4 border-t border-[#F2EFF9] pt-3">
            <h4 class="text-xs font-bold text-elevora-ink mb-2">Course Documents</h4>
            ${documents.length === 0
              ? '<p class="text-[11px] text-elevora-inkMuted">No documents uploaded yet.</p>'
              : `<div class="flex flex-col gap-2">${documents.map((document) => `
                <div class="flex items-center gap-2 rounded-xl bg-elevora-surface p-2.5">
                  <div class="min-w-0 flex-1">
                    <p class="text-xs font-semibold text-elevora-ink truncate">${escapeHtml(document.title)}</p>
                    <p class="text-[10px] text-elevora-inkMuted">${escapeHtml(document.fileType)}${document.uploadedAt ? ` • ${escapeHtml(document.uploadedAt)}` : ''}</p>
                  </div>
                  <button type="button" data-download-course-document="${escapeHtml(document.id)}" class="shrink-0 rounded-lg bg-elevora-purple px-3 py-2 text-[10px] font-bold text-white">Open</button>
                </div>
              `).join('')}</div>`}
          </div>
        </div>
      `
        }
      )
      .join('')
  }

  const activityEl = document.getElementById('home-activity-list')
  if (activityEl) {
    if (activitiesData.length === 0) {
      activityEl.innerHTML = `
        <div class="bg-white rounded-2xl p-4 border border-dashed border-[#DCD5EE] text-center">
          <p class="text-xs text-elevora-inkMuted">No recent activity yet. Share a learning material or explore a course to get started!</p>
        </div>
      `
    } else {
      activityEl.innerHTML = activitiesData
        .slice(0, 5)
        .map(
          (a) => `
          <div class="bg-white rounded-2xl p-3 border border-[#E5E0F0] flex items-center gap-3">
            <div class="w-8 h-8 rounded-xl bg-elevora-purpleLight text-elevora-purple flex items-center justify-center shrink-0">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            </div>
            <div class="min-w-0 flex-1">
              <p class="text-xs font-semibold text-elevora-ink truncate">${escapeHtml(a.title)}</p>
              <p class="text-[11px] text-elevora-inkMuted">${a.time}</p>
            </div>
          </div>
        `
        )
        .join('')
    }
  }

  document.querySelectorAll('.js-user-avatar').forEach((el) => {
    el.innerHTML = renderAvatarHtml(userState.avatarType, userState.avatarId, userState.customAvatarUrl)
  })
}

export function initHomeEvents(goToScreen, switchTab, refreshLmsData, openCourseDetail) {
  document.getElementById('home-quick-upload')?.addEventListener('click', () => {
    openModal('upload-modal')
  })

  document.querySelectorAll('[data-switch-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.switchTab))
  })

  const courseForm = document.getElementById('create-course-form')
  const courseTitleInput = courseForm?.elements.namedItem('title')
  const courseTitleError = document.getElementById('create-course-title-error')
  const createCourseToggle = document.getElementById('create-course-toggle')
  const syncCreateCourseValidity = () => {
    const valid = Boolean(courseTitleInput.value.trim())
    courseTitleError.textContent = valid ? '' : 'Course title is required.'
    courseTitleError.classList.toggle('hidden', valid)
    courseForm.querySelector('button[type="submit"]').disabled = !valid
  }

  createCourseToggle?.addEventListener('click', () => {
    const open = courseForm.classList.contains('hidden')
    courseForm.classList.toggle('hidden', !open)
    courseForm.classList.toggle('flex', open)
    createCourseToggle.setAttribute('aria-expanded', String(open))
    document.getElementById('create-course-hint').classList.toggle('hidden', open)
    if (open) courseTitleInput.focus()
  })

  document.getElementById('create-course-cancel')?.addEventListener('click', () => {
    courseForm.reset()
    courseForm.classList.add('hidden')
    courseForm.classList.remove('flex')
    createCourseToggle.setAttribute('aria-expanded', 'false')
    document.getElementById('create-course-hint').classList.remove('hidden')
    syncCreateCourseValidity()
  })

  courseTitleInput?.addEventListener('input', syncCreateCourseValidity)
  syncCreateCourseValidity()

  document.getElementById('all-courses-list')?.addEventListener('click', (event) => {
    if (!event.target.closest('[data-empty-course-action]')) return
    if (userState.role === 'Professor') {
      createCourseToggle.click()
    } else {
      document.getElementById('join-course-form')?.elements.namedItem('joinCode')?.focus()
    }
  })

  document.getElementById('create-course-form')?.addEventListener('submit', async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const submitButton = form.querySelector('button[type="submit"]')
    const originalLabel = submitButton.textContent
    submitButton.disabled = true
    submitButton.textContent = 'Creating...'
    try {
      const course = await createCourse(
        form.elements.namedItem('title').value,
        form.elements.namedItem('description').value
      )
      form.reset()
      await refreshLmsData()
      courseForm.classList.add('hidden')
      courseForm.classList.remove('flex')
      createCourseToggle.setAttribute('aria-expanded', 'false')
      document.getElementById('create-course-hint').classList.remove('hidden')
      syncCreateCourseValidity()
      showToast(`Course created. Share join code ${course.course_join_code} with your students.`)
    } catch (error) {
      showToast(error.message || 'Could not create the course.')
    } finally {
      submitButton.textContent = originalLabel
      syncCreateCourseValidity()
    }
  })

  document.getElementById('join-course-form')?.addEventListener('submit', async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const submitButton = form.querySelector('button[type="submit"]')
    const originalLabel = submitButton.textContent
    submitButton.disabled = true
    submitButton.textContent = 'Joining...'
    try {
      const course = await joinCourse(form.elements.namedItem('joinCode').value)
      form.reset()
      await refreshLmsData()
      showToast(`You joined "${course.course_title}".`)
    } catch (error) {
      showToast(error.message || 'Could not join the course.')
    } finally {
      submitButton.textContent = originalLabel
      submitButton.disabled = false
    }
  })

  const coursesList = document.getElementById('all-courses-list')
  const homeCoursesList = document.getElementById('home-courses-list')

  const handleCourseOpen = (event) => {
    const button = event.target.closest('[data-open-course]')
    if (button) void openCourseDetail(button.dataset.openCourse)
  }

  coursesList?.addEventListener('click', handleCourseOpen)
  homeCoursesList?.addEventListener('click', handleCourseOpen)

  coursesList?.addEventListener('click', async (event) => {
    const copyButton = event.target.closest('[data-copy-course-code]')
    if (copyButton) {
      try {
        await navigator.clipboard.writeText(copyButton.dataset.copyCourseCode)
        showToast('Course code copied.')
      } catch {
        showToast(`Course join code: ${copyButton.dataset.copyCourseCode}`)
      }
      return
    }

    const downloadButton = event.target.closest('[data-download-course-document]')
    if (!downloadButton) return

    const documentRecord = coursesData
      .flatMap((course) => course.documents || [])
      .find((document) => document.id === downloadButton.dataset.downloadCourseDocument)

    if (!documentRecord) {
      showToast('That document is no longer available. Refresh the course list.')
      return
    }

    const openedWindow = window.open('about:blank', '_blank')
    if (!openedWindow) {
      showToast('Allow pop-ups to open course documents.')
      return
    }
    openedWindow.opener = null

    try {
      const signedUrl = await getCourseDocumentUrl(documentRecord.storagePath)
      openedWindow.location.replace(signedUrl)
    } catch (error) {
      openedWindow.close()
      showToast(error.message || 'Could not open the course document.')
    }
  })

  document.getElementById('logout-btn')?.addEventListener('click', async (e) => {
    if (!window.confirm('Log out of Elevora LMS?')) return
    const button = e.currentTarget
    const originalLabel = button.querySelector('span')?.textContent
    button.disabled = true
    if (button.querySelector('span')) button.querySelector('span').textContent = 'Logging out...'
    try {
      const { error } = await signOutUser()
      if (error) throw error
      setUserFromAuth(null)
      goToScreen('screen-login')
      showToast('You have been logged out.')
    } catch (error) {
      showToast(getAuthErrorMessage(error, 'Could not log out. Please try again.'))
    } finally {
      button.disabled = false
      if (button.querySelector('span')) button.querySelector('span').textContent = originalLabel
    }
  })
}
