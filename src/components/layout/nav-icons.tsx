import type { ReactNode } from "react";
import {
  ApartmentOutlined,
  AppstoreOutlined,
  ContactsOutlined,
  FileDoneOutlined,
  FunnelPlotOutlined,
  LineChartOutlined,
  ShopOutlined,
  ShoppingCartOutlined,
  ShoppingOutlined,
  ToolOutlined,
  AuditOutlined,
  BarChartOutlined,
  CheckSquareOutlined,
  DashboardOutlined,
  FileTextOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  TeamOutlined,
  RobotOutlined,
  ThunderboltOutlined,
  ScheduleOutlined,
  UserOutlined,
} from "@ant-design/icons";
import type { Section } from "@/lib/auth/roles";

const ICONS: Record<Section, ReactNode> = {
  dashboard: <DashboardOutlined />,
  users: <TeamOutlined />,
  roles: <SafetyCertificateOutlined />,
  analytics: <BarChartOutlined />,
  team: <ApartmentOutlined />,
  tasks: <CheckSquareOutlined />,
  approvals: <SafetyCertificateOutlined />,
  customers: <ContactsOutlined />,
  pipeline: <FunnelPlotOutlined />,
  sales: <LineChartOutlined />,
  catalog: <AppstoreOutlined />,
  quotes: <FileDoneOutlined />,
  orders: <ShoppingCartOutlined />,
  suppliers: <ShopOutlined />,
  purchases: <ShoppingOutlined />,
  production: <ToolOutlined />,
  documents: <FileTextOutlined />,
  ai: <ThunderboltOutlined />,
  "command-center": <RobotOutlined />,
  "ai-tasks": <ScheduleOutlined />,
  audit: <AuditOutlined />,
  settings: <SettingOutlined />,
  profile: <UserOutlined />,
};

export function NavIcon({ section }: { section: Section }) {
  return (
    <span aria-hidden="true" className="text-base leading-none">
      {ICONS[section]}
    </span>
  );
}

export { initials } from "@/lib/initials";
