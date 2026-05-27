'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Briefcase,
  Calendar,
  CreditCard,
  Home,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  User,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

type GioiTinh = 'nam' | 'nu' | 'khac' | string;
type TrangThaiKhachThue = 'dangThue' | 'daTraPhong' | 'chuaThue' | string;

type HopDongHienTai = {
  maHopDong?: string;
  ngayBatDau?: string;
  ngayKetThuc?: string;
  phong?: {
    maPhong?: string;
    giaThue?: number;
    toaNha?: {
      tenToaNha?: string;
    };
  };
};

type KhachThue = {
  hoTen?: string;
  soDienThoai?: string;
  email?: string;
  cccd?: string;
  ngaySinh?: string;
  gioiTinh?: GioiTinh;
  queQuan?: string;
  ngheNghiep?: string;
  trangThai?: TrangThaiKhachThue;
};

type KhachThueMeResponse = {
  success?: boolean;
  data?: {
    khachThue?: KhachThue;
    hopDongHienTai?: HopDongHienTai | null;
  } & KhachThue;
  message?: string;
};

const formatDate = (date?: string) => {
  if (!date) return '--';

  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return '--';

  return parsedDate.toLocaleDateString('vi-VN');
};

const formatCurrency = (amount?: number) => {
  if (typeof amount !== 'number') return '--';

  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(amount);
};

const getGenderLabel = (gender?: GioiTinh) => {
  switch (gender) {
    case 'nam':
      return 'Nam';
    case 'nu':
      return 'Nữ';
    case 'khac':
      return 'Khác';
    default:
      return gender || '--';
  }
};

const getTrangThaiBadge = (status?: TrangThaiKhachThue) => {
  switch (status) {
    case 'dangThue':
      return <Badge className="bg-green-600 hover:bg-green-600">Đang thuê</Badge>;
    case 'daTraPhong':
      return (
        <Badge variant="secondary" className="bg-gray-100 text-gray-700 hover:bg-gray-100">
          Đã trả phòng
        </Badge>
      );
    case 'chuaThue':
      return (
        <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">
          Chưa thuê
        </Badge>
      );
    default:
      return <Badge variant="outline">{status || 'Chưa cập nhật'}</Badge>;
  }
};

const getDisplayValue = (value?: string) => {
  if (!value || !value.trim()) return '--';
  return value;
};

