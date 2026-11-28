import { PRESET_AVATARS, userState, saveState, renderAvatarHtml } from '../utils/store.js'
import { showToast } from '../components/uiHelpers.js'
import { supabase } from '../supabaseClient.js'

export function profileSetupScreenTemplate() {
  return `
    <!-- PROFILE SETUP -->
    <section id="screen-profile-setup" aria-label="Profile Setup" class="screen-view flex flex-col bg-elevora-surface overflow-y-auto no-scrollbar px-6 pt-5 pb-8">
      <h2 class="font-display text-2xl font-extrabold text-elevora-ink">Let's Get to Know You!</h2>
      <p class="text-xs text-elevora-inkMuted mt-1 mb-5">Complete your profile to personalize your Elevora experience.</p>

      <!-- Avatar Upload / Preset Picker -->
      <div class="flex flex-col items-center mb-5">
        <div class="relative">
          <div id="setup-avatar-preview" class="w-20 h-20 rounded-full overflow-hidden border-[3px] border-white shadow-card">
            ${renderAvatarHtml(userState.avatarType, userState.avatarId, userState.customAvatarUrl)}
          </div>
          <label for="setup-avatar-file" class="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-elevora-purple text-white flex items-center justify-center shadow-md cursor-pointer hover:bg-elevora-purpleDark transition" title="Upload Photo">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
          </label>
          <input id="setup-avatar-file" type="file" accept="image/*" class="hidden" />
        </div>

        <div class="flex items-center gap-2 mt-3" id="setup-preset-list">
          ${PRESET_AVATARS.map(
            (p) => `
            <button type="button" data-setup-preset="${p.id}" aria-label="${p.label}"
              style="background:${p.bg}"
              class="w-8 h-8 rounded-full border-2 ${userState.avatarId === p.id ? 'border-elevora-purple scale-110' : 'border-white'} transition"></button>
          `
          ).join('')}
        </div>
      </div>

      <form id="profile-setup-form" class="flex flex-col gap-3.5" novalidate>
        <div>
          <label class="block text-xs font-semibold text-elevora-ink mb-1.5">I am a...</label>
          <div class="grid grid-cols-2 gap-2.5">
            <button type="button" data-setup-role="Student" class="setup-role-btn min-h-[44px] rounded-2xl border-[1.5px] border-elevora-purple bg-elevora-purpleLight text-elevora-purple font-display font-bold text-sm transition">
              Student
            </button>
            <button type="button" data-setup-role="Professor" class="setup-role-btn min-h-[44px] rounded-2xl border-[1.5px] border-[#E5E0F0] bg-white text-elevora-inkMuted font-display font-bold text-sm transition">
              Professor
            </button>
          </div>
        </div>

        <div>
          <label for="setup-name" class="block text-xs font-semibold text-elevora-ink mb-1">Full Name</label>
          <input id="setup-name" type="text" placeholder="Your full name" required class="w-full min-h-[46px] px-4 rounded-2xl bg-white border-[1.5px] border-[#E5E0F0] text-sm text-elevora-ink focus:outline-none focus:border-elevora-purple transition" />
        </div>

        <div>
          <label for="setup-email" class="block text-xs font-semibold text-elevora-ink mb-1">Email Address</label>
          <input id="setup-email" type="email" placeholder="you@university.edu.ph" required class="w-full min-h-[46px] px-4 rounded-2xl bg-white border-[1.5px] border-[#E5E0F0] text-sm text-elevora-ink focus:outline-none focus:border-elevora-purple transition" />
        </div>

        <div>
          <label for="setup-contact" class="block text-xs font-semibold text-elevora-ink mb-1">Contact Number</label>
          <input id="setup-contact" type="tel" placeholder="+63 9XX XXX XXXX" required class="w-full min-h-[46px] px-4 rounded-2xl bg-white border-[1.5px] border-[#E5E0F0] text-sm text-elevora-ink focus:outline-none focus:border-elevora-purple transition" />
        </div>

        <div>
          <label for="setup-program" class="block text-xs font-semibold text-elevora-ink mb-1">College / Program</label>
          <input id="setup-program" type="text" placeholder="e.g., College of Computer Studies - BSCS" required class="w-full min-h-[46px] px-4 rounded-2xl bg-white border-[1.5px] border-[#E5E0F0] text-sm text-elevora-ink focus:outline-none focus:border-elevora-purple transition" />
        </div>

        <div id="setup-year-group">
          <label for="setup-year" class="block text-xs font-semibold text-elevora-ink mb-1">Year Level</label>
          <select id="setup-year" class="w-full min-h-[46px] px-4 rounded-2xl bg-white border-[1.5px] border-[#E5E0F0] text-sm text-elevora-ink focus:outline-none focus:border-elevora-purple transition">
            <option value="1st Year">1st Year</option>
            <option value="2nd Year">2nd Year</option>
            <option value="3rd Year">3rd Year</option>
            <option value="4th Year">4th Year</option>
            <option value="5th Year">5th Year</option>
          </select>
        </div>

        <button type="submit" class="mt-2 w-full min-h-[50px] rounded-2xl bg-elevora-purple hover:bg-elevora-purpleDark text-white font-display font-bold text-[15px] shadow-btn transition">
          Complete Profile
        </button>

        <button type="button" id="skip-setup-btn" class="w-full py-2 text-xs font-semibold text-elevora-inkMuted hover:text-elevora-purple transition">
          Skip for Now
        </button>
      </form>
    </section>

    <!-- PROFILE SETUP SUCCESS -->
    <section id="screen-profile-success" aria-label="Profile Setup Success" class="screen-view flex flex-col items-center justify-between text-center px-6 pt-12 pb-8 bg-gradient-to-b from-[#FAF8FF] to-[#F7F1E5]">
      <div class="flex-1 flex flex-col items-center justify-center">
        <div class="w-32 h-32 rounded-full bg-elevora-cream border-4 border-white shadow-card flex items-center justify-center mb-6 animate-owl-float">
          <img src="/owl-mascot.svg" alt="Celebratory Owl" class="w-[130%] max-w-none h-auto" />
        </div>
        <h2 class="font-display text-[28px] font-extrabold text-elevora-ink">You're All Set!</h2>
        <p class="text-sm text-elevora-inkMuted max-w-[260px] mt-2 leading-relaxed">
          Your Elevora profile is ready. Let's start learning!
        </p>
      </div>

      <button type="button" id="go-dashboard-btn" class="w-full min-h-[52px] rounded-2xl bg-elevora-purple hover:bg-elevora-purpleDark text-white font-display font-bold text-[15px] shadow-btn transition">
        Go to Dashboard
      </button>
    </section>
  `
}

