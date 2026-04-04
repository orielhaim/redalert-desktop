import { Electroview } from 'electrobun/view';

const rpc = Electroview.defineRPC({
  handlers: {
    requests: {},
    messages: {
      syncState: ({ state }) => {
        window.dispatchEvent(new CustomEvent('redalert:state', { detail: state }));
      },
    },
  },
});

export const electroview = new Electroview({ rpc });
