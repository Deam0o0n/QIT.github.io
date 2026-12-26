const SUPABASE_URL = 'https://ftgflrzyheqcrdevcnxy.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ0Z2Zscnp5aGVxY3JkZXZjbnh5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgzMjA1NjYsImV4cCI6MjExMzg5NjU2Nn0.cY17rEVa2Ens_FR0LM6uytEnEnmC7mblHFd7Ra7sfWc';

let supabaseClient = null;

if (SUPABASE_URL.includes('your-project-ref') || !SUPABASE_URL) {
  console.warn('Supabase غير مضبط. يرجى تعديل supabase-config.js وإضافة رابط ومفتاح المشروع.');
} else {
  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// supabaseClient متاح كمتغير عام (window.supabaseClient)