export default function KhachThueThongTinPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<KhachThue | null>(null);
  const [hopDongHienTai, setHopDongHienTai] = useState<HopDongHienTai | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('khachThueToken');

    if (!token) {
      router.replace('/dang-nhap');
      return;
    }

    fetchProfile(token);
  }, [router]);

  const fetchProfile = async (token: string, isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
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

      const result: KhachThueMeResponse = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(result.message || 'Không thể tải thông tin cá nhân');
      }

      const data = result.data;
      if (!data) {
        setProfile(null);
        setHopDongHienTai(null);
        return;
      }

      const khachThue = data.khachThue ?? data;
      setProfile(khachThue);
      setHopDongHienTai(data.hopDongHienTai ?? null);

      if (isRefresh) {
        localStorage.setItem('khachThueData', JSON.stringify(khachThue));
        toast.success('Đã làm mới dữ liệu');
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
      setProfile(null);
      setHopDongHienTai(null);
      toast.error(error instanceof Error ? error.message : 'Có lỗi xảy ra khi tải dữ liệu');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = async () => {
    const token = localStorage.getItem('khachThueToken');

    if (!token) {
      router.replace('/dang-nhap');
      return;
    }

    await fetchProfile(token, true);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <div className="h-9 w-56 animate-pulse rounded-md bg-gray-200" />
          <div className="mt-3 h-5 w-full max-w-2xl animate-pulse rounded-md bg-gray-100" />
        </div>

        <Card>
          <CardContent className="p-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="space-y-3">
                <div className="h-8 w-48 animate-pulse rounded bg-gray-200" />
                <div className="h-5 w-40 animate-pulse rounded bg-gray-100" />
                <div className="h-5 w-52 animate-pulse rounded bg-gray-100" />
              </div>
              <div className="h-8 w-28 animate-pulse rounded-full bg-gray-100" />
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {[1, 2].map((item) => (
            <Card key={item}>
              <CardHeader className="space-y-3">
                <div className="h-6 w-48 animate-pulse rounded bg-gray-200" />
                <div className="h-4 w-full max-w-sm animate-pulse rounded bg-gray-100" />
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[1, 2, 3, 4].map((child) => (
                  <div key={child} className="rounded-lg bg-gray-50 p-4">
                    <div className="h-4 w-24 animate-pulse rounded bg-gray-100" />
                    <div className="mt-3 h-5 w-32 animate-pulse rounded bg-gray-200" />
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Thông tin cá nhân</h1>
          <p className="text-gray-600">Xem và theo dõi hồ sơ khách thuê của bạn tại đây.</p>
        </div>

        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <User className="mb-4 h-14 w-14 text-gray-300" />
            <h2 className="text-xl font-semibold text-gray-900">Không tải được thông tin cá nhân</h2>
            <p className="mt-2 max-w-md text-sm text-gray-500">
              Dữ liệu hồ sơ hiện chưa sẵn sàng hoặc đã xảy ra lỗi trong quá trình tải.
            </p>
            <Button className="mt-6" onClick={handleRefresh} disabled={refreshing}>
              <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              Làm mới dữ liệu
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Thông tin cá nhân</h1>
          <p className="text-gray-600">
            Quản lý hồ sơ cá nhân và xem nhanh thông tin thuê trọ hiện tại của bạn.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button variant="outline" onClick={handleRefresh} disabled={refreshing}>
            <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            Làm mới dữ liệu
          </Button>
          <Button disabled>
            <User className="mr-2 h-4 w-4" />
            Chỉnh sửa
          </Button>
        </div>
      </div>

      <Card className="border-blue-100 bg-gradient-to-r from-blue-50 via-white to-white">
        <CardContent className="p-6">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="space-y-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-white shadow-sm">
                <User className="h-7 w-7" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-gray-900">{getDisplayValue(profile.hoTen)}</h2>
                <p className="mt-1 text-sm text-gray-600">Hồ sơ khách thuê đang hoạt động trên hệ thống</p>
              </div>
              <div className="flex flex-col gap-2 text-sm text-gray-600 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-blue-600" />
                  <span>{getDisplayValue(profile.soDienThoai)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-blue-600" />
                  <span>{getDisplayValue(profile.email)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-start gap-3 md:items-end">
              {getTrangThaiBadge(profile.trangThai)}
              <p className="text-sm text-gray-500">Tính năng chỉnh sửa hồ sơ sẽ sớm được cập nhật.</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Thông tin cá nhân cơ bản
            </CardTitle>
            <CardDescription>Các thông tin nhận diện và hồ sơ cơ bản của khách thuê.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg bg-gray-50 p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <User className="h-4 w-4" />
                <span>Họ tên</span>
              </div>
              <p className="mt-3 font-semibold text-gray-900">{getDisplayValue(profile.hoTen)}</p>
            </div>

            <div className="rounded-lg bg-gray-50 p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span>Ngày sinh</span>
              </div>
              <p className="mt-3 font-semibold text-gray-900">{formatDate(profile.ngaySinh)}</p>
            </div>

            <div className="rounded-lg bg-gray-50 p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <ShieldCheck className="h-4 w-4" />
                <span>Giới tính</span>
              </div>
              <p className="mt-3 font-semibold text-gray-900">{getGenderLabel(profile.gioiTinh)}</p>
            </div>

            <div className="rounded-lg bg-gray-50 p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <CreditCard className="h-4 w-4" />
                <span>CCCD</span>
              </div>
              <p className="mt-3 font-semibold text-gray-900">{getDisplayValue(profile.cccd)}</p>
            </div>

            <div className="rounded-lg bg-gray-50 p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <MapPin className="h-4 w-4" />
                <span>Quê quán</span>
              </div>
              <p className="mt-3 font-semibold text-gray-900">{getDisplayValue(profile.queQuan)}</p>
            </div>

            <div className="rounded-lg bg-gray-50 p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Briefcase className="h-4 w-4" />
                <span>Nghề nghiệp</span>
              </div>
              <p className="mt-3 font-semibold text-gray-900">{getDisplayValue(profile.ngheNghiep)}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Phone className="h-5 w-5" />
              Thông tin liên hệ
            </CardTitle>
            <CardDescription>Thông tin dùng để liên hệ và nhận thông báo từ quản lý.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg bg-gray-50 p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Phone className="h-4 w-4" />
                <span>Số điện thoại</span>
              </div>
              <p className="mt-3 font-semibold text-gray-900">{getDisplayValue(profile.soDienThoai)}</p>
            </div>

            <div className="rounded-lg bg-gray-50 p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Mail className="h-4 w-4" />
                <span>Email</span>
              </div>
              <p className="mt-3 font-semibold text-gray-900">{getDisplayValue(profile.email)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {hopDongHienTai && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Home className="h-5 w-5" />
              Thông tin thuê trọ hiện tại
            </CardTitle>
            <CardDescription>Chi tiết phòng đang thuê và hợp đồng hiện còn hiệu lực.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <div className="rounded-lg bg-gray-50 p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Home className="h-4 w-4" />
                <span>Mã phòng</span>
              </div>
              <p className="mt-3 font-semibold text-gray-900">
                {getDisplayValue(hopDongHienTai.phong?.maPhong)}
              </p>
            </div>

            <div className="rounded-lg bg-gray-50 p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <MapPin className="h-4 w-4" />
                <span>Tòa nhà</span>
              </div>
              <p className="mt-3 font-semibold text-gray-900">
                {getDisplayValue(hopDongHienTai.phong?.toaNha?.tenToaNha)}
              </p>
            </div>

            <div className="rounded-lg bg-gray-50 p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <CreditCard className="h-4 w-4" />
                <span>Mã hợp đồng</span>
              </div>
              <p className="mt-3 font-semibold text-gray-900">
                {getDisplayValue(hopDongHienTai.maHopDong)}
              </p>
            </div>

            <div className="rounded-lg bg-gray-50 p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Home className="h-4 w-4" />
                <span>Giá thuê</span>
              </div>
              <p className="mt-3 font-semibold text-green-600">
                {formatCurrency(hopDongHienTai.phong?.giaThue)}
              </p>
            </div>

            <div className="rounded-lg bg-gray-50 p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span>Ngày bắt đầu</span>
              </div>
              <p className="mt-3 font-semibold text-gray-900">
                {formatDate(hopDongHienTai.ngayBatDau)}
              </p>
            </div>

            <div className="rounded-lg bg-gray-50 p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span>Ngày kết thúc</span>
              </div>
              <p className="mt-3 font-semibold text-gray-900">
                {formatDate(hopDongHienTai.ngayKetThuc)}
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
