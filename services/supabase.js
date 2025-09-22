import { createClient } from '@supabase/supabase-js';

// Create supabase client function
const createSupabaseClient = () => {
  // Read environment variables inside the function
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Check if environment variables are set
  if (!supabaseUrl || !supabaseAnonKey) {
    const errorMessage = `
🚨 Supabase Configuration Error 🚨

Missing environment variables. Please create a .env.local file in your project root with:

NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here

You can find these values in your Supabase project dashboard under Settings > API.

For now, the app will use a mock client that will show helpful error messages when Supabase methods are called.
    `;

    console.error(errorMessage);

    // Create a mock client for development that will throw helpful errors
    return {
      auth: {
        getSession: () => Promise.reject(new Error('Supabase not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your .env.local file.')),
        getUser: () => Promise.reject(new Error('Supabase not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your .env.local file.')),
        signIn: () => Promise.reject(new Error('Supabase not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your .env.local file.')),
        signInWithPassword: () => Promise.reject(new Error('Supabase not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your .env.local file.')),
        signInWithOAuth: () => Promise.reject(new Error('Supabase not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your .env.local file.')),
        signUp: () => Promise.reject(new Error('Supabase not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your .env.local file.')),
        signOut: () => Promise.reject(new Error('Supabase not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your .env.local file.')),
        updateUser: () => Promise.reject(new Error('Supabase not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your .env.local file.')),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => { } } } }),
      },
      from: () => ({
        select: () => Promise.reject(new Error('Supabase not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your .env.local file.')),
        insert: () => Promise.reject(new Error('Supabase not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your .env.local file.')),
        update: () => Promise.reject(new Error('Supabase not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your .env.local file.')),
        delete: () => Promise.reject(new Error('Supabase not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your .env.local file.')),
        eq: () => Promise.reject(new Error('Supabase not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your .env.local file.')),
        single: () => Promise.reject(new Error('Supabase not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your .env.local file.')),
      }),
      rpc: () => Promise.reject(new Error('Supabase not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your .env.local file.')),
    };
  } else {
    // Validate URL format before creating client
    try {
      new URL(supabaseUrl);
      // return createClient(supabaseUrl, supabaseAnonKey);
      return createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          persistSession: true,        
          autoRefreshToken: true,      
          detectSessionInUrl: true,  
        },
      });
    } catch (error) {
      console.error('Invalid Supabase URL format:', supabaseUrl);
      throw new Error(`Invalid Supabase URL format: ${supabaseUrl}. Please check your NEXT_PUBLIC_SUPABASE_URL environment variable.`);
    }
  }
};

export const supabase = createSupabaseClient();
