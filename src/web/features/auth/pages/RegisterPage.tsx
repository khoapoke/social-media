import { UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getErrorMessage } from "@/shared/api";
import { homePathFor, ROUTES } from "@/shared/config/routes";
import { Alert, BrandLogo, Button, Field, Input } from "@/shared/ui";
import { useAuth } from "../AuthProvider";
import type { RegisterInput } from "../types";

const EMPTY_FORM: RegisterInput = { displayName: "", username: "", email: "", password: "" };

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState<RegisterInput>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const update = (key: keyof RegisterInput) => (e: { target: { value: string } }) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await register(form);
      navigate(homePathFor(user.role), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Đăng ký thất bại"));
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="mb-6">
        <BrandLogo size="lg" title="Đăng ký T-SocialMK" subtitle="Khởi tạo nút người dùng mới trên đồ thị Neo4j" />
      </div>

      {error && (
        <Alert tone="error" className="mb-4">
          {error}
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Tên hiển thị (Tiếng Việt)">
          <Input
            type="text"
            required
            minLength={2}
            value={form.displayName}
            onChange={update("displayName")}
            placeholder="Nguyễn Văn A"
          />
        </Field>

        <Field label="Username (chữ, số, _)">
          <Input
            type="text"
            required
            minLength={3}
            autoComplete="username"
            value={form.username}
            onChange={update("username")}
            placeholder="nguyenvana_01"
          />
        </Field>

        <Field label="Email">
          <Input
            type="email"
            required
            autoComplete="email"
            value={form.email}
            onChange={update("email")}
            placeholder="vana@T-SocialMK.local"
          />
        </Field>

        <Field label="Mật khẩu (tối thiểu 8 ký tự)">
          <Input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={form.password}
            onChange={update("password")}
            placeholder="••••••••"
          />
        </Field>

        <Button type="submit" size="lg" fullWidth disabled={submitting} icon={<UserPlus className="w-4 h-4" />}>
          {submitting ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
        </Button>
      </form>

      <p className="mt-6 text-center text-xs text-slate-500">
        Đã có tài khoản?{" "}
        <Link to={ROUTES.login} className="text-indigo-600 font-semibold hover:underline">
          Đăng nhập ngay
        </Link>
      </p>
    </>
  );
}
