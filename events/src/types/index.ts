/** Domain types for the Events portal. */

export type EventType = string;
export type EventStatus = string;
export type ScheduleStatus = 'PENDING' | 'RUNNING' | 'PAUSED' | 'FAILED' | 'COMPLETED';
export type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';

export interface RegisteredEvent {
  id: string;
  name: string;
  description: string;
  eventType: EventType;
  priority: number;
  scheduleIntent?: string;
  preferredTimeWindow?: string;
  createdAt?: string;
}

export interface ScheduleNode {
  level: 'YEAR' | 'MONTH' | 'DAY' | 'HOUR' | 'MINUTE' | 'SECOND';
  start: number;
  end: number;
  daySelector?: 'DAY_OF_MONTH' | 'DAY_OF_WEEK' | null;
  delay?: string | number;
  frequency?: string | number | null;
  children?: ScheduleNode[];
}

export interface ScheduleTree {
  zone: string;
  cadenceAnchor?: string | number | null;
  years: ScheduleNode[];
}

export interface ScheduleConfig {
  scheduleTree: ScheduleTree;
}

export interface ScheduledEvent {
  id: string;
  scheduleId: string;
  jobId: string;
  eventName: string;
  channel: string;
  fireTime: string;
  scheduledAt: string | null;
  scheduleTree: ScheduleTree | null;
  status?: ScheduleStatus;
}

export interface CaptureLogEntry {
  id: string;
  eventKey: string;
  tenantId: string;
  capturedAt: string;
  processingTimeMs: number;
  rulesFired: number;
  notificationsSent: number;
  status: 'SUCCESS' | 'FAILED' | 'PARTIAL';
  payload: Record<string, unknown>;
}

export interface NotificationLogEntry {
  id: string;
  eventKey: string;
  channel: string;
  recipient: string;
  sentAt: string;
  deliveryStatus: 'DELIVERED' | 'BOUNCED' | 'PENDING' | 'FAILED';
  templateId: string;
  retryCount: number;
}

export interface EventMetrics {
  totalEvents: number;
  activeEvents: number;
  totalCaptures24h: number;
  totalNotifications24h: number;
  avgProcessingTimeMs: number;
  failureRate: number;
  captureTimeline: Array<{ hour: string; captures: number; notifications: number; failures: number }>;
  eventsByType: Array<{ type: EventType; count: number }>;
  topEvents: Array<{ key: string; captures: number }>;
}
