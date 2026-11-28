import { userState, coursesData, activitiesData, renderAvatarHtml, setUserFromAuth } from '../utils/store.js'
import { showToast, openModal } from '../components/uiHelpers.js'
import { signOutUser, getAuthErrorMessage } from '../services/auth.js'

export function homeTabsTemplate() {
  return `
    <!-- TAB 1: HOME -->
    <div id="tab-home" class="tab-panel active">
      <!-- Greeting Banner (No Role Eyebrow) -->
      <div class="rounded-3xl bg-gradient-to-br from-elevora-purple to-elevora-purpleDark text-white p-5 shadow-btn mb-4 relative overflow-hidden">
        <div class="relative z-10">
          <h1 id="dashboard-greeting" class="font-display text-xl font-extrabold leading-snug">Hello, Iskolar!</h1>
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
      <h2 class="font-display text-lg font-extrabold text-elevora-ink mb-1">My Learning</h2>
      <p class="text-xs text-elevora-inkMuted mb-4">Your active courses and enrolled classes.</p>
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
  const homeCourses = document.getElementById('home-courses-list')
  if (homeCourses) {
    homeCourses.innerHTML = coursesData.length === 0
      ? `
        <div class="w-full bg-white rounded-2xl p-4 border border-dashed border-[#DCD5EE] text-center">
          <p class="font-display text-xs font-bold text-elevora-ink">No courses yet</p>
          <p class="text-[11px] text-elevora-inkMuted mt-1">Your enrolled courses will appear here.</p>
        </div>
      `
      : coursesData
      .map(
        (c) => `
        <div class="min-w-[205px] max-w-[205px] bg-white rounded-2xl p-3.5 border border-[#E5E0F0] shadow-card flex flex-col justify-between">
          <h3 class="font-display text-[13px] font-bold text-elevora-ink leading-snug line-clamp-2">${c.title}</h3>
          <p class="text-[11px] text-elevora-inkMuted mt-2 truncate">${c.uploader}</p>
        </div>
      `
      )
      .join('')
  }

  const viewAllCoursesButton = document.getElementById('home-courses-view-all')
  if (viewAllCoursesButton) viewAllCoursesButton.hidden = coursesData.length === 0

  const allCourses = document.getElementById('all-courses-list')
  if (allCourses) {
    allCourses.innerHTML = coursesData.length === 0
      ? `
        <div class="bg-white rounded-2xl p-5 border border-dashed border-[#DCD5EE] text-center">
          <p class="font-display text-sm font-bold text-elevora-ink">No courses yet</p>
          <p class="text-xs text-elevora-inkMuted mt-1">Your enrolled courses will appear here.</p>
        </div>
      `
      : coursesData
      .map(
        (c) => `
        <div class="bg-white rounded-2xl p-4 border border-[#E5E0F0] shadow-card">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h3 class="font-display text-sm font-bold text-elevora-ink">${c.title}</h3>
              <p class="text-xs text-elevora-inkMuted mt-0.5">${c.uploader}</p>
            </div>
            <span class="text-xs font-bold text-elevora-purple">${c.progress}%</span>
          </div>
          <div class="w-full h-1.5 bg-[#ECE8F5] rounded-full overflow-hidden mt-3">
            <div class="h-full bg-elevora-purple rounded-full" style="width:${c.progress}%"></div>
          </div>
        </div>
      `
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
              <p class="text-xs font-semibold text-elevora-ink truncate">${a.title}</p>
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

export function initHomeEvents(goToScreen, switchTab) {
  document.getElementById('home-quick-upload')?.addEventListener('click', () => {
    openModal('upload-modal')
  })

  document.querySelectorAll('[data-switch-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.switchTab))
  })

  document.getElementById('logout-btn')?.addEventListener('click', async (e) => {
    const button = e.currentTarget
    button.disabled = true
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
    }
  })
}
