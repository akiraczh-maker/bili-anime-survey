import React from "react";
import {createRoot} from "react-dom/client";
import Survey from "./survey";
import AdminDashboard from "./admin/dashboard";
import "./globals.css";
import "./admin/admin.css";
const admin=location.pathname.startsWith("/admin");
if(admin) document.title="问卷数据后台";
createRoot(document.getElementById("root")!).render(admin
  ? <AdminDashboard displayName="项目管理员"/>
  : <Survey endpoint="/api/responses" homeHref="/"/>);
