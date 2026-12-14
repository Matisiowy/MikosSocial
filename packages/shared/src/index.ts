export interface ApiHealth {
  status: 'ok' | 'error';
  service: string;
  version: string;
  timestamp: string;
}
