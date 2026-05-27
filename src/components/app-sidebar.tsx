"use client"

import * as React from "react"
import { useSession } from "next-auth/react"
import {
  Building2,
  DoorOpen,
  Users,
  FileText,
  Receipt,
  CreditCard,
  AlertTriangle,
  Bell,
  Settings,
  Shield,
  Building,
  Globe,
  BarChart3,
  Activity,
} from "lucide-react"

import { NavMain } from "@/components/nav-main"
import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from "@/components/ui/sidebar"

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { data: session } = useSession()
  const role = session?.user?.role

  const navMain = React.useMemo(() => {
    if (role === "admin") {
      return [
        {
          title: "Quản trị hệ thống",
          url: "#",
          icon: Shield,
          isActive: true,
          items: [
            { title: "Dashboard", url: "/dashboard" },
            { title: "Danh sách tòa nhà", url: "/dashboard/toa-nha" },
            { title: "Quản lý tài khoản", url: "/dashboard/quan-ly-tai-khoan" },
          ],
        },
      ]
    }

    return [
      {
        title: "Quản lý cơ bản",
        url: "#",
        icon: Building,
        isActive: true,
        items: [
          { title: "Tòa nhà", url: "/dashboard/toa-nha" },
          { title: "Phòng", url: "/dashboard/phong" },
          { title: "Khách thuê", url: "/dashboard/khach-thue" },
        ],
      },
      {
        title: "Tài chính",
        url: "#",
        icon: Receipt,
        items: [
          { title: "Hợp đồng", url: "/dashboard/hop-dong" },
          { title: "Hóa đơn", url: "/dashboard/hoa-don" },
          { title: "Thanh toán", url: "/dashboard/thanh-toan" },
        ],
      },
      {
        title: "Vận hành",
        url: "#",
        icon: AlertTriangle,
        items: [
          { title: "Sự cố", url: "/dashboard/su-co" },
          { title: "Thông báo", url: "/dashboard/thong-bao" },
          { title: "Xem web", url: "/dashboard/xem-web" },
        ],
      },
      {
        title: "Cài đặt",
        url: "#",
        icon: Settings,
        items: [
          { title: "Hồ sơ", url: "/dashboard/ho-so" },
          { title: "Cài đặt", url: "/dashboard/cai-dat" },
        ],
      },
    ]
  }, [role])

  const userData = React.useMemo(
    () => ({
      name: session?.user?.name || "User",
      email: session?.user?.email || "user@example.com",
      avatar: session?.user?.avatar || "/avatars/default.jpg",
    }),
    [session]
  )

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <a href="/dashboard">
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                  <Building2 className="size-4" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">Phòng trọ</span>
                  <span className="truncate text-xs">
                    {role === "admin" ? "Quản trị hệ thống" : "Quản lý vận hành"}
                  </span>
                </div>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navMain} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={userData} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
