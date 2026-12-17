export interface MockPublicDoctor {
  nationalId: string;
  fullName: string;
  specialization: string;
  consultationFee: number;
  deptId: number | null;
  deptName: string | null;
  building: number | null;
  floor: number | null;
  departmentPhone: string | null;
  hasCustomPicture: boolean;
  photoUrl?: string;
}

export const MOCK_DOCTORS: MockPublicDoctor[] = [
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
    photoUrl: '/media/doctors/dr-amira.jpg',
  },
  {
    nationalId: 'dr-tariq',
    fullName: 'Dr. Tariq Mansour',
    specialization: 'Neurology',
    consultationFee: 400,
    deptId: 2,
    deptName: 'Neurology',
    building: 2,
    floor: 3,
    departmentPhone: '+20 2 5550 0102',
    hasCustomPicture: false,
  },
];

export const MOCK_DOCTORS_EMPTY: MockPublicDoctor[] = [];
