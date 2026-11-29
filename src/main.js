import './style.css'
import {
  userState,
  coursesData,
  setUserFromAuth,
  replaceLmsData,
  replaceNotificationsData,
  clearLmsData,
  setLmsDataLoading,
  saveState,
} from './utils/store.js'
import { onAuthStateChange } from './services/auth.js'
import { fetchLmsData, fetchTaskNotifications } from './services/lms.js'
import { supabase } from './supabaseClient.js'
import { showToast } from './components/uiHelpers.js'
import { toastTemplate } from './components/toast.js'
import { bottomNavTemplate } from './components/bottomNav.js'
import {
  modalsAndSearchTemplate,
  initModalsAndSearch,
  renderNotificationsList,
} from './components/modals.js'
import { modalSheetTemplate, initModalSheet } from './components/modalSheet.js'
import { splashScreenTemplate, initSplashScreen } from './screens/splashScreen.js'
import { loginScreenTemplate, initLoginScreen, openPasswordRecoverySheet } from './screens/loginScreen.js'
import { signupScreenTemplate, initSignupScreen } from './screens/signupScreen.js'
import { profileSetupScreenTemplate, populateSetupForm, initProfileSetupScreen } from './screens/profileSetupScreen.js'
import { homeTabsTemplate, renderHomeSections, initHomeEvents } from './screens/homeScreen.js'
import {
  courseDetailScreenTemplate,
  clearSelectedCourse,
  initCourseScreen,
  openCourseDetail,
  refreshSelectedCourseMembers,
  renderCourseDetail,
  getSelectedCourseId,
} from './screens/courseScreen.js'
import {
  materialsTabTemplate,
  renderMaterialsFeed,
  initMaterialsScreen,
  openMaterialPreview,
} from './screens/Settings/materialsScreen.js'
import { profileScreensTemplate, syncProfileView, initProfileScreens } from './screens/Settings/profileScreen.js'
import { initPasswordToggles } from './utils/validation.js'
import {
  detailScreenTemplate,
  initDetailScreen,
  openTaskDetail,
  openMaterialDetail,
  renderDetail,
} from './screens/detailScreen.js'

const app = document.querySelector('#app')

if (!app) {
  throw new Error('Elevora could not find the #app mount element.')
}

app.innerHTML = `
  <div class="stage-wrapper">
    <div class="preview-toolbar" role="group" aria-label="Smartphone Viewport Size">
      <button type="button" data-viewport="small">Small (360px)</button>
      <button type="button" data-viewport="standard" class="active">Standard (390px)</button>
      <button type="button" data-viewport="large">Large (430px)</button>
    </div>

    <main class="phone-frame" id="phoneFrame" data-size="standard">
      ${toastTemplate()}
      ${splashScreenTemplate()}
      ${loginScreenTemplate()}
      ${signupScreenTemplate()}
      ${profileSetupScreenTemplate()}

      <!-- UNIFIED STUDENT & PROFESSOR APP SHELL -->
      <section class="screen" id="screen-dashboard" aria-label="Elevora Dashboard">
        <header class="px-5 pt-4 pb-3 flex items-center justify-between bg-elevora-surface shrink-0">
          <button type="button" data-nav="profile" class="flex min-w-0 flex-1 items-center gap-2.5 text-left">
            <div class="js-user-avatar w-10 h-10 rounded-full overflow-hidden border-2 border-white shadow-sm"></div>
            <div class="min-w-0">
              <p id="header-user-name" class="break-words font-display text-sm font-extrabold text-elevora-ink leading-tight">Iskolar</p>
              <p class="text-[11px] text-elevora-inkMuted">Elevora LMS</p>
            </div>
          </button>

          <div class="flex shrink-0 items-center gap-2">
            <button type="button" id="open-search-btn" aria-label="Search" class="w-9 h-9 rounded-xl bg-white border border-[#E5E0F0] text-elevora-ink flex items-center justify-center hover:border-elevora-purple transition">
              <svg class="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            </button>
            <button type="button" id="open-notifications-btn" aria-label="Notifications" class="relative w-9 h-9 rounded-xl bg-white border border-[#E5E0F0] text-elevora-ink flex items-center justify-center hover:border-elevora-purple transition">
              <span id="notifications-unread-count" class="hidden absolute -right-1 -top-1 min-w-4 h-4 rounded-full bg-red-500 px-1 text-[9px] font-bold leading-4 text-white"></span>
              <svg class="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>
            </button>
          </div>
        </header>

        <div class="flex-1 overflow-y-auto no-scrollbar px-5 pb-6">
          ${homeTabsTemplate()}
          ${materialsTabTemplate()}
        </div>

        ${bottomNavTemplate()}
      </section>

      ${courseDetailScreenTemplate()}
      ${detailScreenTemplate()}
      ${profileScreensTemplate()}
      ${modalsAndSearchTemplate()}
      ${modalSheetTemplate()}
    </main>
  </div>
`

