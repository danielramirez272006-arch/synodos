const { runMigrations, runSeeds } = require('./database');
const env = require('./env-config');

async function main() {
  const command = process.argv[2] || 'up';

  try {
    if (command === 'up' || command === 'migrate') {
      if (env.isProd && !env.db.supabaseDbUrl && !['postgres', 'supabase', 'mysql'].includes(env.db.dialect)) {
        throw new Error('La migración de producción requiere SUPABASE_DB_URL o configurar PostgreSQL/MySQL.');
      }
      console.log('[DB CLI] Aplicando migraciones...');
      const res = await runMigrations();
      if (env.isProd && res.dialect !== 'postgres') {
        throw new Error(`Se esperaba PostgreSQL en producción; se detectó ${res.dialect}.`);
      }
      console.log('[DB CLI] Migraciones aplicadas con éxito:', res.filesApplied);
    } else if (command === 'seed') {
      console.log('[DB CLI] Aplicando seeds de catálogo...');
      const res = await runSeeds();
      console.log('[DB CLI] Seeds aplicados con éxito:', res.filesApplied);
    } else {
      console.log(`[DB CLI] Comando desconocido: ${command}. Use 'up' o 'seed'.`);
    }
    process.exit(0);
  } catch (err) {
    console.error('[DB CLI] Error ejecutando comando:', err);
    process.exit(1);
  }
}

main();

