export type AchievementIntensity = 'small' | 'medium' | 'large';
export type AchievementPeriod = 'LIFETIME' | 'DAY' | 'WEEK' | 'MONTH';
export type AchievementType = 'CAREER_WRITTEN' | 'PERIOD_WRITTEN' | 'LEADERBOARD';

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  type: AchievementType;
  threshold: number; // For LEADERBOARD, threshold could mean rank (e.g. 1)
  period: AchievementPeriod;
  intensity: AchievementIntensity;
  isPublic: boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  // Career Milestones (Lifetime, highly celebrated, public)
  { id: 'career_10k', name: 'First 10k Written!', description: 'Reached $10,000 in career written premium.', type: 'CAREER_WRITTEN', threshold: 10000, period: 'LIFETIME', intensity: 'medium', isPublic: true },
  { id: 'career_50k', name: 'First 50k Written!', description: 'Reached $50,000 in career written premium.', type: 'CAREER_WRITTEN', threshold: 50000, period: 'LIFETIME', intensity: 'large', isPublic: true },
  { id: 'career_100k', name: '$100k Club!', description: 'Reached $100,000 in career written premium.', type: 'CAREER_WRITTEN', threshold: 100000, period: 'LIFETIME', intensity: 'large', isPublic: true },
  { id: 'career_250k', name: '$250k Producer!', description: 'Reached $250,000 in career written premium.', type: 'CAREER_WRITTEN', threshold: 250000, period: 'LIFETIME', intensity: 'large', isPublic: true },
  { id: 'career_500k', name: 'Half-Million Mark!', description: 'Reached $500,000 in career written premium.', type: 'CAREER_WRITTEN', threshold: 500000, period: 'LIFETIME', intensity: 'large', isPublic: true },
  { id: 'career_750k', name: '$750k Producer!', description: 'Reached $750,000 in career written premium.', type: 'CAREER_WRITTEN', threshold: 750000, period: 'LIFETIME', intensity: 'large', isPublic: true },
  { id: 'career_1m', name: 'Million Dollar Producer!', description: 'Reached $1,000,000 in career written premium.', type: 'CAREER_WRITTEN', threshold: 1000000, period: 'LIFETIME', intensity: 'large', isPublic: true },

  // Recurring Production Milestones
  { id: 'period_5k_day', name: 'Daily 5k!', description: 'Wrote $5,000 in a single day.', type: 'PERIOD_WRITTEN', threshold: 5000, period: 'DAY', intensity: 'small', isPublic: true },
  { id: 'period_20k_week', name: 'Weekly 20k!', description: 'Wrote $20,000 in a single week.', type: 'PERIOD_WRITTEN', threshold: 20000, period: 'WEEK', intensity: 'medium', isPublic: true },
  { id: 'period_50k_month', name: '50k Month!', description: 'Wrote $50,000 in a single month.', type: 'PERIOD_WRITTEN', threshold: 50000, period: 'MONTH', intensity: 'large', isPublic: true },
  { id: 'period_100k_month', name: '100k Month!', description: 'Wrote $100,000 in a single month.', type: 'PERIOD_WRITTEN', threshold: 100000, period: 'MONTH', intensity: 'large', isPublic: true },
  { id: 'period_150k_month', name: '150k Month!', description: 'Wrote $150,000 in a single month.', type: 'PERIOD_WRITTEN', threshold: 150000, period: 'MONTH', intensity: 'large', isPublic: true },

  // Competitive
  { id: 'leader_1_month', name: 'Number One!', description: 'Took over #1 on the global leaderboard for the month.', type: 'LEADERBOARD', threshold: 1, period: 'MONTH', intensity: 'large', isPublic: true }
];
