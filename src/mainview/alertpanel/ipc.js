import { Electroview } from 'electrobun/view';

const rpc = Electroview.defineRPC({
  handlers: {
    requests: {},
    messages: {
      syncState: ({ state }) => {
        window.dispatchEvent(new CustomEvent('redalert:state', { detail: state }));
      },
      playAlertSound: ({ url, slot }) => {
        window.dispatchEvent(new CustomEvent('redalert:play-sound', { detail: { url, slot } }));
      },
      stopAlertSound: () => {
        window.dispatchEvent(new CustomEvent('redalert:stop-sound'));
      },
    },
  },
});

export const electroview = new Electroview({ rpc });
