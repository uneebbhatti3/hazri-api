import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { Body, Controller, Inject, Post, Req } from '@nestjs/common';
import { slidingWindow } from '@arcjet/node';
import type { Request } from 'express';
import { ARCJET, type Arcjet } from '../arcjet/arcjet.module';
import { checkDecision } from '../arcjet/check-decision';
import { ContactService } from './contact.service';
import { CreateContactDto } from './dto/create-contact.dto';

@AllowAnonymous()
@Controller('contact')
export class ContactController {
  // Public "Book a demo" form: a few submissions per visitor is plenty.
  private readonly arcjet: Arcjet;

  constructor(
    private readonly contactService: ContactService,
    @Inject(ARCJET) arcjet: Arcjet,
  ) {
    this.arcjet = arcjet.withRule(slidingWindow({ mode: 'LIVE', interval: '10m', max: 5 }));
  }

  // Returns only the id: the public form needs no more, and it avoids echoing personal data.
  @Post()
  async create(@Req() req: Request, @Body() dto: CreateContactDto): Promise<{ id: string }> {
    checkDecision(await this.arcjet.protect(req));
    const { id } = await this.contactService.create(dto);
    return { id };
  }
}
