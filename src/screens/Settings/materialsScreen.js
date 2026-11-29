import { materialsData, userState, lmsDataLoading } from '../../utils/store.js'
import { showToast, openModal, escapeHtml, linkifyText } from '../../components/uiHelpers.js'
import { getLearningMaterialUrl } from '../../services/lms.js'
import { openMaterialDetail } from '../detailScreen.js'

let currentFilter = 'all'
let currentTypeFilter = 'ALL'
let currentSearch = ''
let goToScreenCallback = null

export function materialsTabTemplate() {
  return `
    <div id="tab-materials" class="tab-panel">
      <div class="flex items-center justify-between mb-3">
        <div>
          <h2 class="font-display text-lg font-extrabold text-elevora-ink">Learning Materials</h2>
          <p class="text-xs text-elevora-inkMuted">Shared library for all Students & Professors</p>
        </div>
        <button type="button" id="materials-upload-btn" class="px-3.5 py-2 rounded-xl bg-elevora-purple hover:bg-elevora-purpleDark text-white font-display font-bold text-xs shadow-btn flex items-center gap-1.5 transition">
          <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" x2="12" y1="5" y2="19"/><line x1="5" x2="12" y1="12" y2="19"/></svg>
          <span>Upload</span>
        </button>
      </div>

      <!-- Search Materials -->
      <div class="relative mb-3">
        <svg class="w-4 h-4 text-elevora-inkMuted absolute left-3.5 top-1/2 -translate-y-1/2" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
        <input id="materials-search-input" type="search" placeholder="Search materials by title or uploader..." class="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-white border border-[#E5E0F0] text-xs text-elevora-ink focus:outline-none focus:border-elevora-purple" />
      </div>

      <!-- Filter Pills -->
      <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2 mb-3">
        <button type="button" data-mat-filter="all" class="mat-filter-btn px-3 py-1.5 rounded-full text-xs font-bold bg-elevora-purple text-white whitespace-nowrap">All Materials</button>
        <button type="button" data-mat-filter="mine" class="mat-filter-btn px-3 py-1.5 rounded-full text-xs font-semibold bg-white text-elevora-inkMuted border border-[#E5E0F0] whitespace-nowrap">My Uploads</button>
        <button type="button" data-mat-filter="recent" class="mat-filter-btn px-3 py-1.5 rounded-full text-xs font-semibold bg-white text-elevora-inkMuted border border-[#E5E0F0] whitespace-nowrap">Recent</button>
        <select id="mat-type-select" aria-label="Filter by file type" class="px-2.5 py-1.5 rounded-full text-xs font-semibold bg-white text-elevora-inkMuted border border-[#E5E0F0] focus:outline-none">
          <option value="ALL">All Types</option>
          <option value="PDF">PDF</option>
          <option value="PPT">PPT / PPTX</option>
          <option value="DOC">DOC / DOCX</option>
          <option value="IMG">JPG / PNG</option>
        </select>
      </div>

      <div id="materials-feed-list" class="flex flex-col gap-3"></div>
    </div>
  `
}

