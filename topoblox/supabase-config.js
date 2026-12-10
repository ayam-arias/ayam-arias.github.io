/* TOPOBLOX · configuración de la base de datos (Supabase).
   1) Crea un proyecto gratis en https://supabase.com
   2) SQL Editor → pega y ejecuta sql/topoblox.sql
   3) Project Settings → API → copia "Project URL" y la clave "anon public" aquí abajo.
   La clave anon es pública por diseño: las tablas están protegidas con RLS y
   el navegador solo puede ejecutar las funciones tb_* del script SQL.
   Si queda vacío, el juego funciona igual y guarda solo en este navegador. */
window.TOPOBLOX_CONFIG = {
  supabaseUrl: '',      // ej. 'https://abcdxyz.supabase.co'
  supabaseAnonKey: '',  // ej. 'eyJhbGciOi...'
  metaSemanal: 300,     // puntos semanales para ganar el adhesivo Topoblox
  cursos: ['TPO101 · AIEP', 'TPO103 · AIEP', 'TPO303 · AIEP', 'CTI00335 · Santo Tomás', 'IPLACEX', 'Otro']
};
