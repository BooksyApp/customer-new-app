/** `app` audience sent to /api/public/auth/* (role isolation). Defined once; the backend accepts these names. */
export const APP_AUDIENCE = {
  WEB_CUSTOMER: 'WEB_CUSTOMER',
  ANDROID_CUSTOMER: 'ANDROID_CUSTOMER',
  IOS_CUSTOMER: 'IOS_CUSTOMER',
} as const;

export type AppAudience = (typeof APP_AUDIENCE)[keyof typeof APP_AUDIENCE];
