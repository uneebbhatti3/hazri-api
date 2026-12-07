import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateContactDto } from './create-contact.dto';

// Mirrors the global ValidationPipe({ whitelist: true, transform: true }).
const parse = (input: object) => {
  const dto = plainToInstance(CreateContactDto, input);
  return { dto, errors: validateSync(dto, { whitelist: true }) };
};

const valid = {
  name: ' Ayesha Khan ',
  schoolName: 'Bright Future School',
  role: 'PRINCIPAL',
  email: ' Ayesha@Example.COM ',
};

describe('CreateContactDto', () => {
  it('accepts the required fields and normalises them', () => {
    const { dto, errors } = parse(valid);
    expect(errors).toEqual([]);
    expect(dto).toEqual({
      name: 'Ayesha Khan',
      schoolName: 'Bright Future School',
      role: 'PRINCIPAL',
      email: 'ayesha@example.com',
    });
  });

  it('treats empty optional inputs as not given', () => {
    const { dto, errors } = parse({
      ...valid,
      city: '',
      phone: ' ',
      studentCount: '',
      message: null,
    });
    expect(errors).toEqual([]);
    expect(dto.city).toBeUndefined();
    expect(dto.phone).toBeUndefined();
    expect(dto.studentCount).toBeUndefined();
    expect(dto.message).toBeUndefined();
  });

  it('accepts filled optional fields and converts the student count', () => {
    const { dto, errors } = parse({
      ...valid,
      city: 'Lahore',
      phone: '+92 300-1234567',
      studentCount: '450',
      message: 'We need fee reminders.',
    });
    expect(errors).toEqual([]);
    expect(dto).toMatchObject({
      city: 'Lahore',
      phone: '+92 300-1234567',
      studentCount: 450,
    });
  });

  it.each([
    ['missing name', { ...valid, name: '  ' }],
    ['unknown role', { ...valid, role: 'STUDENT' }],
    ['bad email', { ...valid, email: 'not-an-email' }],
    ['bad phone', { ...valid, phone: 'call me' }],
    ['zero students', { ...valid, studentCount: 0 }],
    ['fractional students', { ...valid, studentCount: 1.5 }],
    ['non-numeric students', { ...valid, studentCount: 'many' }],
  ])('rejects %s', (_label, input) => {
    expect(parse(input).errors).not.toEqual([]);
  });
});
