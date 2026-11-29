import { PRESET_AVATARS, userState, saveState, renderAvatarHtml } from '../../utils/store.js'
import { showToast } from '../../components/uiHelpers.js'
import { supabase } from '../../supabaseClient.js'


export function profileScreensTemplate() {
  return `
    <!-- PROFILE VIEW -->
    <section id="screen-profile" aria-label="User Profile" class="screen-view flex flex-col bg-elevora-surface overflow-y-auto no-scrollbar px-6 pt-4 pb-8">
      <div class="flex items-center justify-between mb-5">
        <button type="button" data-go="screen-app-shell" class="w-9 h-9 rounded-xl bg-white border border-[#E5E0F0] flex items-center justify-center text-elevora-ink">
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <h2 class="font-display text-base font-extrabold text-elevora-ink">My Profile</h2>
        <div class="w-9"></div>
      </div>

      <div class="bg-white rounded-3xl p-5 border border-[#E5E0F0] shadow-card flex flex-col items-center text-center mb-4">
        <div class="js-user-avatar w-20 h-20 rounded-full overflow-hidden border-[3px] border-elevora-purpleLight mb-3"></div>
        <h3 id="prof-display-name" class="break-words font-display text-lg font-extrabold text-elevora-ink"></h3>
        <span id="prof-display-role" class="mt-1 px-3 py-0.5 rounded-full bg-elevora-purpleLight text-elevora-purple font-display font-bold text-xs"></span>
      </div>

      <div class="bg-white rounded-3xl p-4 border border-[#E5E0F0] shadow-card flex flex-col gap-3.5 mb-5 text-xs">
        <div>
          <span class="text-elevora-inkMuted block">Email Address</span>
          <span id="prof-display-email" class="font-semibold text-elevora-ink text-sm"></span>
        </div>
        <div>
          <span class="text-elevora-inkMuted block">Contact Number</span>
          <span id="prof-display-contact" class="font-semibold text-elevora-ink text-sm"></span>
        </div>
        <div>
          <span class="text-elevora-inkMuted block">College / Program</span>
          <span id="prof-display-program" class="font-semibold text-elevora-ink text-sm"></span>
        </div>
        <div id="prof-year-row">
          <span class="text-elevora-inkMuted block">Year Level</span>
          <span id="prof-display-year" class="font-semibold text-elevora-ink text-sm"></span>
        </div>
      </div>

      <button type="button" id="open-edit-profile-btn" class="w-full min-h-[50px] rounded-2xl bg-elevora-purple hover:bg-elevora-purpleDark text-white font-display font-bold text-sm shadow-btn transition">
        Edit Profile
      </button>
    </section>

    <!-- EDIT PROFILE VIEW -->
    <section id="screen-edit-profile" aria-label="Edit Profile" class="screen-view flex flex-col bg-elevora-surface overflow-hidden px-6 pt-4 pb-0">
      <div class="flex items-center justify-between mb-5">
        <button type="button" data-go="screen-profile" class="w-9 h-9 rounded-xl bg-white border border-[#E5E0F0] flex items-center justify-center text-elevora-ink">
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <h2 class="font-display text-base font-extrabold text-elevora-ink">Edit Profile</h2>
        <div class="w-9"></div>
      </div>

      <form id="edit-profile-form" class="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto no-scrollbar pb-4" novalidate>
        <div class="flex flex-col items-center mb-2">
          <div class="relative">
            <div id="edit-avatar-preview" class="w-20 h-20 rounded-full overflow-hidden border-[3px] border-white shadow-card"></div>
            <label for="edit-avatar-file" class="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-elevora-purple text-white flex items-center justify-center shadow-md cursor-pointer">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
            </label>
            <input id="edit-avatar-file" type="file" accept="image/*" class="hidden" />
          </div>
          <div class="flex items-center gap-2 mt-2.5">
            ${PRESET_AVATARS.map(
              (p) => `<button type="button" data-edit-preset="${p.id}" title="${p.label}" aria-label="Choose ${p.label} avatar" style="background:${p.bg}" class="w-7 h-7 rounded-full border-2 border-white"></button>`
            ).join('')}
          </div>
        </div>

        <div class="shrink-0">
          <label class="block text-xs font-semibold text-elevora-ink mb-1.5">Account Role</label>
          <p id="edit-profile-role" class="w-full min-h-[42px] px-4 flex items-center rounded-xl bg-[#F3F0FA] text-sm font-bold text-elevora-ink"></p>
        </div>

        <div>
          <label for="edit-name" class="block text-xs font-semibold text-elevora-ink mb-1">Full Name</label>
          <input id="edit-name" type="text" required class="w-full min-h-[46px] px-4 rounded-2xl bg-white border-[1.5px] border-[#E5E0F0] text-sm text-elevora-ink focus:outline-none focus:border-elevora-purple" />
        </div>

        <div>
          <label for="edit-contact" class="block text-xs font-semibold text-elevora-ink mb-1">Contact Number</label>
          <input id="edit-contact" type="tel" inputmode="tel" required aria-describedby="edit-contact-error" placeholder="09XXXXXXXXX or +639XXXXXXXXX" class="w-full min-h-[46px] px-4 rounded-2xl bg-white border-[1.5px] border-[#E5E0F0] text-sm text-elevora-ink focus:outline-none focus:border-elevora-purple" />
          <p id="edit-contact-error" class="hidden mt-1 text-[11px] text-red-600" role="alert"></p>
        </div>

        <div>
          <label for="edit-program" class="block text-xs font-semibold text-elevora-ink mb-1">College / Program</label>
          <input id="edit-program" type="text" required class="w-full min-h-[46px] px-4 rounded-2xl bg-white border-[1.5px] border-[#E5E0F0] text-sm text-elevora-ink focus:outline-none focus:border-elevora-purple" />
        </div>

        <div id="edit-year-group">
          <label for="edit-year" class="block text-xs font-semibold text-elevora-ink mb-1">Year Level</label>
          <select id="edit-year" class="w-full min-h-[46px] px-4 rounded-2xl bg-white border-[1.5px] border-[#E5E0F0] text-sm text-elevora-ink focus:outline-none focus:border-elevora-purple">
            <option value="1st Year">1st Year</option>
            <option value="2nd Year">2nd Year</option>
            <option value="3rd Year">3rd Year</option>
            <option value="4th Year">4th Year</option>
            <option value="5th Year">5th Year</option>
          </select>
        </div>

        <div class="sticky bottom-0 -mx-6 mt-auto flex shrink-0 gap-3 border-t border-[#E5E0F0] bg-elevora-surface/95 px-6 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
          <button type="button" data-go="screen-profile" class="min-h-[48px] flex-1 rounded-xl border border-[#E5E0F0] bg-white text-xs font-bold text-elevora-inkMuted">Cancel</button>
          <button type="submit" class="min-h-[48px] flex-1 rounded-xl bg-elevora-purple hover:bg-elevora-purpleDark text-white font-display font-bold text-sm shadow-btn transition">
            Save Changes
          </button>
        </div>
      </form>
    </section>
  `
}

