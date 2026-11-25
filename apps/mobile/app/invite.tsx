import { Redirect } from 'expo-router';

/** booqi://invite?ref=CODE and https://getbooqi.tech/invite?ref=CODE land here; the code is stored by useRefLinks, the user goes home (sign-up prefills it). */
export default function InviteLink() { return <Redirect href="/" />; }