export function renderMaterialsFeed() {
  const listEl = document.getElementById('materials-feed-list')
  if (!listEl) return

  const filtered = materialsData.filter((item) => {
    if (currentFilter === 'mine' && item.uploaderEmail !== userState.email) return false
    if (currentFilter === 'recent') {
      const uploadedAt = new Date(item.createdAt)
      if (Number.isNaN(uploadedAt.getTime()) || Date.now() - uploadedAt.getTime() > 7 * 24 * 60 * 60 * 1000) return false
    }
    if (currentTypeFilter === 'PDF' && item.fileType !== 'PDF') return false
    if (currentTypeFilter === 'PPT' && !['PPT', 'PPTX'].includes(item.fileType)) return false
    if (currentTypeFilter === 'DOC' && !['DOC', 'DOCX'].includes(item.fileType)) return false
    if (currentTypeFilter === 'IMG' && !['JPG', 'PNG'].includes(item.fileType)) return false
    if (currentSearch) {
      const q = currentSearch.toLowerCase()
      return item.title.toLowerCase().includes(q) || item.uploaderName.toLowerCase().includes(q)
    }
    return true
  })

  if (lmsDataLoading) {
    listEl.innerHTML = '<div class="h-28 animate-pulse rounded-2xl bg-white"></div><div class="h-28 animate-pulse rounded-2xl bg-white"></div>'
    return
  }

  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div class="bg-white rounded-2xl p-6 border border-dashed border-[#DCD5EE] text-center">
        <p class="font-display text-sm font-bold text-elevora-ink">${currentSearch || currentFilter !== 'all' || currentTypeFilter !== 'ALL' ? 'No matching materials' : 'No materials yet'}</p>
        <p class="text-xs text-elevora-inkMuted mt-1">${currentSearch || currentFilter !== 'all' || currentTypeFilter !== 'ALL' ? 'Try another search or filter.' : 'Share PDFs, slides, documents, or images with the Elevora community.'}</p>
        ${currentSearch || currentFilter !== 'all' || currentTypeFilter !== 'ALL' ? '' : '<button type="button" data-empty-upload class="mt-3 rounded-xl bg-elevora-purple px-4 py-2 text-xs font-bold text-white">Upload your first material</button>'}
      </div>
    `
    return
  }

  listEl.innerHTML = filtered
    .map(
      (m) => `
      <article class="bg-white rounded-2xl p-4 border border-[#E5E0F0] shadow-card">
        <div class="flex items-start gap-3">
          <div class="w-10 h-10 rounded-xl bg-elevora-purpleLight text-elevora-purple font-display font-extrabold text-[11px] flex items-center justify-center shrink-0">
            ${escapeHtml(m.fileType)}
          </div>
          <div class="min-w-0 flex-1">
            <!-- Clean Title Only (No Raw File Extension) -->
            <h3 class="font-display text-sm font-bold text-elevora-ink leading-snug">${escapeHtml(m.title)}</h3>
            ${m.description ? `<p class="mt-0.5 text-xs text-elevora-inkMuted">${linkifyText(m.description)}</p>` : ''}
            <div class="flex items-center gap-2 mt-2 text-[11px] text-elevora-inkMuted">
              <span class="font-semibold text-elevora-ink">${escapeHtml(m.uploaderName)}</span>
              <span class="px-1.5 py-0.5 rounded bg-elevora-purpleSoft text-elevora-purple font-bold text-[10px]">${escapeHtml(m.uploaderRole)}</span>
              <span>• ${escapeHtml(m.size)}</span>
            </div>
            <p class="text-[10px] text-elevora-inkMuted mt-0.5">${escapeHtml(m.uploadedAt)}</p>
          </div>
        </div>

        <div class="flex items-center gap-2 mt-3 pt-3 border-t border-[#F2EFF9]">
          <button type="button" data-preview-id="${m.id}" class="flex-1 py-2 rounded-xl bg-elevora-purpleSoft hover:bg-elevora-purpleLight text-elevora-purple font-display font-bold text-xs transition">
            Preview
          </button>
          <button type="button" data-download-id="${m.id}" class="flex-1 py-2 rounded-xl bg-elevora-purple hover:bg-elevora-purpleDark text-white font-display font-bold text-xs transition">
            Download
          </button>
        </div>
      </article>
    `
    )
    .join('')

  listEl.querySelectorAll('[data-preview-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openMaterialPreview(btn.dataset.previewId)
    })
  })

  listEl.querySelectorAll('[data-download-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const material = materialsData.find((item) => item.id === btn.dataset.downloadId)
      if (!material?.storagePath) {
        showToast('This material has no downloadable file.')
        return
      }

      const openedWindow = window.open('about:blank', '_blank')
      if (!openedWindow) {
        showToast('Allow pop-ups to open learning materials.')
        return
      }
      openedWindow.opener = null
      btn.disabled = true
      try {
        const signedUrl = await getLearningMaterialUrl(material.storagePath)
        openedWindow.location.replace(signedUrl)
      } catch (error) {
        openedWindow.close()
        showToast(error.message || 'Could not open this material.')
      } finally {
        btn.disabled = false
      }
    })
  })
}

export function openMaterialPreview(materialId, goToScreen) {
  const material = materialsData.find((item) => item.id === materialId)
  if (!material) {
    showToast('This item is no longer available.')
    return false
  }
  const navigation = goToScreen || goToScreenCallback
  if (!navigation) {
    showToast('Could not open the material details.')
    return false
  }
  openMaterialDetail(materialId, null, navigation, { tab: 'tab-materials' })
  return true
}

export function initMaterialsScreen(goToScreen) {
  goToScreenCallback = goToScreen
  document.getElementById('materials-upload-btn')?.addEventListener('click', () => {
    openModal('upload-modal')
  })

  document.getElementById('materials-feed-list')?.addEventListener('click', (event) => {
    if (event.target.closest('[data-empty-upload]')) openModal('upload-modal')
  })

  document.getElementById('materials-search-input')?.addEventListener('input', (e) => {
    currentSearch = e.target.value.trim()
    renderMaterialsFeed()
  })

  document.querySelectorAll('[data-mat-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentFilter = btn.dataset.matFilter
      document.querySelectorAll('[data-mat-filter]').forEach((b) => {
        const active = b === btn
        b.classList.toggle('bg-elevora-purple', active)
        b.classList.toggle('text-white', active)
        b.classList.toggle('bg-white', !active)
        b.classList.toggle('text-elevora-inkMuted', !active)
      })
      renderMaterialsFeed()
    })
  })

  document.getElementById('mat-type-select')?.addEventListener('change', (e) => {
    currentTypeFilter = e.target.value
    renderMaterialsFeed()
  })
}