// Edge Function: recomendaciones de lectura según el perfil del lector.
//
// Desplegar:
//   npx supabase functions deploy recommend --project-ref TU_REF
// Secrets:
//   npx supabase secrets set GROQ_API_KEY=gsk_... --project-ref TU_REF
//   npx supabase secrets set GROQ_MODEL=openai/gpt-oss-120b --project-ref TU_REF
//
//   npx supabase secrets set RECOMMEND_DAILY_LIMIT=10 --project-ref TU_REF   (opcional)
//
// Requiere la migración 2026-12-30-sync-cuenta-cuota.sql.
//
// El modelo va en un secreto a propósito: Groq retira modelos cada tantos meses
// (llama-3.3-70b-versatile murió así). Cambiarlo no requiere redesplegar.

import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const DEFAULT_MODEL = 'openai/gpt-oss-120b';
const DEFAULT_DAILY_LIMIT = 10;
/** Un perfil real (60 libros y 12 tags) cabe de sobra. */
const MAX_PROFILE_CHARS = 20_000;

/** Error cuyo mensaje sí se le puede mostrar al usuario. */
class UserError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

/** Exige una sesión real (la clave pública no basta) y descuenta de la cuota diaria. */
async function checkQuota(req: Request) {
  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /i, '');
  const { data } = await admin.auth.getUser(token);
  if (!data.user) throw new UserError(401, 'Inicia sesión para pedir recomendaciones.');

  const limit = Number(Deno.env.get('RECOMMEND_DAILY_LIMIT')) || DEFAULT_DAILY_LIMIT;
  const { data: allowed, error } = await admin.rpc('consume_recommendation', {
    p_user: data.user.id,
    p_limit: limit,
  });
  if (error) throw new Error(`No se pudo revisar la cuota: ${error.message}`);
  if (!allowed) throw new UserError(429, 'Llegaste al límite de recomendaciones de hoy. Vuelve mañana.');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { profile } = await req.json();
    const profileJson = JSON.stringify(profile ?? null);
    if (profileJson.length > MAX_PROFILE_CHARS) throw new UserError(413, 'El perfil es demasiado grande.');

    const apiKey = Deno.env.get('GROQ_API_KEY');
    if (!apiKey) throw new Error('GROQ_API_KEY no está configurada');

    await checkQuota(req);

    const model = Deno.env.get('GROQ_MODEL') ?? DEFAULT_MODEL;

    const system = `Eres el motor de recomendaciones de Margen, una app personal de notas de lectura.
Recibes el perfil de un lector: sus libros (con estado y puntuación 1-5), sus tags más usados y qué tipo de notas toma.
Recomienda exactamente 3 libros que NO estén en su lista. Prioriza afinidad real con lo mejor puntuado y los tags; varía entre opciones seguras y un descubrimiento.
Recomienda solo libros que existan de verdad, con su autor correcto. Prefiere libros con edición en español cuando exista.
Responde SOLO con JSON válido, sin markdown ni texto extra, con esta forma:
{"recommendations":[{"title":"...","author":"...","reason":"una frase en español, específica, citando qué del perfil la motiva"}]}`;

    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.8,
        max_tokens: 1200,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: profileJson },
        ],
      }),
    });

    if (!res.ok) {
      const detail = await res.text();
      throw new Error(`Groq respondió ${res.status} con el modelo "${model}": ${detail.slice(0, 300)}`);
    }

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content ?? '{}';

    // Los modelos con razonamiento a veces envuelven el JSON en ```; lo limpiamos.
    const clean = content.replace(/```json|```/g, '').trim();

    let parsed: unknown;
    try {
      parsed = JSON.parse(clean);
    } catch {
      throw new Error(`El modelo no devolvió JSON válido: ${clean.slice(0, 200)}`);
    }

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    // El detalle técnico va al registro, no al usuario
    if (!(err instanceof UserError)) console.error('recommend falló', err);
    const [status, message] = err instanceof UserError
      ? [err.status, err.message]
      : [500, 'No se pudieron obtener recomendaciones. Intenta de nuevo.'];
    return new Response(
      JSON.stringify({ error: message }),
      { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
