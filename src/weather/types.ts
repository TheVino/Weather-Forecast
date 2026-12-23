export type Mood = 'sol' | 'nublado' | 'chuva' | 'noite';
export type IconId = 'clear-day' | 'clear-night' | 'partly-day' | 'partly-night' | 'cloudy'
  | 'fog' | 'drizzle' | 'rain' | 'storm' | 'snow';
export interface City { name: string; region: string; country: string; lat: number; lon: number }
export interface HourSlot { time: string; temp: number; rainChance: number | null; code: number; isDay: boolean }
export interface DaySummary { date: string; max: number; min: number; rainChance: number | null; code: number }
export interface Forecast {
  fetchedAt: number;
  current: { time: string; temp: number; feelsLike: number; humidity: number; wind: number; code: number; isDay: boolean };
  today: { max: number; min: number; rainChance: number | null };
  hours: HourSlot[];   // up to 8 slots, 2 h apart
  days: DaySummary[];  // up to 6 days after today
}
