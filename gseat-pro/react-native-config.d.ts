declare module 'react-native-config' {
  interface EnvConfig {
    SUPABASE_URL?: string;
    SUPABASE_ANON_KEY?: string;
    REACT_APP_SUPABASE_URL?: string;
    REACT_APP_SUPABASE_ANON_KEY?: string;
    EXPO_PUBLIC_SUPABASE_URL?: string;
    EXPO_PUBLIC_SUPABASE_ANON_KEY?: string;
    [key: string]: string | undefined;
  }

  const Config: EnvConfig;
  export default Config;
}
