import { LogIn } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { getErrorMessage } from "@/shared/api";
import { homePathFor, ROUTES } from "@/shared/config/routes";
import { Alert, BrandLogo, Button, Field, Input } from "@/shared/ui";
import { useAuth } from "../AuthProvider";
import { QuickLoginPanel } from "../components/QuickLoginPanel";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const signIn = async (id: string, pass: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const user = await login({ identifier: id, password: pass });
      // Quay lại trang đang xem trước khi bị đá ra login, nếu không thì về trang chủ theo vai trò
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from ?? homePathFor(user.role), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Đăng nhập thất bại"));
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void signIn(identifier, password);
  };

  const handleQuickLogin = (id: string, pass: string) => {
    setIdentifier(id);
    setPassword(pass);
    void signIn(id, pass);
  };

  return (
    <>
      <div className="mb-6">
        <BrandLogo size="lg" subtitle="Mạng xã hội Đồ thị Neo4j & Phân tích Dữ liệu lớn PySpark" />
      </div>

      {error && (
        <Alert tone="error" className="mb-4">
          {error}
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Email hoặc Username">
          <Input
            type="text"
            required
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="minhan hoặc admin@T-SocialMK.local"
          />
        </Field>

        <Field label="Mật khẩu">
          <Input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
        </Field>

        <Button type="submit" size="lg" fullWidth disabled={submitting} icon={<LogIn className="w-4 h-4" />}>
          {submitting ? "Đang đăng nhập..." : "Đăng nhập"}
        </Button>
      </form>

      <QuickLoginPanel disabled={submitting} onSelect={handleQuickLogin} />

      <p className="mt-6 text-center text-xs text-slate-500">
        Chưa có tài khoản?{" "}
        <Link to={ROUTES.register} className="text-indigo-600 font-semibold hover:underline">
          Đăng ký tài khoản mới
        </Link>
      </p>
    </>
  );
}
