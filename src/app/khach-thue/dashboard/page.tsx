'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Home, FileText, AlertCircle, MapPin, Calendar, DollarSign, Phone, Mail, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

type DashboardData = {
  khachThue: {
    hoTen: string;
    trangThai: 'dangThue' | 'daTraPhong' | 'chuaThue';
  };
  hopDongHienTai?: {
    maHopDong?: string;
    ngayBatDau?: string;
    ngayKetThuc?: string;
    tienCoc?: number;
    phong?: {
      maPhong?: string;
      giaThue?: number;
      toaNha?: {
        tenToaNha?: string;
        diaChi?: {
          duong?: string;
          phuong?: string;
        };
      };
    };
  } | null;
  soHoaDonChuaThanhToan: number;
  hoaDonGanNhat?: {
    maHoaDon: string;
    thang: number;
    nam: number;
    tongTien: number;
    trangThai: 'daThanhToan' | 'chuaThanhToan' | 'quaHan' | 'daThanhToanMotPhan';
  } | null;
};

export default function KhachThueDashboardPage() {
  const router = useRouter();
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchDashboardData();
  }, [router]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError('');

      const token = localStorage.getItem('khachThueToken');
      if (!token) {
        router.replace('/dang-nhap');
        return;
      }

      const response = await fetch('/api/auth/khach-thue/me', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 401) {
        localStorage.removeItem('khachThueToken');
        localStorage.removeItem('khachThueData');
        toast.error('Phiên đăng nhập đã hết hạn');
        router.replace('/dang-nhap');
        return;
      }

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Không thể tải thông tin');
      }

      setDashboardData(result.data);
    } catch (fetchError) {
      console.error('Error fetching dashboard data:', fetchError);
      setDashboardData(null);
      setError(fetchError instanceof Error ? fetchError.message : 'Có lỗi xảy ra khi tải dữ liệu');
      toast.error(fetchError instanceof Error ? fetchError.message : 'Có lỗi xảy ra');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-4 py-16 text-center">
          <AlertCircle className="h-14 w-14 text-red-400" />
          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-gray-900">Không thể tải thông tin</h2>
            <p className="max-w-md text-sm text-gray-500">{error}</p>
          </div>
          <Button variant="outline" onClick={fetchDashboardData}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Thử lại
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!dashboardData) {
    return <div className="text-center text-gray-600">Không có dữ liệu</div>;
  }

  const { khachThue, hopDongHienTai, soHoaDonChuaThanhToan, hoaDonGanNhat } = dashboardData;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(amount);
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('vi-VN');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Tổng quan</h1>
        <p className="text-gray-600">Xin chào {khachThue.hoTen}, đây là thông tin của bạn</p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Phòng đang thuê</CardTitle>
            <Home className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{hopDongHienTai?.phong?.maPhong || 'Chưa thuê'}</div>
            {hopDongHienTai?.phong?.toaNha && (
              <p className="text-xs text-muted-foreground">{hopDongHienTai.phong.toaNha.tenToaNha}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Hóa đơn chưa thanh toán</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{soHoaDonChuaThanhToan}</div>
            <p className="text-xs text-muted-foreground">
              {soHoaDonChuaThanhToan > 0 ? 'Cần thanh toán' : 'Đã thanh toán hết'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Trạng thái</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {khachThue.trangThai === 'dangThue' ? (
                <Badge className="bg-green-600">Đang thuê</Badge>
              ) : khachThue.trangThai === 'daTraPhong' ? (
                <Badge variant="secondary">Đã trả phòng</Badge>
              ) : (
                <Badge variant="outline">Chưa thuê</Badge>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {hopDongHienTai && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Home className="h-5 w-5" />
              Thông tin phòng đang thuê
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <h3 className="mb-4 font-semibold">Thông tin phòng</h3>
              <div className="space-y-3">
                <div className="flex items-start gap-2">
                  <Home className="mt-1 h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">Mã phòng</p>
                    <p className="font-medium">{hopDongHienTai.phong?.maPhong}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="mt-1 h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">Tòa nhà</p>
                    <p className="font-medium">{hopDongHienTai.phong?.toaNha?.tenToaNha}</p>
                    <p className="text-sm text-muted-foreground">
                      {hopDongHienTai.phong?.toaNha?.diaChi?.duong}, {hopDongHienTai.phong?.toaNha?.diaChi?.phuong}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <DollarSign className="mt-1 h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">Giá thuê/tháng</p>
                    <p className="font-medium text-green-600">{formatCurrency(hopDongHienTai.phong?.giaThue || 0)}</p>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-4 font-semibold">Thông tin hợp đồng</h3>
              <div className="space-y-3">
                <div className="flex items-start gap-2">
                  <FileText className="mt-1 h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">Mã hợp đồng</p>
                    <p className="font-medium">{hopDongHienTai.maHopDong}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Calendar className="mt-1 h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">Thời gian thuê</p>
                    <p className="font-medium">
                      {hopDongHienTai.ngayBatDau ? formatDate(hopDongHienTai.ngayBatDau) : '--'} - {hopDongHienTai.ngayKetThuc ? formatDate(hopDongHienTai.ngayKetThuc) : '--'}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <DollarSign className="mt-1 h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">Tiền cọc</p>
                    <p className="font-medium text-orange-600">{formatCurrency(hopDongHienTai.tienCoc || 0)}</p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {hoaDonGanNhat && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Hóa đơn gần nhất
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <div>
                <p className="text-sm text-muted-foreground">Mã hóa đơn</p>
                <p className="font-medium">{hoaDonGanNhat.maHoaDon}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Tháng</p>
                <p className="font-medium">{hoaDonGanNhat.thang}/{hoaDonGanNhat.nam}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Tổng tiền</p>
                <p className="font-medium text-green-600">{formatCurrency(hoaDonGanNhat.tongTien)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Trạng thái</p>
                {hoaDonGanNhat.trangThai === 'daThanhToan' ? (
                  <Badge className="bg-green-600">Đã thanh toán</Badge>
                ) : hoaDonGanNhat.trangThai === 'chuaThanhToan' ? (
                  <Badge variant="outline">Chưa thanh toán</Badge>
                ) : hoaDonGanNhat.trangThai === 'quaHan' ? (
                  <Badge variant="destructive">Quá hạn</Badge>
                ) : (
                  <Badge variant="secondary">Thanh toán một phần</Badge>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Thông tin liên hệ</CardTitle>
          <CardDescription>Vui lòng liên hệ quản lý nếu có thắc mắc</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex items-center gap-2">
            <Phone className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm">Hotline: 0123-456-789</span>
          </div>
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm">Email: support@phongtro.com</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
