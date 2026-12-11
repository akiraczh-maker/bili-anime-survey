import {createAdminHandler} from "../lib/handler.mjs";
import html from "../lib/admin-shell.mjs";
export default async request=>createAdminHandler({password:Netlify.env.get("ADMIN_PASSWORD"),html})(request);
export const config={path:["/admin","/admin/"]};
