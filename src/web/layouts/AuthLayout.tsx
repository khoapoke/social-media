import { Outlet } from "react-router-dom";

/** Shell nền tối căn giữa dành cho màn hình Đăng nhập & Đăng ký */
export function AuthLayout() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-2xl border border-slate-100 p-8">
        <Outlet />
      </div>
    </div>
  );
}
