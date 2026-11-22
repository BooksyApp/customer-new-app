import { ApiError } from './api';
import type { Booking, BasketSlot, BookingEta, SalonBook } from './api-booking';

// Only used when EXPO_PUBLIC_USE_MOCKS=1.
const svc = (id: string, name: string, price: number, durationMinutes: number, category: string) => ({ id, name, price, durationMinutes, category, photoUrl: null });
export const mockSalon: SalonBook = {
  id: '5b1c0a9e-2d3f-4e8a-9c71-1a2b3c4d5e6f', name: 'Mirvari Beauty Lounge', address: 'Şərifzadə küç. 14, Yasamal', coverUrl: null, logoUrl: null,
  rating: 4.9, reviewCount: 312, currency: 'AZN',
  services: [
    svc('0a1f0000-0000-4000-8000-000000000001', 'Qıvrım saç kəsimi', 45, 60, 'Saç'),
    svc('0a1f0000-0000-4000-8000-000000000002', 'Dərin nəmləndirici baxım', 30, 40, 'Baxım'),
    svc('0a1f0000-0000-4000-8000-000000000003', 'Qıvrım ukladka', 25, 45, 'Saç'),
    svc('0a1f0000-0000-4000-8000-000000000004', 'Saç boyama, kök', 60, 90, 'Saç'),
    svc('0a1f0000-0000-4000-8000-000000000005', 'Gel lak manikür', 35, 60, 'Dırnaq'),
  ],
  staff: [
    { id: '7e2d0000-0000-4000-8000-000000000001', name: 'Nigar', avatarUrl: null, rating: 4.9, reviewCount: 186, serviceIds: ['0a1f0000-0000-4000-8000-000000000001', '0a1f0000-0000-4000-8000-000000000002', '0a1f0000-0000-4000-8000-000000000003'] },
    { id: '7e2d0000-0000-4000-8000-000000000002', name: 'Aysel', avatarUrl: null, rating: 4.8, reviewCount: 94, serviceIds: ['0a1f0000-0000-4000-8000-000000000001', '0a1f0000-0000-4000-8000-000000000003'] },
  ],
};
const TIMES = ['10:00', '11:15', '12:45', '13:30', '15:15', '16:00', '17:30', '19:00', '19:45'];
/** 'taken' mode: 15:15 is offered until the first booking at it fails with 409 (F21), then it is gone. */
let takenHit = false;
export const mockSlots = (_date: string): BasketSlot[] => TIMES.filter((st) => mockMode() !== 'taken' || st !== '15:15' || !takenHit).map((startTime) => ({ startTime, endTime: startTime, items: [] }));
export const mockCreate = (time: string) => {
  if (mockMode() === 'taken' && time === '15:15' && !takenHit) { takenHit = true; throw new ApiError('Time taken', 409); }
};
/** Mock-only state switch for the web preview: localStorage 'booqi.mock' = today | empty | taken. Default is the frame data. */
export const mockMode = (): string => { try { return (typeof localStorage !== 'undefined' && localStorage.getItem('booqi.mock')) || 'default'; } catch { return 'default'; } };
export const mockBookings = (): Booking[] => {
  const m = mockMode();
  const all = mockBookingList;
  if (m === 'empty') return [];
  if (m === 'today') return [{ ...all[0], date: todayIso(), time: '15:15', endTime: '16:55' }, ...all.slice(1)];
  return all;
};
/** Frame F22: leave in 9 minutes (18 minutes to the start, 9 of travel). */
export const mockEta = (): BookingEta => ({ minutesUntilStart: 18, leaveBy: null, travelMinutes: 9, distanceKm: 1.2 });
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const mockBookingList: Booking[] = [
  { id: 'b0000000-0000-4000-8000-000000000001', serviceId: '0a1f0000-0000-4000-8000-000000000001', salonId: mockSalon.id, salonName: 'Mirvari Beauty Lounge', serviceName: 'Qıvrım kəsim + baxım', staffName: 'Nigar', date: '2026-11-25', time: '15:15', endTime: '16:55', status: 'BOOKED', price: 75, currency: 'AZN', coverUrl: null, address: 'Şərifzadə küç. 14', lateMinutes: null, cancelledBy: null },
  { id: 'b0000000-0000-4000-8000-000000000002', serviceId: '0a1f0000-0000-4000-8000-000000000001', salonId: 'c1d2e3f4-0000-4000-8000-000000000009', salonName: 'Lale Nail Bar', serviceName: 'Gel lak', staffName: null, date: '2026-12-01', time: '12:00', endTime: '13:00', status: 'BOOKED', price: 35, currency: 'AZN', coverUrl: null, address: null, lateMinutes: null, cancelledBy: null },
  { id: 'b0000000-0000-4000-8000-000000000003', serviceId: '0a1f0000-0000-4000-8000-000000000001', salonId: 'c1d2e3f4-0000-4000-8000-000000000010', salonName: 'Brow Studio Nur', serviceName: 'Qaş laminasiyası', staffName: 'Lamiyə', date: '2026-11-08', time: '11:00', endTime: '11:50', status: 'COMPLETED', price: 25, currency: 'AZN', coverUrl: null, address: null, lateMinutes: null, cancelledBy: null },
  { id: 'b0000000-0000-4000-8000-000000000004', serviceId: '0a1f0000-0000-4000-8000-000000000001', salonId: 'c1d2e3f4-0000-4000-8000-000000000011', salonName: 'Barber 28', serviceName: 'Saç kəsimi', staffName: null, date: '2026-11-03', time: '19:00', endTime: '19:45', status: 'CANCELLED', price: 20, currency: 'AZN', coverUrl: null, address: null, lateMinutes: null, cancelledBy: 'CUSTOMER' },
];
