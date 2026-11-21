import { ShieldCheck, Sparkles, UserCheck, type LucideIcon } from "lucide-react";

interface DemoAccount {
  identifier: string;
  password: string;
  name: string;
  tag: string;
  Icon: LucideIcon;
  // Class Tailwind phải viết đầy đủ (không ghép chuỗi động) để Tailwind quét được
  hoverClass: string;
  iconClass: string;
  tagClass: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    identifier: "minhan",
    password: "User@123456",
    name: "Nguyễn Minh An (@minhan)",
    tag: "User • Gợi ý bậc 2 + ML",
    Icon: UserCheck,
    hoverClass: "hover:bg-indigo-50 hover:border-indigo-300",
    iconClass: "text-indigo-600",
    tagClass: "bg-indigo-100 text-indigo-700",
  },
  {
    identifier: "newbie_an",
    password: "User@123456",
    name: "Nguyễn Thành Tân (@newbie_an)",
    tag: "User • Cold-Start (0 bạn)",
    Icon: Sparkles,
    hoverClass: "hover:bg-emerald-50 hover:border-emerald-300",
    iconClass: "text-emerald-600",
    tagClass: "bg-emerald-100 text-emerald-700",
  },
  {
    identifier: "admin@weylume.local",
    password: "Admin@123456",
    name: "Quản trị viên (admin@weylume.local)",
    tag: "ADMIN • Dashboard quản trị",
    Icon: ShieldCheck,
    hoverClass: "hover:bg-rose-50 hover:border-rose-300",
    iconClass: "text-rose-600",
    tagClass: "bg-rose-100 text-rose-700",
  },
];

interface QuickLoginPanelProps {
  disabled?: boolean;
  onSelect: (identifier: string, password: string) => void;
}

/** Đăng nhập nhanh các tài khoản seed (phục vụ demo đồ án) */
export function QuickLoginPanel({ disabled, onSelect }: QuickLoginPanelProps) {
  return (
    <div className="mt-6 pt-5 border-t border-slate-200">
      <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
        Đăng nhập nhanh (Demo Đồ án)
      </div>
      <div className="grid grid-cols-1 gap-2">
        {DEMO_ACCOUNTS.map(({ Icon, ...acc }) => (
          <button
            key={acc.identifier}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(acc.identifier, acc.password)}
            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 text-left text-xs transition-colors cursor-pointer disabled:opacity-50 ${acc.hoverClass}`}
          >
            <span className="flex items-center gap-2 font-medium text-slate-800">
              <Icon className={`w-4 h-4 ${acc.iconClass}`} />
              {acc.name}
            </span>
            <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${acc.tagClass}`}>
              {acc.tag}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
