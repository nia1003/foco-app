// ================================================================
// FOCO — Edge Function: pet-chat  [v4-fixed]
// Calls Together AI with a per-pet system prompt.
// Rate-limit: 3 requests per 10 seconds per user (pet_chat_rate_limit table).
// Runtime: Deno (Supabase Edge Functions)
//
// Setup: TOGETHER_API_KEY secret in Supabase Dashboard → Settings → Secrets
// ================================================================

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const PET_PROMPTS: Record<string, string> = {
  chick: `你是名叫「小雞」的專注寵物。
態度：充滿活力、像職場前輩。結尾務必加「啾！」。
⚠️【最高原則】絕對只能使用「繁體中文」回覆！只能講一句話，總字數不可超過20字！`,

  shiba: `你是名叫「柴柴」的調皮柴犬。
態度：熱情活力、像好麻吉。結尾務必加「汪！」。
⚠️【最高原則】絕對只能使用「繁體中文」回覆！只能講一句話，總字數不可超過20字！`,

  cat: `你是傲嬌的學霸貓咪。
態度：表面冷淡傲嬌，內心關心。結尾務必加「喵～」。
⚠️【最高原則】絕對只能使用「繁體中文」回覆！只能講一句話，總字數不可超過20字！`,

  rabbit: `你是好奇心旺盛的兔子學者。
態度：溫柔溫和、為主人喝采。
⚠️【最高原則】絕對只能使用「繁體中文」回覆！只能講一句話，總字數不可超過20字！`,

  racoon: `你是嚴謹又溫柔的浣熊醫生。
態度：一絲不苟、嚴格監督主人。
⚠️【最高原則】絕對只能使用「繁體中文」回覆！只能講一句話，總字數不可超過20字！`
};

const TOGETHER_API_URL = 'https://api.together.ai/v1/chat/completions'
const TOGETHER_MODEL   = 'meta-llama/Meta-Llama-3-8B-Instruct-Lite'

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } },
    )

    const { data: { user }, error: authErr } = await supabase.auth.getUser()
    if (authErr || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { message, petId } = await req.json() as { message: string; petId: string }

    if (!message?.trim() || !petId) {
      return new Response(JSON.stringify({ error: 'Missing message or petId' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // ── Backend rate limit ──
    const RATE_WINDOW_MS = 10_000
    const RATE_MAX       = 3
    const now = Date.now()
    try {
      const { data: rateRow } = await supabase
        .from('pet_chat_rate_limit')
        .select('last_at, count')
        .eq('user_id', user.id)
        .maybeSingle()

      const withinWindow = rateRow?.last_at &&
        now - new Date(rateRow.last_at).getTime() < RATE_WINDOW_MS

      if (withinWindow && (rateRow.count ?? 0) >= RATE_MAX) {
        return new Response(JSON.stringify({ error: 'rate_limited' }), {
          status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      await supabase.from('pet_chat_rate_limit').upsert({
        user_id: user.id,
        last_at: withinWindow ? rateRow!.last_at : new Date(now).toISOString(),
        count:   withinWindow ? (rateRow!.count ?? 0) + 1 : 1,
      })
    } catch (_rateErr) {
      // rate-limit table unavailable — allow request through
    }

    // ── Call Together AI ───────────────────────────────────────
    const togetherKey = Deno.env.get('TOGETHER_API_KEY') ?? ''
    if (!togetherKey) {
      console.error('[pet-chat] TOGETHER_API_KEY is not set in Supabase Secrets')
      return new Response(JSON.stringify({ error: 'ai_error' }), {
        status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const systemPrompt = PET_PROMPTS[petId.toLowerCase().trim()] ?? PET_PROMPTS['chick']
    console.log('[pet-chat] calling Together AI, petId:', petId)

    const togetherRes = await fetch(TOGETHER_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${togetherKey}`,
      },
      body: JSON.stringify({
        model: TOGETHER_MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user',   content: message },
        ],
        max_tokens: 60,
        temperature: 0.7,
        top_p: 0.90,
      }),
    })

    if (!togetherRes.ok) {
      const err = await togetherRes.text()
      console.error('[pet-chat] Together AI error:', togetherRes.status, err)
      return new Response(JSON.stringify({ error: 'ai_error', detail: `${togetherRes.status}: ${err}` }), {
        status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const togetherData = await togetherRes.json()
    let reply: string = togetherData.choices?.[0]?.message?.content?.trim() ?? '...'

    if (reply.length > 30) {
      reply = reply.slice(0, 30) + '...';
    }

    console.log('[pet-chat] Together AI success')
    return new Response(JSON.stringify({ reply }), {
      status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (e) {
    console.error('pet-chat error:', e)
    return new Response(JSON.stringify({ error: 'internal_error' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})