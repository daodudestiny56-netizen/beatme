import { handleVercelRequest } from "../../apps/referee/src/vercel.js";

export const config = { runtime: "edge" };

export default (request: Request): Promise<Response> => handleVercelRequest(request, "/health");
