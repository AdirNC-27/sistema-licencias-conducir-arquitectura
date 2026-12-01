/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Pruebas unitarias del portal (Vitest + Testing Library). Las E2E están en e2e/ y usan Playwright.
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/pruebas/configuracion.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/api/**', 'src/sesion/**', 'src/componentes/**', 'src/paginas/postulante/CambiarCategoria.tsx', 'src/paginas/postulante/CrearTramite.tsx', 'src/paginas/compartido/Reportes.tsx', 'src/paginas/postulante/categorias.ts', 'src/paginas/postulante/solicitudPdf.ts', 'src/paginas/publico/Login.tsx'],
      exclude: ['src/api/tipos.ts', 'src/componentes/Layout.tsx', 'src/componentes/lucia/**'],
      reporter: ['text', 'text-summary', 'html'],
      reportsDirectory: 'cobertura',
      thresholds: { lines: 80, functions: 80, branches: 70, statements: 80 },
    },
  },
})
