export const PRESET_AVATARS = [
  { id: 'owl-purple', label: 'Iris Owl', bg: '#ECE8FA', accent: '#6B5BBE' },
  { id: 'owl-amber', label: 'Amber Owl', bg: '#FDF6E2', accent: '#E09F24' },
  { id: 'owl-coral', label: 'Coral Owl', bg: '#FDECE8', accent: '#EE8873' },
  { id: 'owl-ink', label: 'Scholar Owl', bg: '#EAE7F2', accent: '#261E35' },
]

const STORAGE_KEY = 'elevora_frontend_state_v1'

// Clean initial state (no dummy accounts or dummy courses)
const defaultUserState = {
  isAuthenticated: false,
  hasCompletedSetup: false,
  id: '',
  fullName: '',
  email: '',
  studentId: '',
  contactNumber: '',
  program: '',
  role: 'Student',
  yearLevel: '1st Year',
  avatarType: 'preset',
  avatarId: 'owl-purple',
  customAvatarUrl: '',
}

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { user: { ...defaultUserState }, activities: [] }
    const parsed = JSON.parse(raw)
    const savedUser = { ...defaultUserState, ...(parsed.user || {}) }
    delete savedUser.password
    savedUser.isAuthenticated = false
    savedUser.role = 'Student'
    return {
      user: savedUser,
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
    }
  } catch {
    return { user: { ...defaultUserState }, activities: [] }
  }
}

const persisted = loadPersistedState()

export const userState = persisted.user
export const materialsData = []
export const activitiesData = persisted.activities
export const coursesData = []
export const lmsNotificationsData = []
export let lmsDataLoading = false
let hasLoadedLmsData = false

export function setLmsDataLoading(loading) {
  lmsDataLoading = Boolean(loading) && !hasLoadedLmsData
  if (!loading) hasLoadedLmsData = true
}

export function addActivity(title, target = null) {
  activitiesData.unshift({
    title,
    time: 'Just now',
    targetType: target?.type || null,
    targetId: target?.id || null,
  })
  activitiesData.splice(5)
  saveState()
}

export function replaceNotificationsData(notifications) {
  lmsNotificationsData.splice(0, lmsNotificationsData.length, ...notifications)
}

export function replaceLmsData(courses, materials, notifications = []) {
  coursesData.splice(0, coursesData.length, ...courses)
  materialsData.splice(0, materialsData.length, ...materials)
  replaceNotificationsData(notifications)
}

export function clearLmsData() {
  replaceLmsData([], [])
  lmsDataLoading = false
  hasLoadedLmsData = false
}

export function saveState() {
  try {
    const savedUser = { ...userState, isAuthenticated: false }
    delete savedUser.password
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        user: savedUser,
        activities: activitiesData,
      })
    )
  } catch {}
}

export function clearSession() {
  Object.assign(userState, defaultUserState)
  saveState()
}

export function setUserFromAuth(authUser) {
  if (!authUser) {
    clearSession()
    return
  }

  const metadata = authUser.user_metadata || {}
  Object.assign(userState, defaultUserState, {
    isAuthenticated: true,
    hasCompletedSetup: true,
    id: authUser.id,
    fullName: metadata.full_name || metadata.name || '',
    email: authUser.email || '',
    studentId: metadata.student_id || '',
    role: 'Student',
  })
  saveState()
}

export function renderAvatarHtml(type, id, customUrl) {
  if (type === 'custom' && customUrl) {
    return `<img src="${customUrl}" alt="Profile avatar" class="w-full h-full object-cover" />`
  }
  const preset = PRESET_AVATARS.find((p) => p.id === id) || PRESET_AVATARS[0]
  return `
    <div style="background:${preset.bg}" class="w-full h-full flex items-center justify-center">
      <svg class="w-3/4 h-3/4" viewBox="0 0 120 120" fill="none">
        <path d="M16 14C16 7 25 6 31 14L42 29C48 27 54 26 60 26C66 26 72 27 78 29L89 14C95 6 104 7 104 14L103 42C108 50 110 59 110 68C110 95 88 114 60 114C32 114 10 95 10 68C10 59 12 50 17 42L16 14Z" fill="${preset.accent}"/>
        <path d="M60 44C52 34 38 31 27 37C17 43 13 56 15 69C18 88 37 104 60 108C83 104 102 88 105 69C107 56 103 43 93 37C82 31 68 34 60 44Z" fill="#FDF6E2"/>
        <circle cx="38" cy="63" r="19" stroke="#261E35" stroke-width="6.5" fill="#FDF6E2"/>
        <circle cx="82" cy="63" r="19" stroke="#261E35" stroke-width="6.5" fill="#FDF6E2"/>
        <rect x="55" y="60" width="10" height="6" rx="2" fill="#261E35"/>
        <circle cx="38" cy="63" r="8.5" fill="#261E35"/>
        <circle cx="82" cy="63" r="8.5" fill="#261E35"/>
        <path d="M60 81C56.5 81 53.5 84.5 53.5 87.5C53.5 90.5 58 95.5 60 97.5C62 95.5 66.5 90.5 66.5 87.5C66.5 84.5 63.5 81 60 81Z" fill="#F3BC4B"/>
      </svg>
    </div>
  `
}