// Screen Navigation (Supports both short keys like 'login' and full IDs like 'screen-login')
const screens = {
  splash: document.getElementById('screen-splash'),
  login: document.getElementById('screen-login'),
  signup: document.getElementById('screen-signup'),
  'profile-setup': document.getElementById('screen-profile-setup'),
  'profile-success': document.getElementById('screen-profile-success'),
  dashboard: document.getElementById('screen-dashboard'),
  'course-detail': document.getElementById('screen-course-detail'),
  'item-detail': document.getElementById('screen-item-detail'),
  profile: document.getElementById('screen-profile'),
  'edit-profile': document.getElementById('screen-edit-profile'),
  search: document.getElementById('screen-search'),
}

function goToScreen(target) {
  const normalized = target.replace(/^screen-/, '')
  let resolvedKey = normalized === 'app-shell' ? 'dashboard' : normalized
  const privateScreens = new Set(['dashboard', 'course-detail', 'item-detail', 'profile', 'edit-profile', 'search', 'profile-setup', 'profile-success'])
  if (!userState.isAuthenticated && privateScreens.has(resolvedKey)) resolvedKey = 'login'

  Object.entries(screens).forEach(([key, el]) => {
    if (el) el.classList.toggle('active', key === resolvedKey)
  })

  if (resolvedKey === 'signup') {
    const signupScroll = document.getElementById('signupScroll')
    if (signupScroll) signupScroll.scrollTop = 0
  }
}

function switchTab(tabId) {
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === tabId)
  })
  document.querySelectorAll('.bottom-nav-btn').forEach((btn) => {
    const active = btn.dataset.navTab === tabId
    btn.classList.toggle('text-elevora-purple', active)
    btn.classList.toggle('text-elevora-inkMuted', !active)
  })
}

function syncAllUI() {
  const headerName = document.getElementById('header-user-name')
  const greeting = document.getElementById('dashboard-greeting')
  if (headerName) headerName.textContent = userState.fullName || 'Iskolar'
  if (greeting) greeting.textContent = `Hello, ${userState.fullName || 'Iskolar'}!`
  renderHomeSections()
  renderCourseDetail()
  renderMaterialsFeed()
  if (screens['item-detail']) renderDetail()
  renderNotificationsList()
  syncProfileView()
}

