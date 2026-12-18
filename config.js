// Settings for the online lobby and leaderboard. Leave both empty and the game still plays online with
// room codes; fill them in (from the free Supabase project, Settings > API) to show open games and a win table.
// The "anon public" key is meant to be in web pages; the database rules in supabase.sql limit what it can do.
window.BRAWL_CONFIG = {
  supabaseUrl: '',
  supabaseKey: ''
};
