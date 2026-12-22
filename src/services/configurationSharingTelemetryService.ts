import { EventEmitter } from 'events';
import { ConfigurationSharingEvent, ConfigurationSharingEventType } from '../types/configurationSharingEvents.js';

export interface TelemetryConfig {
  flushInterval: number;
  batchSize: number;
  samplingRates: {
    error: number;
    performance: number;
    sharing: number;
  };
  endpoint: string;
  maxRetries: number;
  retryDelay: number;
}

export interface TelemetryEvent extends ConfigurationSharingEvent {
  timestamp: number;
  sessionId: string;
  userId?: string;
}

interface BufferedEvent {
  event: TelemetryEvent;
  retries: number;
  queuedAt: number;
}

const DEFAULT_CONFIG: TelemetryConfig = {
  flushInterval: 5000,
  batchSize: 50,
  samplingRates: {
    error: 1.0,
    performance: 0.1,
    sharing: 0.5,
  },
  endpoint: '/api/telemetry/configuration-sharing',
  maxRetries: 3,
  retryDelay: 1000,
};

function generateSessionId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
}

function shouldSample(eventType: ConfigurationSharingEventType, samplingRates: TelemetryConfig['samplingRates']): boolean {
  const rateMap: Record<ConfigurationSharingEventType, keyof TelemetryConfig['samplingRates']> = {
    [ConfigurationSharingEventType.SHARE_INITIATED]: 'sharing',
    [ConfigurationSharingEventType.SHARE_COMPLETED]: 'sharing',
    [ConfigurationSharingEventType.SHARE_FAILED]: 'error',
    [ConfigurationSharingEventType.IMPORT_INITIATED]: 'sharing',
    [ConfigurationSharingEventType.IMPORT_COMPLETED]: 'sharing',
    [ConfigurationSharingEventType.IMPORT_FAILED]: 'error',
    [ConfigurationSharingEventType.CONFLICT_DETECTED]: 'sharing',
    [ConfigurationSharingEventType.CONFLICT_RESOLVED]: 'sharing',
    [ConfigurationSharingEventType.VALIDATION_FAILED]: 'error',
    [ConfigurationSharingEventType.PERFORMANCE_METRIC]: 'performance',
  };

  const rateKey = rateMap[eventType] ?? 'sharing';
  const rate = samplingRates[rateKey];
  return Math.random() < rate;
}

export class ConfigurationSharingTelemetryService extends EventEmitter {
  private readonly config: TelemetryConfig;
  private readonly buffer: BufferedEvent[] = [];
  private readonly sessionId: string;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private isShuttingDown = false;
  private isFlushing = false;
  private pendingFlushPromise: Promise<void> | null = null;

  constructor(config: Partial<TelemetryConfig> = {}) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.sessionId = generateSessionId();
    this.startFlushTimer();
  }

  private startFlushTimer(): void {
    this.flushTimer = setInterval(() => {
      if (!this.isShuttingDown && this.buffer.length > 0) {
        this.flush().catch((error) => {
          this.emit('error', error);
        });
      }
    }, this.config.flushInterval);

    if (this.flushTimer.unref) {
      this.flushTimer.unref();
    }
  }

  private stopFlushTimer(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
  }

  recordEvent(event: ConfigurationSharingEvent, userId?: string): boolean {
    if (this.isShuttingDown) {
      return false;
    }

    if (!shouldSample(event.type, this.config.samplingRates)) {
      return false;
    }

    const telemetryEvent: TelemetryEvent = {
      ...event,
      timestamp: Date.now(),
      sessionId: this.sessionId,
      userId,
    };

    this.buffer.push({
      event: telemetryEvent,
      retries: 0,
      queuedAt: Date.now(),
    });

    if (this.buffer.length >= this.config.batchSize) {
      this.flush().catch((error) => {
        this.emit('error', error);
      });
    }

    return true;
  }

  async flush(): Promise<void> {
    if (this.isFlushing || this.buffer.length === 0) {
      return this.pendingFlushPromise ?? Promise.resolve();
    }

    this.isFlushing = true;
    this.pendingFlushPromise = this.performFlush();
    
    try {
      await this.pendingFlushPromise;
    } finally {
      this.isFlushing = false;
      this.pendingFlushPromise = null;
    }
  }

  private async performFlush(): Promise<void> {
    const eventsToSend = this.buffer.splice(0, this.config.batchSize);
    
    if (eventsToSend.length === 0) {
      return;
    }

    const payload = {
      sessionId: this.sessionId,
      events: eventsToSend.map((be) => be.event),
      sentAt: Date.now(),
    };

    try {
      await this.sendWithRetry(payload, eventsToSend);
      this.emit('flushed', { count: eventsToSend.length });
    } catch (error) {
      this.emit('flushFailed', { error, count: eventsToSend.length });
      throw error;
    }
  }

  private async sendWithRetry(
    payload: { sessionId: string; events: TelemetryEvent[]; sentAt: number },
    originalEvents: BufferedEvent[]
  ): Promise<void> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= this.config.maxRetries; attempt++) {
      try {
        const response = await fetch(this.config.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Telemetry-Session': this.sessionId,
          },
          body: JSON.stringify(payload),
          keepalive: true,
        });

        if (!response.ok) {
          throw new Error(`Telemetry endpoint returned ${response.status}: ${response.statusText}`);
        }

        return;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        
        if (attempt < this.config.maxRetries) {
          await this.delay(this.config.retryDelay * Math.pow(2, attempt));
        }
      }
    }

    for (const bufferedEvent of originalEvents) {
      if (bufferedEvent.retries < this.config.maxRetries) {
        this.buffer.unshift({
          ...bufferedEvent,
          retries: bufferedEvent.retries + 1,
        });
      } else {
        this.emit('eventDropped', { event: bufferedEvent.event, reason: 'max retries exceeded' });
      }
    }

    throw lastError;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async shutdown(): Promise<void> {
    this.isShuttingDown = true;
    this.stopFlushTimer();

    if (this.buffer.length > 0) {
      await this.flush();
    }

    this.emit('shutdown');
    this.removeAllListeners();
  }

  getBufferSize(): number {
    return this.buffer.length;
  }

  getSessionId(): string {
    return this.sessionId;
  }

  updateConfig(config: Partial<TelemetryConfig>): void {
    Object.assign(this.config, config);
  }
}

let singletonInstance: ConfigurationSharingTelemetryService | null = null;

export function getConfigurationSharingTelemetryService(config?: Partial<TelemetryConfig>): ConfigurationSharingTelemetryService {
  if (!singletonInstance) {
    singletonInstance = new ConfigurationSharingTelemetryService(config);
  }
  return singletonInstance;
}

export function resetConfigurationSharingTelemetryService(): void {
  if (singletonInstance) {
    singletonInstance.shutdown().catch(() => {});
    singletonInstance = null;
  }
}

export const configurationSharingTelemetryService = getConfigurationSharingTelemetryService();