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
        <h3 id="prof-display-name" class="font-display text-lg font-extrabold text-elevora-ink"></h3>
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
    <section id="screen-edit-profile" aria-label="Edit Profile" class="screen-view flex flex-col bg-elevora-surface overflow-y-auto no-scrollbar px-6 pt-4 pb-8">
      <div class="flex items-center justify-between mb-5">
        <button type="button" data-go="screen-profile" class="w-9 h-9 rounded-xl bg-white border border-[#E5E0F0] flex items-center justify-center text-elevora-ink">
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <h2 class="font-display text-base font-extrabold text-elevora-ink">Edit Profile</h2>
        <div class="w-9"></div>
      </div>

      <form id="edit-profile-form" class="flex flex-col gap-3.5" novalidate>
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
              (p) => `<button type="button" data-edit-preset="${p.id}" style="background:${p.bg}" class="w-7 h-7 rounded-full border-2 border-white"></button>`
            ).join('')}
          </div>
        </div>

        <!-- Account Role Switcher (In Case of Mistake During Setup) -->
        <div>
          <label class="block text-xs font-semibold text-elevora-ink mb-1.5">Account Role</label>
          <div class="grid grid-cols-2 gap-2.5">
            <button type="button" data-edit-role="Student" class="edit-role-btn min-h-[42px] rounded-xl border-[1.5px] font-display font-bold text-xs transition">Student</button>
            <button type="button" data-edit-role="Professor" class="edit-role-btn min-h-[42px] rounded-xl border-[1.5px] font-display font-bold text-xs transition">Professor</button>
          </div>
        </div>

        <div>
          <label for="edit-name" class="block text-xs font-semibold text-elevora-ink mb-1">Full Name</label>
          <input id="edit-name" type="text" required class="w-full min-h-[46px] px-4 rounded-2xl bg-white border-[1.5px] border-[#E5E0F0] text-sm text-elevora-ink focus:outline-none focus:border-elevora-purple" />
        </div>

        <div>
          <label for="edit-contact" class="block text-xs font-semibold text-elevora-ink mb-1">Contact Number</label>
          <input id="edit-contact" type="tel" class="w-full min-h-[46px] px-4 rounded-2xl bg-white border-[1.5px] border-[#E5E0F0] text-sm text-elevora-ink focus:outline-none focus:border-elevora-purple" />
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

        <button type="submit" class="mt-2 w-full min-h-[50px] rounded-2xl bg-elevora-purple hover:bg-elevora-purpleDark text-white font-display font-bold text-sm shadow-btn transition">
          Save Changes
        </button>
        <button type="button" data-go="screen-profile" class="w-full py-2 text-xs font-semibold text-elevora-inkMuted">Cancel</button>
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
  let pendingRole = userState.role
  let pendingAvatar = { type: userState.avatarType, id: userState.avatarId, customUrl: userState.customAvatarUrl }
  let pendingCustomAvatarFile = null

  function updateEditRoleUI(role) {
    pendingRole = role
    document.querySelectorAll('[data-edit-role]').forEach((btn) => {
      const active = btn.dataset.editRole === role
      btn.classList.toggle('border-elevora-purple', active)
      btn.classList.toggle('bg-elevora-purpleLight', active)
      btn.classList.toggle('text-elevora-purple', active)
      btn.classList.toggle('border-[#E5E0F0]', !active)
      btn.classList.toggle('bg-white', !active)
      btn.classList.toggle('text-elevora-inkMuted', !active)
    })
    document.getElementById('edit-year-group').classList.toggle('hidden', role === 'Professor')
  }

  document.getElementById('open-edit-profile-btn')?.addEventListener('click', () => {
    pendingAvatar = { type: userState.avatarType, id: userState.avatarId, customUrl: userState.customAvatarUrl }
    document.getElementById('edit-avatar-preview').innerHTML = renderAvatarHtml(pendingAvatar.type, pendingAvatar.id, pendingAvatar.customUrl)
    document.getElementById('edit-name').value = userState.fullName
    document.getElementById('edit-contact').value = userState.contactNumber
    document.getElementById('edit-program').value = userState.program
    document.getElementById('edit-year').value = userState.yearLevel
    updateEditRoleUI(userState.role)
    goToScreen('screen-edit-profile')
  })

  document.querySelectorAll('[data-edit-role]').forEach((btn) => {
    btn.addEventListener('click', () => updateEditRoleUI(btn.dataset.editRole))
  })

  document.querySelectorAll('[data-edit-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      pendingAvatar = { type: 'preset', id: btn.dataset.editPreset, customUrl: '' }
      document.getElementById('edit-avatar-preview').innerHTML = renderAvatarHtml('preset', pendingAvatar.id, '')
    })
  })

  document.getElementById('edit-avatar-file')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    pendingCustomAvatarFile = file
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
    submitButton.disabled = true

    const fullName = document.getElementById('edit-name').value.trim()
    const contactNumber = document.getElementById('edit-contact').value.trim()
    const program = document.getElementById('edit-program').value.trim()
    const yearLevel = pendingRole === 'Student'
      ? document.getElementById('edit-year').value
      : null

    const { data: sessionData } = await supabase.auth.getSession()
    const sessionUser = sessionData.session?.user
    let avatarUrl = pendingAvatar.type === 'preset'
      ? pendingAvatar.id
      : pendingAvatar.customUrl

    if (pendingAvatar.type === 'custom' && pendingCustomAvatarFile && sessionUser) {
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
    }

    if (sessionUser) {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: fullName,
          contact_number: contactNumber,
          college_program: program,
          role: pendingRole,
          year_level: yearLevel,
          avatar_type: pendingAvatar.type,
          avatar_url: avatarUrl,
        })
        .eq('id', sessionUser.id)

      if (error) {
        submitButton.disabled = false
        showToast(error.message)
        return
      }
    }

    submitButton.disabled = false
    userState.role = pendingRole
    userState.avatarType = pendingAvatar.type
    userState.avatarId = pendingAvatar.id
    userState.customAvatarUrl = pendingAvatar.customUrl
    userState.fullName = fullName
    userState.contactNumber = contactNumber
    userState.program = program
    if (pendingRole === 'Student') {
      userState.yearLevel = yearLevel
    }
    saveState()
    onProfileUpdated()
    goToScreen('screen-profile')
    showToast('Profile changes saved!')
  })
}