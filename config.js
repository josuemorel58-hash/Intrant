// Configuración de Supabase para el Sistema de Cartelería Digital
// Las claves provistas por el usuario se configuran en el objeto global 'window' para máxima compatibilidad local.

window.SUPABASE_URL = "https://axsmmhnkculocbjqfyfi.supabase.co";
window.SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF4c21taG5rY3Vsb2NianFmeWZpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk3NjA2ODMsImV4cCI6MjA5NTMzNjY4M30.ej7wVSwhG4Agn2kjy82k2uhHH4VHueE9WHOyS-V7aVo";

// Inicializar el cliente de Supabase
if (typeof supabase !== 'undefined') {
  window.supabaseClient = supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
  console.log("Cliente Supabase inicializado correctamente.");
} else {
  console.error("Error: La librería supabase-js no está cargada en el navegador. Asegúrese de que index.html la incluye.");
}
