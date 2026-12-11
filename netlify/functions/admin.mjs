import {createAdminHandler} from "../lib/handler.mjs";
import html from "../lib/admin-shell.mjs";
import publicKey from "../lib/admin-public-key.mjs";
export default async request=>createAdminHandler({publicKey,html})(request);
export const config={path:["/admin","/admin/"]};
