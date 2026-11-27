import { supabase } from './supabaseClient.js'
console.log('Supabase client:', supabase)
import './style.css'

document.querySelector('#app').innerHTML = `
  <main class="min-h-screen bg-slate-100 flex items-center justify-center">
    <div class="bg-white p-10 rounded-2xl shadow-lg text-center">
      <h1 class="text-4xl font-bold text-blue-600">
        Welcome to Elevora
      </h1>

      <p class="text-gray-500 mt-3">
        Your learning journey starts here.
      </p>

      <button class="mt-6 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg">
        Get Started
      </button>
    </div>
  </main>
`
