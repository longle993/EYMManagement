import {
  ArrowLeft,
  Check,
  Download,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Upload,
  X,
  type LucideIcon,
} from "lucide-react";
import type { ButtonVariant } from "@/components/ui/button";

export const actionPresets = {
  create: { label: "Thêm mới", variant: "primary", icon: Plus },
  edit: { label: "Sửa", variant: "outline", icon: Pencil },
  delete: { label: "Xóa", variant: "destructive", icon: Trash2 },
  save: { label: "Lưu", variant: "primary", icon: Save },
  cancel: { label: "Hủy", variant: "outline", icon: X },
  search: { label: "Tìm kiếm", variant: "primary", icon: Search },
  import: { label: "Nhập Excel", variant: "outline", icon: Upload },
  export: { label: "Xuất Excel", variant: "outline", icon: Download },
  refresh: { label: "Làm mới", variant: "ghost", icon: RefreshCw },
  view: { label: "Xem", variant: "ghost", icon: Eye },
  update: { label: "Cập nhật", variant: "primary", icon: Check },
  back: { label: "Quay lại", variant: "ghost", icon: ArrowLeft },
} satisfies Record<
  string,
  { label: string; variant: ButtonVariant; icon: LucideIcon }
>;

export type Action = keyof typeof actionPresets;
export type ActionDisplay = "label" | "icon" | "icon-label" | "responsive";
