import { Body, Controller, Post } from '@nestjs/common';
import { ContactService } from './contact.service';
import { CreateContactDto } from './dto/create-contact.dto';

@Controller('contact')
export class ContactController {
  constructor(private readonly contactService: ContactService) {}

  // Returns only the id: the public form needs no more, and it avoids echoing personal data.
  @Post()
  async create(@Body() dto: CreateContactDto): Promise<{ id: string }> {
    const { id } = await this.contactService.create(dto);
    return { id };
  }
}