export function populateSetupForm() {
  const nameInput = document.getElementById('setup-name')
  const emailInput = document.getElementById('setup-email')
  const contactInput = document.getElementById('setup-contact')
  const programInput = document.getElementById('setup-program')
  if (nameInput) nameInput.value = userState.fullName || ''
  if (emailInput) emailInput.value = userState.email || ''
  if (contactInput) contactInput.value = userState.contactNumber || ''
  if (programInput) programInput.value = userState.program || ''
}

export function initProfileSetupScreen(goToScreen, onSetupDone) {
  const previewEl = document.getElementById('setup-avatar-preview')
  const yearGroup = document.getElementById('setup-year-group')
  let pendingCustomAvatarFile = null

  document.querySelectorAll('[data-setup-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      userState.avatarType = 'preset'
      userState.avatarId = btn.dataset.setupPreset
      previewEl.innerHTML = renderAvatarHtml('preset', userState.avatarId, '')
      document.querySelectorAll('[data-setup-preset]').forEach((b) => {
        b.classList.toggle('border-elevora-purple', b === btn)
        b.classList.toggle('scale-110', b === btn)
        b.classList.toggle('border-white', b !== btn)
      })
    })
  })

  document.getElementById('setup-avatar-file')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    pendingCustomAvatarFile = file
    const reader = new FileReader()
    reader.onload = () => {
      userState.avatarType = 'custom'
      userState.customAvatarUrl = reader.result
      previewEl.innerHTML = renderAvatarHtml('custom', '', reader.result)
    }
    reader.readAsDataURL(file)
  })

  document.querySelectorAll('[data-setup-role]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const role = btn.dataset.setupRole
      userState.role = role
      document.querySelectorAll('[data-setup-role]').forEach((b) => {
        const active = b.dataset.setupRole === role
        b.classList.toggle('border-elevora-purple', active)
        b.classList.toggle('bg-elevora-purpleLight', active)
        b.classList.toggle('text-elevora-purple', active)
        b.classList.toggle('border-[#E5E0F0]', !active)
        b.classList.toggle('bg-white', !active)
        b.classList.toggle('text-elevora-inkMuted', !active)
      })
      yearGroup.classList.toggle('hidden', role === 'Professor')
    })
  })

  document.getElementById('profile-setup-form')?.addEventListener('submit', async (e) => {
    e.preventDefault()
    const name = document.getElementById('setup-name').value.trim()
    const email = document.getElementById('setup-email').value.trim()
    const contact = document.getElementById('setup-contact').value.trim()
    const program = document.getElementById('setup-program').value.trim()

    if (!name || !email || !program) {
      showToast('Please complete your name, email, and program.')
      return
    }

    const submitButton = e.target.querySelector('button[type="submit"]')
    submitButton.disabled = true

    const { data: sessionData } = await supabase.auth.getSession()
    const sessionUser = sessionData.session?.user
    let avatarUrl = userState.avatarId
    let avatarType = 'preset'

    if (pendingCustomAvatarFile && sessionUser) {
      const extension = pendingCustomAvatarFile.name.split('.').pop()?.toLowerCase() || 'jpg'
      const path = `${sessionUser.id}/${crypto.randomUUID()}.${extension}`
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(path, pendingCustomAvatarFile, { upsert: false })

      if (uploadError) {
        submitButton.disabled = false
        showToast(uploadError.message)
        return
      }

      const { data: publicUrl } = supabase.storage.from('avatars').getPublicUrl(path)
      avatarUrl = publicUrl.publicUrl
      avatarType = 'custom'
    }

    if (sessionUser) {
      const profileUpdate = {
        full_name: name,
        email,
        contact_number: contact || 'Not provided',
        college_program: program,
        role: userState.role,
        year_level: userState.role === 'Student'
          ? document.getElementById('setup-year').value
          : null,
        avatar_type: avatarType,
        avatar_url: avatarUrl,
      }

      const { error: profileError } = await supabase
        .from('profiles')
        .update(profileUpdate)
        .eq('id', sessionUser.id)

      if (profileError) {
        submitButton.disabled = false
        showToast(profileError.message)
        return
      }
    }

    submitButton.disabled = false
    userState.fullName = name
    userState.email = email
    userState.contactNumber = contact || 'Not provided'
    userState.program = program
    userState.avatarType = avatarType
    userState.customAvatarUrl = avatarType === 'custom' ? avatarUrl : ''
    if (avatarType === 'preset') userState.avatarId = avatarUrl
    if (userState.role === 'Student') {
      userState.yearLevel = document.getElementById('setup-year').value
    }
    userState.hasCompletedSetup = true
    saveState()
    onSetupDone()
    goToScreen('screen-profile-success')
  })

  document.getElementById('skip-setup-btn')?.addEventListener('click', () => {
    userState.hasCompletedSetup = true
    saveState()
    onSetupDone()
    goToScreen('screen-app-shell')
  })

  document.getElementById('go-dashboard-btn')?.addEventListener('click', () => {
    onSetupDone()
    goToScreen('screen-app-shell')
  })
}