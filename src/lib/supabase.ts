import { createClient } from '@supabase/supabase-js';

// The URL and publishable key are safe in the browser. Row level security decides what each user can see.
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
);
