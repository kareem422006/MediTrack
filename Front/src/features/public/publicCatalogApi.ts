export interface PublicDepartment {
  deptId: number;
  deptName: string;
  building: number;
  floor: number;
  phoneNo: string;
  headName: string | null;
  doctorsCount: number;
  operatingRoomsCount: number;
}

export interface PublicSpecialty {
  specialization: string;
  doctorsCount: number;
}

export async function fetchPublicDepartments(
  signal: AbortSignal,
): Promise<PublicDepartment[]> {
  const res = await fetch('/api/v1/public/departments', {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as unknown;
  return Array.isArray(data) ? (data as PublicDepartment[]) : [];
}

export async function fetchPublicSpecialties(
  signal: AbortSignal,
): Promise<PublicSpecialty[]> {
  const res = await fetch('/api/v1/public/specialties', {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as unknown;
  return Array.isArray(data) ? (data as PublicSpecialty[]) : [];
}