async function openNotificationTarget({ kind, item }) {
  const type = String(item.targetType || item.notification_type || item.type || '')
  const taskId = item.exercise_id || item.task_id || (
    type === 'task' ? item.targetId : null
  )

  if (taskId || type.includes('task') || type.includes('due') || type.includes('overdue')) {
    const courseId = item.course_id || item.courseId
    const course = taskId
      ? coursesData.find((record) => (record.tasks || []).some((task) => task.id === taskId))
      : coursesData.find((record) => record.id === courseId)
    if (course) {
      if (taskId) {
        openTaskDetail(taskId, course.id, goToScreen, { courseId: course.id, tab: 'tasks' })
      } else {
        await openCourseDetail(course.id, goToScreen, 'tasks')
      }
    } else if (taskId || courseId) {
      showToast('This item is no longer available.')
    }
    return
  }

  const courseId = item.course_id || (
    type === 'course' || type.includes('student_joined') ? item.targetId : null
  )
  if (courseId || type === 'course' || type.includes('student_joined')) {
    const course = coursesData.find((record) => record.id === courseId)
    if (course) {
      await openCourseDetail(course.id, goToScreen, 'people')
    } else if (courseId) {
      showToast('This item is no longer available.')
    }
    return
  }

  const materialId = item.material_id || (
    type === 'material' ? item.targetId : null
  )
  if (materialId || type.includes('material') || (kind === 'activity' && (item.title || '').startsWith('Shared '))) {
    if (materialId) {
      openMaterialPreview(materialId, goToScreen)
    } else {
      goToScreen('dashboard')
      switchTab('tab-materials')
    }
  }
}

let lmsRequestId = 0
let currentAuthUser = null
let lmsRealtimeChannel = null
let lmsRealtimeUserId = null
let realtimeRefreshTimeout = null
let taskAlertInterval = null
let taskAlertErrorShown = false

function stopLmsRealtime() {
  if (realtimeRefreshTimeout) {
    clearTimeout(realtimeRefreshTimeout)
    realtimeRefreshTimeout = null
  }
  if (lmsRealtimeChannel) {
    void supabase.removeChannel(lmsRealtimeChannel)
    lmsRealtimeChannel = null
  }
  lmsRealtimeUserId = null
  if (taskAlertInterval) {
    clearInterval(taskAlertInterval)
    taskAlertInterval = null
  }
}

