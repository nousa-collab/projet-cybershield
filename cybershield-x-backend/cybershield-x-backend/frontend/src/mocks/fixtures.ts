import type { Inventory, Rule, User } from '../types/domain'

export const uuid = (number: number) =>
  `c5e10000-0000-4000-8000-${number.toString(16).padStart(12, '0')}`
export const demoAnalyst: User = { id: uuid(1), login: 'Alex Morgan', role: 'ANALYST' }
export const demoAdmin: User = { id: uuid(2), login: 'Jordan Lee', role: 'ADMIN' }
export const initialRules: Rule[] = [
  {
    id: 'R1',
    name: 'Brute-force suspicion',
    version: 1,
    enabled: true,
    eventType: 'AUTH_FAILURE',
    threshold: 20,
    windowSeconds: 60,
    baseScore: 50,
  },
  {
    id: 'R2',
    name: 'Abnormal request volume',
    version: 1,
    enabled: true,
    eventType: 'REQUEST',
    threshold: 100,
    windowSeconds: 10,
    baseScore: 40,
  },
  {
    id: 'R3',
    name: 'Repeated denied access',
    version: 1,
    enabled: true,
    eventType: 'ACCESS_DENIED',
    threshold: 10,
    windowSeconds: 60,
    baseScore: 50,
  },
]
export function createInventory(): Inventory {
  const names = [
    'svc.admin',
    'm.chen',
    'j.rivera',
    'svc.backup',
    'a.patel',
    's.martin',
    'd.kim',
    'l.wilson',
    'r.taylor',
    'svc.deploy',
  ]
  return {
    accounts: names.map((name, i) => ({
      id: uuid(100 + i),
      name,
      email: `${name}@virtual.example`,
      privileged: [0, 3, 9].includes(i),
      enabled: true,
      version: 1,
    })),
    assets: [
      {
        id: uuid(200),
        name: 'Identity gateway',
        resource: '/auth/login',
        criticality: 'CRITICAL',
        sensitive: true,
      },
      {
        id: uuid(201),
        name: 'Customer API',
        resource: '/api/customers',
        criticality: 'HIGH',
        sensitive: false,
      },
      {
        id: uuid(202),
        name: 'Finance vault',
        resource: '/finance/reports',
        criticality: 'CRITICAL',
        sensitive: true,
      },
      {
        id: uuid(203),
        name: 'Internal portal',
        resource: '/portal',
        criticality: 'STANDARD',
        sensitive: false,
      },
      {
        id: uuid(204),
        name: 'Build registry',
        resource: '/registry',
        criticality: 'HIGH',
        sensitive: true,
      },
    ],
    blockedIps: [],
  }
}
