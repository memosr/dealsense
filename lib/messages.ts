// Yan panel ile içerik betiği arasındaki mesajlar.

export const ADD_MESSAGE = 'dealsense:add';

export type AddResponse =
  | { ok: true; key: string }
  | { ok: false; reason: 'no-consent' | 'unreadable' };