function startLmsRealtime(userId) {
  if (lmsRealtimeUserId === userId) return
  stopLmsRealtime()
  lmsRealtimeUserId = userId

  const refresh = () => {
    if (realtimeRefreshTimeout) clearTimeout(realtimeRefreshTimeout)
    realtimeRefreshTimeout = setTimeout(() => {
      realtimeRefreshTimeout = null
      if (currentAuthUser?.id === userId) void loadLmsData(currentAuthUser)
    }, 150)
  }

  lmsRealtimeChannel = supabase
    .channel(`lms-updates-${userId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'courses' }, refresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'enrollments' }, refresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'presentations' }, refresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'exercises' }, refresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'submissions' }, refresh)
    .subscribe((status) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        showToast('Live course updates could not connect. Refresh the page to retry.')
      }
    })

  taskAlertInterval = setInterval(async () => {
    if (document.visibilityState !== 'visible' || currentAuthUser?.id !== userId) return
    try {
      const notifications = await fetchTaskNotifications()
      if (currentAuthUser?.id !== userId) return
      replaceNotificationsData(notifications)
      renderNotificationsList()
      taskAlertErrorShown = false
    } catch (error) {
      if (!taskAlertErrorShown) {
        showToast(error.message || 'Could not refresh task reminders.')
        taskAlertErrorShown = true
      }
    }
  }, 60_000)
}

async function loadLmsData(authUser) {
  const requestId = ++lmsRequestId
  setLmsDataLoading(true)
  syncAllUI()

  try {
    const lmsData = await fetchLmsData(authUser)
    if (requestId !== lmsRequestId) return

    const openCourseId = getSelectedCourseId()
    if (openCourseId && !lmsData.courses.some((course) => course.id === openCourseId)) {
      const wasOpen = screens['course-detail']?.classList.contains('active')
      clearSelectedCourse()
      if (wasOpen) {
        goToScreen('dashboard')
        switchTab('tab-learning')
        showToast('You were removed from this course.')
      }
    }

    userState.role = lmsData.role
    if (lmsData.fullName) userState.fullName = lmsData.fullName
    userState.contactNumber = lmsData.contactNumber
    userState.program = lmsData.program
    userState.yearLevel = lmsData.yearLevel
    replaceLmsData(lmsData.courses, lmsData.materials, lmsData.notifications)
    saveState()
    populateSetupForm()
    syncAllUI()
    if (document.getElementById('screen-course-detail')?.classList.contains('active')) {
      void refreshSelectedCourseMembers()
    }
  } catch (error) {
    if (requestId !== lmsRequestId) return
    clearLmsData()
    syncAllUI()
    showToast(error.message || 'Could not load courses and learning materials.')
  } finally {
    if (requestId === lmsRequestId) {
      setLmsDataLoading(false)
      syncAllUI()
    }
  }
}

document.querySelectorAll('[data-nav], [data-go]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.nav || btn.dataset.go
    if (target) goToScreen(target)
  })
})

document.querySelectorAll('[data-nav-tab]').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.navTab))
})

document.getElementById('open-search-btn')?.addEventListener('click', () => {
  goToScreen('search')
  setTimeout(() => document.getElementById('global-search-input')?.focus(), 120)
})

// Viewport Size Switcher
const phoneFrame = document.getElementById('phoneFrame')
document.querySelectorAll('.preview-toolbar button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.preview-toolbar button').forEach((b) => b.classList.remove('active'))
    btn.classList.add('active')
    phoneFrame.dataset.size = btn.dataset.viewport
  })
})

// Initialize All Modules
initPasswordToggles()
initSplashScreen(goToScreen, userState, syncAllUI)
initLoginScreen(goToScreen, () => {
  populateSetupForm()
  syncAllUI()
})
initSignupScreen(goToScreen, () => {
  populateSetupForm()
  syncAllUI()
})
initProfileSetupScreen(goToScreen, syncAllUI)
initHomeEvents(
  goToScreen,
  switchTab,
  () => {
    if (currentAuthUser) return loadLmsData(currentAuthUser)
  },
  (courseId) => openCourseDetail(courseId, goToScreen)
)
initCourseScreen(goToScreen, () => {
  if (currentAuthUser) return loadLmsData(currentAuthUser)
}, switchTab)
initMaterialsScreen(goToScreen)
initProfileScreens(goToScreen, syncAllUI)
initModalsAndSearch(async () => {
  if (currentAuthUser) await loadLmsData(currentAuthUser)
}, openNotificationTarget, ({ type, id, courseId }) => {
  if (type === 'task') openTaskDetail(id, courseId, goToScreen, { courseId, tab: 'tasks', screen: 'search' })
  if (type === 'material') openMaterialPreview(id, goToScreen)
  if (type === 'course') openCourseDetail(courseId, goToScreen)
})
initDetailScreen({
  goToScreen,
  switchToTab: switchTab,
  refreshLmsData: () => currentAuthUser ? loadLmsData(currentAuthUser) : Promise.resolve(),
})
initModalSheet(syncAllUI)
syncAllUI()

onAuthStateChange((event, session) => {
  if (session?.user) {
    currentAuthUser = session.user
    setUserFromAuth(session.user)
    startLmsRealtime(session.user.id)
    populateSetupForm()
    syncAllUI()
    void loadLmsData(session.user)
  } else if (event === 'INITIAL_SESSION' || event === 'SIGNED_OUT') {
    currentAuthUser = null
    clearSelectedCourse()
    stopLmsRealtime()
    lmsRequestId += 1
    clearLmsData()
    setUserFromAuth(null)
    syncAllUI()
  }

  if (event === 'INITIAL_SESSION' && session?.user) {
    goToScreen('screen-app-shell')
  } else if (event === 'SIGNED_OUT') {
    goToScreen('login')
  } else if (event === 'PASSWORD_RECOVERY') {
    goToScreen('login')
    openPasswordRecoverySheet(goToScreen)
  }
})
