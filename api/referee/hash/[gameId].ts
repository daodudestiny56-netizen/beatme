import { handleVercelRequest } from "../../../apps/referee/src/vercel.js";

export const config = { runtime: "edge" };

export default (request: Request): Promise<Response> => {
  const match = /^\/api\/referee\/hash\/([^/]+)$/.exec(new URL(request.url).pathname);
  if (!match) return Promise.resolve(new Response("Not found", { status: 404 }));
  return handleVercelRequest(request, `/hash/${match[1]}`);
};
