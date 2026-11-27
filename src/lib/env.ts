const rawUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const rawKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const forceDemo = String(import.meta.env.VITE_FORCE_DEMO ?? 'false') === 'true'

export const env = {
  supabaseUrl: rawUrl?.trim() ?? '',
  supabaseAnonKey: rawKey?.trim() ?? '',
  appName: (import.meta.env.VITE_APP_NAME as string) || 'INDUSTRAX',
  appUrl: (import.meta.env.VITE_APP_URL as string) || window.location.origin,
  browserMqttEnabled: String(import.meta.env.VITE_ENABLE_BROWSER_MQTT ?? 'false') === 'true',
  mqttWsUrl: (import.meta.env.VITE_MQTT_WS_URL as string) || '',
  forceDemo,
  get supabaseConfigured(): boolean {
    return Boolean(
      !forceDemo &&
        this.supabaseUrl &&
        this.supabaseAnonKey &&
        this.supabaseUrl.startsWith('https://'),
    )
  },
  get dataMode(): 'demo' | 'live' {
    return this.supabaseConfigured ? 'live' : 'demo'
  },
}
