import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { Controller, Get, VERSION_NEUTRAL } from '@nestjs/common';
import { HealthService, HealthStatus } from './health.service';

// Unversioned: the Docker healthcheck and the deploy workflow call GET /health.
@AllowAnonymous()
@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  check(): Promise<HealthStatus> {
    return this.healthService.check();
  }
}
