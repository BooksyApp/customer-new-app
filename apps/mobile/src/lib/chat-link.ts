import { router } from 'expo-router';
import { getSession } from './session';

/** "Salona yaz": opens (or creates) the conversation with this salon. Guests sign in first and land in the chat. */
export function openSalonChat(salonId: string) {
  const to = `/account/chat?salon=${encodeURIComponent(salonId)}`;
  router.push((getSession() ? to : `/auth?next=${encodeURIComponent(to)}`) as any);
}
