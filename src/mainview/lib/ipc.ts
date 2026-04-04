import { Electroview } from "electrobun/view";

const rpc = Electroview.defineRPC({
	handlers: {
		requests: {},
		messages: {},
	},
});

export const electroview = new Electroview({ rpc });
