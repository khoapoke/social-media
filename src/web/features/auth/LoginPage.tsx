import { LogIn, Network, ShieldCheck, Sparkles, UserCheck } from "lucide-react";
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../app/AuthContext";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(identifier, password);
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (id: string, pass: string) => {
    setIdentifier(id);
    setPassword(pass);
    setError(null);
    setSubmitting(true);
    try {
      await login(id, pass);
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-2xl border border-slate-100 p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-md">
            <Network className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Weylume</h1>
            <p className="text-xs text-slate-500">
              Mạng xã hội Đồ thị Neo4j & Phân tích Dữ liệu lớn PySpark
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Email hoặc Username
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="minhan hoặc admin@weylume.local"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Mật khẩu
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{submitting ? "Đang đăng nhập..." : "Đăng nhập"}</span>
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
            Đăng nhập nhanh (Demo Đồ án)
          </div>
          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => quickLogin("minhan", "User@123456")}
              className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 hover:bg-indigo-50 hover:border-indigo-300 text-left text-xs transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 font-medium text-slate-800">
                <UserCheck className="w-4 h-4 text-indigo-600" />
                Nguyễn Minh An (@minhan)
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 font-semibold">
                User • Gợi ý bậc 2 + ML
              </span>
            </button>

            <button
              type="button"
              onClick={() => quickLogin("newbie_an", "User@123456")}
              className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 hover:bg-emerald-50 hover:border-emerald-300 text-left text-xs transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 font-medium text-slate-800">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                Nguyễn Thành Tân (@newbie_an)
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">
                User • Cold-Start (0 bạn)
              </span>
            </button>

            <button
              type="button"
              onClick={() => quickLogin("admin@weylume.local", "Admin@123456")}
              className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 hover:bg-rose-50 hover:border-rose-300 text-left text-xs transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 font-medium text-slate-800">
                <ShieldCheck className="w-4 h-4 text-rose-600" />
                Quản trị viên (admin@weylume.local)
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-semibold">
                ADMIN • Anomaly & Simulator
              </span>
            </button>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          Chưa có tài khoản?{" "}
          <Link to="/register" className="text-indigo-600 font-semibold hover:underline">
            Đăng ký tài khoản mới
          </Link>
        </p>
      </div>
    </div>
  );
}
