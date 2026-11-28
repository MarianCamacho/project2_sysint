import { icons } from '../utils/icons.js'
import { supabase } from '../supabaseClient.js'

export function splashScreenTemplate() {
  return `
    <section class="screen splash-screen active" id="screen-splash" aria-label="Elevora Splash Screen">
      <div class="status-bar-mock">
        <span>9:41</span>
        <div class="dynamic-island"></div>
        <div class="status-icons" aria-hidden="true">
          <svg width="16" height="11" viewBox="0 0 16 11" fill="currentColor">
            <rect x="0" y="7" width="2.6" height="4" rx="0.8"/>
            <rect x="4.2" y="5" width="2.6" height="6" rx="0.8"/>
            <rect x="8.4" y="2.5" width="2.6" height="8.5" rx="0.8"/>
            <rect x="12.6" y="0" width="2.6" height="11" rx="0.8"/>
          </svg>
          <svg width="15" height="11" viewBox="0 0 16 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
            <path d="M1.5 4.2a10 10 0 0 1 13 0"/>
            <path d="M4.2 7a6 6 0 0 1 7.6 0"/>
            <circle cx="8" cy="10" r="1.1" fill="currentColor" stroke="none"/>
          </svg>
          <svg width="22" height="11" viewBox="0 0 24 12" fill="none">
            <rect x="0.8" y="1" width="19" height="10" rx="2.8" stroke="currentColor" stroke-width="1.4"/>
            <rect x="2.6" y="2.8" width="15.4" height="6.4" rx="1.4" fill="currentColor"/>
            <path d="M21.2 4.2v3.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
          </svg>
        </div>
      </div>

      <!-- Subtle Pastel Floating Decorative Motifs -->
      <svg class="splash-motif" style="top: 10.5%; left: 11%; width: 20px; color: #F3BC4B;" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"/>
      </svg>
      <svg class="splash-motif" style="top: 13%; right: 11%; width: 32px; color: #C5BCE8;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>
      </svg>
      <svg class="splash-motif" style="top: 50%; left: 10%; width: 28px; color: #F2B5A7; transform: rotate(-12deg);" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
      </svg>
      <svg class="splash-motif" style="top: 46%; right: 11%; width: 16px; color: #B9AFE3;" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z"/>
      </svg>

      <div class="splash-center">
        <div class="mascot-stage">
          <div class="mascot-ring"></div>
          <div class="mascot-circle-border"></div>
          <div class="mascot-glow"></div>
          <img class="mascot-img" src="/owl-mascot.svg" alt="Elevora Owl Mascot" />
        </div>

        <h1 class="splash-title">ELEVORA</h1>
        <p class="splash-tagline">Learn. Grow. Elevate.</p>
        <p class="splash-desc">Your modern academic companion for courses, milestones, and student growth.</p>
      </div>

      <div class="splash-footer">
        <div class="splash-progress-header">
          <span class="splash-hint" id="splashHint">Preparing your campus space...</span>
          <span class="splash-percent" id="splashPercent">0%</span>
        </div>
        <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
          <div class="progress-fill" id="splashProgress"></div>
        </div>
        <button type="button" class="btn-primary splash-cta" id="splashGetStartedBtn" disabled>
          <span>Get Started</span>
          ${icons.arrowRight}
        </button>
        <div class="home-indicator" aria-hidden="true"></div>
      </div>
    </section>
  `
}

export function initSplashScreen(goToScreen, userState, onSessionReady) {
  const progressEl = document.getElementById('splashProgress')
  const percentEl = document.getElementById('splashPercent')
  const hintEl = document.getElementById('splashHint')
  const ctaBtn = document.getElementById('splashGetStartedBtn')
  if (!progressEl) return

  let progress = 0
  let restoredSession = false

  supabase.auth.getSession().then(async ({ data }) => {
    if (!data.session?.user) return

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.session.user.id)
      .single()

    if (!profile) return

    userState.isAuthenticated = true
    userState.fullName = profile.full_name || ''
    userState.email = profile.email || data.session.user.email || ''
    userState.studentId = profile.student_id || ''
    userState.contactNumber = profile.contact_number || ''
    userState.program = profile.college_program || ''
    userState.role = profile.role || 'Student'
    userState.yearLevel = profile.year_level || '1st Year'
    userState.avatarType = profile.avatar_type || 'preset'
    userState.avatarId = profile.avatar_url?.startsWith('owl-') ? profile.avatar_url : userState.avatarId
    userState.customAvatarUrl = profile.avatar_type === 'custom' ? profile.avatar_url || '' : ''
    userState.hasCompletedSetup = Boolean(profile.college_program)
    restoredSession = true
    onSessionReady?.()
  })

  const timer = setInterval(() => {
    progress += 2
    const current = Math.min(progress, 100)
    progressEl.style.width = `${current}%`
    if (percentEl) percentEl.textContent = `${current}%`

    if (current >= 100) {
      clearInterval(timer)
      if (hintEl) hintEl.textContent = 'Ready to elevate!'
      if (ctaBtn) ctaBtn.disabled = false
    }
  }, 50)

  if (ctaBtn) {
    ctaBtn.addEventListener('click', () => {
      clearInterval(timer)
      goToScreen(restoredSession
        ? (userState.hasCompletedSetup ? 'screen-app-shell' : 'profile-setup')
        : 'login')
    })
  }
}