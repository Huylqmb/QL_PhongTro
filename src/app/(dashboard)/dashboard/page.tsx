'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Building2, 
  DoorOpen, 
  Users, 
  Receipt, 
  AlertTriangle, 
  CircleCheck,
  TrendingUp,
  Calendar,
  Clock
} from 'lucide-react';
import { DashboardActivity, DashboardStats } from '@/types';

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [activities, setActivities] = useState<DashboardActivity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Dashboard';
  }, []);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [statsResponse, activitiesResponse] = await Promise.all([
          fetch('/api/dashboard/stats', { cache: 'no-store' }),
          fetch('/api/dashboard/activities?limit=5', { cache: 'no-store' }),
        ]);

        if (statsResponse.ok) {
          const result = await statsResponse.json();
          if (result.success) {
            setStats(result.data);
          }
        }

        if (activitiesResponse.ok) {
          const result = await activitiesResponse.json();
          if (result.success) {
            setActivities(result.data);
          }
        }
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(amount);
  };

  const formatDateTime = (value: string) => {
    return new Intl.DateTimeFormat('vi-VN', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(value));
  };

  const getActivityIcon = (activity: DashboardActivity) => {
    if (activity.type === 'payment_success') {
      return <Receipt className="h-3.5 w-3.5 text-green-600" />;
    }

    if (activity.type === 'issue_completed') {
      return <CircleCheck className="h-3.5 w-3.5 text-green-600" />;
    }

    if (activity.type === 'issue_reported') {
      return <AlertTriangle className="h-3.5 w-3.5 text-orange-600" />;
    }

    return <Users className="h-3.5 w-3.5 text-blue-600" />;
  };

  const getActivityDotClass = (activity: DashboardActivity) => {
    switch (activity.statusType) {
      case 'success':
        return 'bg-green-500';
      case 'danger':
        return 'bg-red-500';
      case 'warning':
        return 'bg-orange-500';
      default:
        return 'bg-blue-500';
    }
  };

  const getActivityBadgeClass = (activity: DashboardActivity) => {
    switch (activity.statusType) {
      case 'success':
        return 'border-green-200 bg-green-50 text-green-700 hover:bg-green-50';
      case 'danger':
        return 'border-red-200 bg-red-50 text-red-700 hover:bg-red-50';
      case 'warning':
        return 'border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-50';
      default:
        return 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-50';
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="pb-2">
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
              </CardHeader>
              <CardContent>
                <div className="h-8 bg-gray-200 rounded w-1/2 mb-2"></div>
                <div className="h-3 bg-gray-200 rounded w-full"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (!stats) return null;

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl md:text-2xl lg:text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-xs md:text-sm text-gray-600">Tổng quan hệ thống quản lý phòng trọ</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 md:gap-4 lg:gap-6">
        <Card className="p-2 md:p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] md:text-xs font-medium text-gray-600">Tổng phòng</p>
              <p className="text-base md:text-2xl font-bold">{stats.tongSoPhong}</p>
              <p className="text-[8px] md:text-xs text-gray-500">
                {stats.phongDangThue} đang thuê
              </p>
            </div>
            <Building2 className="h-3 w-3 md:h-4 md:w-4 text-gray-500" />
          </div>
        </Card>

        <Card className="p-2 md:p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] md:text-xs font-medium text-gray-600">Phòng trống</p>
              <p className="text-base md:text-2xl font-bold text-green-600">{stats.phongTrong}</p>
              <p className="text-[8px] md:text-xs text-gray-500">
                {stats.tongSoPhong > 0 ? ((stats.phongTrong / stats.tongSoPhong) * 100).toFixed(1) : '0.0'}% tổng
              </p>
            </div>
            <DoorOpen className="h-3 w-3 md:h-4 md:w-4 text-green-600" />
          </div>
        </Card>

        <Card className="p-2 md:p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] md:text-xs font-medium text-gray-600">Doanh thu</p>
              <p className="text-base md:text-2xl font-bold">{formatCurrency(stats.doanhThuThang)}</p>
              <p className="text-[8px] md:text-xs text-gray-500">
                Theo dữ liệu thanh toán thực tế
              </p>
            </div>
            <TrendingUp className="h-3 w-3 md:h-4 md:w-4 text-green-600" />
          </div>
        </Card>

        <Card className="p-2 md:p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] md:text-xs font-medium text-gray-600">Sự cố</p>
              <p className="text-base md:text-2xl font-bold text-red-600">{stats.suCoCanXuLy}</p>
              <p className="text-[8px] md:text-xs text-gray-500">
                Cần xử lý
              </p>
            </div>
            <AlertTriangle className="h-3 w-3 md:h-4 md:w-4 text-red-600" />
          </div>
        </Card>
      </div>

      {/* Secondary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-6">
        <Card className="p-3 md:p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs md:text-sm font-medium text-gray-600">Hóa đơn sắp đến hạn</p>
              <p className="text-lg md:text-2xl font-bold text-orange-600">{stats.hoaDonSapDenHan}</p>
              <p className="text-[8px] md:text-xs text-gray-500">
                Cần theo dõi
              </p>
            </div>
            <Calendar className="h-4 w-4 text-orange-600" />
          </div>
        </Card>

        <Card className="p-3 md:p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs md:text-sm font-medium text-gray-600">Hợp đồng sắp hết hạn</p>
              <p className="text-lg md:text-2xl font-bold text-yellow-600">{stats.hopDongSapHetHan}</p>
              <p className="text-[8px] md:text-xs text-gray-500">
                Cần gia hạn
              </p>
            </div>
            <Clock className="h-4 w-4 text-yellow-600" />
          </div>
        </Card>

        <Card className="p-3 md:p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs md:text-sm font-medium text-gray-600">Doanh thu năm</p>
              <p className="text-lg md:text-2xl font-bold">{formatCurrency(stats.doanhThuNam)}</p>
              <p className="text-[8px] md:text-xs text-gray-500">
                Tổng doanh thu
              </p>
            </div>
            <TrendingUp className="h-4 w-4 text-green-600" />
          </div>
        </Card>
      </div>

      {/* Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base md:text-lg">Hoạt động gần đây</CardTitle>
            <CardDescription className="text-xs md:text-sm">
              Các hoạt động mới nhất theo đúng phạm vi dữ liệu bạn được xem
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {activities.length === 0 ? (
              <div className="rounded-lg border border-dashed border-gray-200 px-4 py-6 text-center">
                <p className="text-sm font-medium text-gray-700">Chưa có hoạt động nào</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Hoạt động mới sẽ hiển thị tự động khi hệ thống phát sinh dữ liệu thực.
                </p>
              </div>
            ) : (
              activities.map((activity) => (
                <div key={activity.id} className="flex items-start space-x-3">
                  <div className={`mt-1 h-2 w-2 rounded-full flex-shrink-0 ${getActivityDotClass(activity)}`}></div>
                  <div className="mt-0.5 flex-shrink-0">
                    {getActivityIcon(activity)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs md:text-sm font-medium truncate">{activity.title}</p>
                    <p className="text-[10px] md:text-xs text-muted-foreground truncate">{activity.description}</p>
                    <p className="mt-1 text-[10px] md:text-xs text-gray-400">{formatDateTime(activity.createdAt)}</p>
                  </div>
                  <Badge variant="outline" className={`text-[10px] md:text-xs ${getActivityBadgeClass(activity)}`}>
                    {activity.statusLabel}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base md:text-lg">Thống kê phòng</CardTitle>
            <CardDescription className="text-xs md:text-sm">
              Tình trạng sử dụng phòng
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-2.5 h-2.5 bg-green-500 rounded-full"></div>
                  <span className="text-xs md:text-sm">Phòng trống</span>
                </div>
                <span className="text-xs md:text-sm font-medium">{stats.phongTrong}</span>
              </div>
              
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-2.5 h-2.5 bg-blue-500 rounded-full"></div>
                  <span className="text-xs md:text-sm">Đang thuê</span>
                </div>
                <span className="text-xs md:text-sm font-medium">{stats.phongDangThue}</span>
              </div>
              
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-2.5 h-2.5 bg-yellow-500 rounded-full"></div>
                  <span className="text-xs md:text-sm">Bảo trì</span>
                </div>
                <span className="text-xs md:text-sm font-medium">{stats.phongBaoTri}</span>
              </div>
              
              <div className="pt-2 border-t">
                <div className="flex items-center justify-between">
                  <span className="text-xs md:text-sm font-medium">Tổng cộng</span>
                  <span className="text-xs md:text-sm font-medium">{stats.tongSoPhong}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
