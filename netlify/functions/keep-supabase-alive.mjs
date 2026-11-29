const readEnv = (key) => {
  const netlifyEnv = globalThis.Netlify?.env;
  if (netlifyEnv && typeof netlifyEnv.get === 'function') {
    const val = netlifyEnv.get(key);
    if (val) return val;
  }
  return globalThis.process?.env?.[key] || '';
};

export default async () => {
  const supabaseUrl = (readEnv('VITE_SUPABASE_URL') || readEnv('SUPABASE_URL'))
    .trim()
    .replace(/\/+$/, '');
  const supabaseAnonKey = (
    readEnv('VITE_SUPABASE_ANON_KEY') || readEnv('SUPABASE_ANON_KEY')
  ).trim();

  if (!supabaseUrl || !supabaseAnonKey) {
    console.warn('[keep-supabase-alive] Variáveis do Supabase não configuradas.');
    return new Response(
      JSON.stringify({ ok: false, reason: 'missing_supabase_env' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const endpoint = `${supabaseUrl}/rest/v1/site_settings?select=id&limit=1`;
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      console.error('[keep-supabase-alive] Falha na consulta:', response.status, errorText);
      return new Response(
        JSON.stringify({ ok: false, status: response.status }),
        { status: 502, headers: { 'Content-Type': 'application/json' } }
      );
    }

    console.info('[keep-supabase-alive] Ping ao Supabase realizado com sucesso.');
    return new Response(
      JSON.stringify({ ok: true, timestamp: new Date().toISOString() }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[keep-supabase-alive] Erro ao acessar o Supabase:', error);
    return new Response(
      JSON.stringify({ ok: false, error: error instanceof Error ? error.message : 'unknown' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  } finally {
    clearTimeout(timeoutId);
  }
};

// Executa a cada 3 dias às 06:00 UTC (03:00 da madrugada no horário de Brasília)
export const config = {
  schedule: '0 6 */3 * *',
};