export function syncProfileView() {
  document.getElementById('prof-display-name').textContent = userState.fullName || 'Elevora Member'
  document.getElementById('prof-display-role').textContent = userState.role
  document.getElementById('prof-display-email').textContent = userState.email || '—'
  document.getElementById('prof-display-contact').textContent = userState.contactNumber || '—'
  document.getElementById('prof-display-program').textContent = userState.program || '—'
  document.getElementById('prof-display-year').textContent = userState.yearLevel || '—'
  document.getElementById('prof-year-row').classList.toggle('hidden', userState.role === 'Professor')
}

export function initProfileScreens(goToScreen, onProfileUpdated) {
  let pendingAvatar = { type: userState.avatarType, id: userState.avatarId, customUrl: userState.customAvatarUrl }

  function validateProfileForm() {
    const form = document.getElementById('edit-profile-form')
    if (!form) return false
    const contact = document.getElementById('edit-contact').value.trim()
    const validContact = /^(09\d{9}|\+639\d{9})$/.test(contact)
    const contactError = document.getElementById('edit-contact-error')
    contactError.textContent = contact
      ? 'Enter 09 followed by 9 digits, or +639 followed by 9 digits.'
      : 'Contact number is required.'
    contactError.classList.toggle('hidden', validContact)

    const valid = validContact
      && Boolean(document.getElementById('edit-name').value.trim())
      && Boolean(document.getElementById('edit-program').value.trim())
    form.querySelector('button[type="submit"]').disabled = !valid
    return valid
  }

  document.getElementById('open-edit-profile-btn')?.addEventListener('click', () => {
    pendingAvatar = { type: userState.avatarType, id: userState.avatarId, customUrl: userState.customAvatarUrl }
    document.getElementById('edit-avatar-preview').innerHTML = renderAvatarHtml(pendingAvatar.type, pendingAvatar.id, pendingAvatar.customUrl)
    document.getElementById('edit-name').value = userState.fullName
    document.getElementById('edit-contact').value = userState.contactNumber
    document.getElementById('edit-program').value = userState.program
    document.getElementById('edit-year').value = userState.yearLevel
    document.getElementById('edit-profile-role').textContent = userState.role
    document.getElementById('edit-year-group').classList.toggle('hidden', userState.role === 'Professor')
    validateProfileForm()
    goToScreen('screen-edit-profile')
  })

  document.getElementById('edit-profile-form')?.addEventListener('input', validateProfileForm)

  document.querySelectorAll('[data-edit-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      pendingAvatar = { type: 'preset', id: btn.dataset.editPreset, customUrl: '' }
      document.getElementById('edit-avatar-preview').innerHTML = renderAvatarHtml('preset', pendingAvatar.id, '')
    })
  })

  document.getElementById('edit-avatar-file')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      pendingAvatar = { type: 'custom', id: '', customUrl: reader.result }
      document.getElementById('edit-avatar-preview').innerHTML = renderAvatarHtml('custom', '', reader.result)
    }
    reader.readAsDataURL(file)
  })

  document.getElementById('edit-profile-form')?.addEventListener('submit', async (e) => {
    e.preventDefault()
    const submitButton = e.target.querySelector('button[type="submit"]')
    const fullName = document.getElementById('edit-name').value.trim()
    const contactNumber = document.getElementById('edit-contact').value.trim()
    const program = document.getElementById('edit-program').value.trim()
    if (!validateProfileForm()) return
    const yearLevel = userState.role === 'Student'
      ? document.getElementById('edit-year').value
      : null

    const originalLabel = submitButton.textContent
    submitButton.disabled = true
    submitButton.textContent = 'Saving...'
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if (userError) throw userError
      if (!user) throw new Error('Sign in again before saving your profile.')

      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: fullName,
          contact_number: contactNumber || null,
          college_program: program,
          year_level: yearLevel,
        })
        .eq('id', user.id)
        .select('id')
        .single()

      if (error) throw error
    } catch (error) {
      showToast(error.message || 'Could not save your profile.')
      submitButton.textContent = originalLabel
      submitButton.disabled = false
      return
    }

    userState.avatarType = pendingAvatar.type
    userState.avatarId = pendingAvatar.id
    userState.customAvatarUrl = pendingAvatar.customUrl
    userState.fullName = fullName
    userState.contactNumber = contactNumber
    userState.program = program
    if (userState.role === 'Student') {
      userState.yearLevel = yearLevel
    }
    saveState()
    onProfileUpdated()
    goToScreen('screen-profile')
    showToast('Profile changes saved!')
    submitButton.textContent = originalLabel
    submitButton.disabled = false
  })
}
