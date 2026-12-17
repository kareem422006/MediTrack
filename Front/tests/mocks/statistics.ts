export interface MockStatisticsPayload {
  doctorsCount: number | string | null;
  patientsServed: number | string | null;
  satisfactionRate: number | string | null;
  avgWaitMinutes: number | string | null;
  capturedAt?: string;
}

export const MOCK_STATS_HEALTHY: MockStatisticsPayload = {
  doctorsCount: 142,
  patientsServed: 18450,
  satisfactionRate: 98.6,
  avgWaitMinutes: 14,
  capturedAt: '2026-12-16T10:00:00Z',
};

export const MOCK_STATS_PARTIAL: MockStatisticsPayload = {
  doctorsCount: 142,
  patientsServed: 18450,
  satisfactionRate: null,
  avgWaitMinutes: 14,
  capturedAt: '2026-12-16T10:00:00Z',
};

export const MOCK_STATS_POISONED: MockStatisticsPayload = {
  doctorsCount: 'abc',
  patientsServed: 18450,
  satisfactionRate: 98.6,
  avgWaitMinutes: 14,
};
