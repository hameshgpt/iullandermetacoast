export type AchievementIntensity = 'small' | 'medium' | 'large';
export type AchievementPeriod = 'LIFETIME' | 'DAY' | 'WEEK' | 'MONTH';
export type AchievementType = 'CAREER_WRITTEN' | 'PERIOD_WRITTEN' | 'LEADERBOARD_WRITTEN' | 'CAREER_COMMISSION' | 'PERIOD_COMMISSION' | 'LEADERBOARD_COMMISSION';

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
  // 1. Daily Wins (WRITTEN PREMIUM)
  { id: 'period_5k_day', name: 'Daily 5k!', description: 'Wrote $5,000 in a single day.', type: 'PERIOD_WRITTEN', threshold: 5000, period: 'DAY', intensity: 'small', isPublic: true },
  { id: 'period_10k_day', name: 'Daily 10k!', description: 'Wrote $10,000 in a single day.', type: 'PERIOD_WRITTEN', threshold: 10000, period: 'DAY', intensity: 'medium', isPublic: true },

  // 2. Weekly Performance (WRITTEN PREMIUM)
  { id: 'period_7_5k_week', name: 'Baseline Beaten!', description: 'Wrote $7,500 in a single week.', type: 'PERIOD_WRITTEN', threshold: 7500, period: 'WEEK', intensity: 'small', isPublic: true },
  { id: 'period_10k_week', name: 'Weekly 10k!', description: 'Wrote $10,000 in a single week.', type: 'PERIOD_WRITTEN', threshold: 10000, period: 'WEEK', intensity: 'medium', isPublic: true },
  { id: 'period_15k_week', name: 'Weekly 15k!', description: 'Wrote $15,000 in a single week.', type: 'PERIOD_WRITTEN', threshold: 15000, period: 'WEEK', intensity: 'large', isPublic: true },

  // 3. Career Milestones (WRITTEN PREMIUM)
  { id: 'career_written_10k', name: 'First 10k Written!', description: 'Reached $10,000 in career written premium.', type: 'CAREER_WRITTEN', threshold: 10000, period: 'LIFETIME', intensity: 'medium', isPublic: true },
  { id: 'career_written_20k', name: 'First 20k Written!', description: 'Reached $20,000 in career written premium.', type: 'CAREER_WRITTEN', threshold: 20000, period: 'LIFETIME', intensity: 'medium', isPublic: true },
  { id: 'career_written_50k', name: 'First 50k Written!', description: 'Reached $50,000 in career written premium.', type: 'CAREER_WRITTEN', threshold: 50000, period: 'LIFETIME', intensity: 'large', isPublic: true },
  { id: 'career_written_100k', name: '$100k Club!', description: 'Reached $100,000 in career written premium.', type: 'CAREER_WRITTEN', threshold: 100000, period: 'LIFETIME', intensity: 'large', isPublic: true },
  { id: 'career_written_250k', name: '$250k Producer!', description: 'Reached $250,000 in career written premium.', type: 'CAREER_WRITTEN', threshold: 250000, period: 'LIFETIME', intensity: 'large', isPublic: true },
  
  // 4. Financial Achievements (COMMISSION EARNED)
  { id: 'career_comm_first', name: 'First Commission!', description: 'Earned your first paid commission.', type: 'CAREER_COMMISSION', threshold: 1, period: 'LIFETIME', intensity: 'large', isPublic: true },
  { id: 'period_comm_5k_month', name: '5k Commission Month!', description: 'Generated $5,000 in earned commission this month.', type: 'PERIOD_COMMISSION', threshold: 5000, period: 'MONTH', intensity: 'medium', isPublic: true },
  { id: 'period_comm_10k_month', name: '10k Commission Month!', description: 'Generated $10,000 in earned commission this month.', type: 'PERIOD_COMMISSION', threshold: 10000, period: 'MONTH', intensity: 'large', isPublic: true },
  
  // 5. Leaderboard Achievements
  { id: 'leader_1_written_month', name: '#1 Written Premium!', description: 'Took over #1 for Written Premium this month.', type: 'LEADERBOARD_WRITTEN', threshold: 1, period: 'MONTH', intensity: 'large', isPublic: true },
  { id: 'leader_1_comm_month', name: '#1 Commission Earned!', description: 'Took over #1 for Commission Earned this month.', type: 'LEADERBOARD_COMMISSION', threshold: 1, period: 'MONTH', intensity: 'large', isPublic: true }
];
