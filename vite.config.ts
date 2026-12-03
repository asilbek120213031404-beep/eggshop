import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'


// https://vite.dev/config/
export default defineConfig({
  // Brauzerga faqat shu o'zgaruvchilar beriladi. Umumiy 'VITE_' qaytarilmasin:
  // .env dagi boshqa (masalan, secret) qiymatlar ham brauzerga tushishi mumkin.
  envPrefix: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'],
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react(), tailwindcss()],
})
