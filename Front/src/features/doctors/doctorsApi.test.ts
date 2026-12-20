import { describe, expect, it } from 'vitest';
import { buildPublicDoctorsUrl, parseDoctorsResponse } from './doctorsApi';

describe('doctorsApi schema validation', () => {
  it('accepts a valid PublicDoctorDto array', () => {
    const result = parseDoctorsResponse([
      {
        nationalId: 'dr-amira',
        fullName: 'Dr. Amira Hassan',
        specialization: 'Cardiology',
        consultationFee: 350,
        deptId: 1,
        deptName: 'Cardiology',
        building: 1,
        floor: 2,
        departmentPhone: '+20 2 5550 0101',
        hasCustomPicture: true,
      },
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].nationalId).toBe('dr-amira');
  });

  it('accepts a wrapped { doctors: [...] } response', () => {
    const result = parseDoctorsResponse({
      doctors: [
        {
          nationalId: 'dr-tariq',
          fullName: 'Dr. Tariq Mansour',
          specialization: 'Neurology',
          consultationFee: 400,
        },
      ],
    });
    expect(result).toHaveLength(1);
    expect(result[0].hasCustomPicture).toBe(false);
  });

  it('rejects malformed doctor payloads', () => {
    expect(() =>
      parseDoctorsResponse([{ nationalId: '', fullName: 'Invalid' }]),
    ).toThrow();
  });

  it('builds public doctors URL with optional minFee and maxFee query params', () => {
    expect(buildPublicDoctorsUrl()).toBe('/api/v1/public/doctors');
    expect(buildPublicDoctorsUrl({ minFee: 200 })).toBe('/api/v1/public/doctors?minFee=200');
    expect(buildPublicDoctorsUrl({ minFee: 200, maxFee: 500 })).toBe(
      '/api/v1/public/doctors?minFee=200&maxFee=500',
    );
  });
});
