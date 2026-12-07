import { Injectable } from '@nestjs/common';
import type { Contact } from '../generated/prisma/client';
import { ContactRepository } from './contact.repository';
import type { CreateContactDto } from './dto/create-contact.dto';

@Injectable()
export class ContactService {
  constructor(private readonly contactRepository: ContactRepository) {}

  create(dto: CreateContactDto): Promise<Contact> {
    return this.contactRepository.create(dto);
  }
}
