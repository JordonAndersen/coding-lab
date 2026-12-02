// CodeLab configuration for the hosted (Netlify) site.
// The publishable key is designed to be public: Row Level Security in the database
// ensures each student can only read and write their own data.
window.CODELAB_CONFIG = {
  supabaseUrl: 'https://cgkfwzyeismdinxgyxhl.supabase.co',
  supabaseKey: 'sb_publishable_iP7cXwI93lm3OmtL75bB6g_LiUVq5O8',
  // Run student Python in an isolated worker and React in a sandboxed frame (works with the strict _headers CSP).
  isolatedRunners: true,
};
