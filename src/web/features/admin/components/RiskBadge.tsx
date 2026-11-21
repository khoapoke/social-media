import { Activity, AlertTriangle, ShieldCheck } from "lucide-react";
import type { AccountStatus } from "@/shared/types";
import { cn } from "@/shared/lib/cn";
import { Badge } from "@/shared/ui";
import type { RiskLevel } from "../types";

export function RiskBadge({ level, label }: { level: RiskLevel; label: string }) {
  if (level === "HIGH_RISK") {
    return (
      <span className="px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 bg-rose-600 text-white">
        <AlertTriangle className="w-4 h-4" />
        <span>{label}</span>
      </span>
    );
  }
  if (level === "SUSPICIOUS") {
    return (
      <span className="px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 bg-amber-500 text-white">
        <Activity className="w-4 h-4" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 bg-emerald-100 text-emerald-800">
      <ShieldCheck className="w-4 h-4" />
      <span>{label}</span>
    </span>
  );
}

export function AccountStatusBadge({ status, className }: { status: AccountStatus; className?: string }) {
  const tone = status === "ACTIVE" ? "emerald" : status === "SUSPENDED" ? "amber" : "rose";
  return (
    <Badge tone={tone} className={cn("font-bold", className)}>
      {status}
    </Badge>
  );
}
