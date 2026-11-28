export function modalSheetTemplate() {
  return `
    <div class="sheet-backdrop" id="modalSheet" role="dialog" aria-modal="true">
      <div class="sheet-panel">
        <div class="sheet-handle"></div>
        <h3 class="auth-heading" style="font-size: 20px;" id="sheetTitle"></h3>
        <p class="auth-subtext" style="margin-bottom: 16px;" id="sheetDesc"></p>
        <div id="sheetBody"></div>
      </div>
    </div>
  `
}

export function openSheet(title, desc, bodyHtml) {
  document.getElementById('sheetTitle').textContent = title
  document.getElementById('sheetDesc').textContent = desc
  document.getElementById('sheetBody').innerHTML = bodyHtml
  document.getElementById('modalSheet').classList.add('open')
}

export function closeSheet() {
  document.getElementById('modalSheet').classList.remove('open')
}

export function initModalSheet() {
  const modalSheet = document.getElementById('modalSheet')
  modalSheet.addEventListener('click', (e) => {
    if (e.target === modalSheet) closeSheet()
  })
}