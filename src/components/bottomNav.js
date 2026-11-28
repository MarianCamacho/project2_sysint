export function bottomNavTemplate() {
  return `
    <nav aria-label="Primary Mobile Navigation" class="bg-white border-t border-[#ECE8F5] shadow-nav px-3 pt-2 pb-[max(12px,var(--safe-bottom))] grid grid-cols-4 gap-1 shrink-0 z-20">
      <button type="button" data-nav-tab="tab-home" class="bottom-nav-btn active flex flex-col items-center justify-center py-1 rounded-xl text-elevora-purple transition">
        <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
        <span class="text-[10px] font-bold mt-1">Home</span>
      </button>

      <button type="button" data-nav-tab="tab-learning" class="bottom-nav-btn flex flex-col items-center justify-center py-1 rounded-xl text-elevora-inkMuted transition">
        <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
        <span class="text-[10px] font-semibold mt-1">My Learning</span>
      </button>

      <button type="button" data-nav-tab="tab-materials" class="bottom-nav-btn flex flex-col items-center justify-center py-1 rounded-xl text-elevora-inkMuted transition">
        <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
        <span class="text-[10px] font-semibold mt-1">Materials</span>
      </button>

      <button type="button" data-nav-tab="tab-settings" class="bottom-nav-btn flex flex-col items-center justify-center py-1 rounded-xl text-elevora-inkMuted transition">
        <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
        <span class="text-[10px] font-semibold mt-1">Settings</span>
      </button>
    </nav>
  `
}