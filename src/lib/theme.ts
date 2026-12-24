import { tones, type Tone } from './types';

const channelName = 'portfolio-theme';

export function subscribeTheme(onTheme: (tone: Tone) => void) {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(channelName);
  channel.onmessage = ({ data }) => {
    if (typeof data === 'string' && Object.hasOwn(tones, data)) onTheme(data as Tone);
  };
  return () => channel.close();
}

export function broadcastTheme(tone: Tone) {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(channelName);
  channel.postMessage(tone);
  channel.close();
}
