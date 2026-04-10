// ---------------------------------------------------------------------------
// Supabase direct-insert client (no server required)
// Replace the two constants below with your project's values from:
//   Supabase Dashboard → Project Settings → API
// ---------------------------------------------------------------------------
const SUPABASE_URL = 'https://ugveeotfwmqvctfyjbrh.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_ip-7hG_shA1e39G7ikoNGQ_tXMBy2Wt';

/**
 * Insert a contact form submission directly into Supabase.
 * @param {{ name: string, email: string, company: string, message: string }} payload
 * @returns {Promise<{ success: boolean, error?: string }>}
 */
export async function submitContact(payload) {
  if (!SUPABASE_URL || SUPABASE_URL === 'YOUR_SUPABASE_URL') {
    console.error('[supabaseClient] SUPABASE_URL is not configured.');
    return { success: false, error: 'Service is not configured. Please try again later.' };
  }

  const res = await fetch(`${SUPABASE_URL}/rest/v1/contact_submissions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': SUPABASE_ANON_KEY,
      'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
      'Prefer': 'return=minimal',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text();
    console.error('[supabaseClient] Insert failed:', res.status, text);
    return { success: false, error: 'Failed to send message. Please try again.' };
  }

  return { success: true };
}
