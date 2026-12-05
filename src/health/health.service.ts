import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { HealthRepository } from './health.repository';
import { ConfigService } from '@nestjs/config';
import { Env } from '../config/env.schema';

export interface HealthStatus {
  status: 'ok';
  version: string;
  uptimeSeconds: number;
}

@Injectable()
export class HealthService {
  constructor(
    private readonly healthRepository: HealthRepository,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async check(): Promise<HealthStatus> {
    try {
      await this.healthRepository.ping();
    } catch {
      throw new ServiceUnavailableException('Database unavailable');
    }
    return {
      status: 'ok',
      version: this.config.get('APP_VERSION', { infer: true }),
      uptimeSeconds: Math.round(process.uptime()),
    };
  }
}
