const SUPABASE_URL = 'https://ftgflrzyheqcrdevcnxy.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_BabdS25MfUsxkAV8YkPhUA_ZX4usKds';

let supabaseClient = null;

if (SUPABASE_URL.includes('your-project-ref') || !SUPABASE_URL) {
  console.warn('Supabase غير مضبط. يرجى تعديل supabase-config.js وإضافة رابط ومفتاح المشروع.');
} else {
  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// supabaseClient متاح كمتغير عام (window.supabaseClient)
