'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  FileText,
  Receipt,
  Wallet,
  Zap,
  Droplets,
  Home,
  StickyNote,
  AlertCircle,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

type TrangThaiHoaDon = 'chuaThanhToan' | 'daThanhToanMotPhan' | 'daThanhToan' | 'quaHan';

type PhiDichVu = {
  ten: string;
  gia: number;
};

type HoaDon = {
  _id?: string;
  maHoaDon: string;
  thang: number;
  nam: number;
  tienPhong: number;
  tienDien: number;
  soDien: number;
  chiSoDienBanDau: number;
  chiSoDienCuoiKy: number;
  tienNuoc: number;
  soNuoc: number;
  chiSoNuocBanDau: number;
  chiSoNuocCuoiKy: number;
  phiDichVu?: PhiDichVu[];
  tongTien: number;
  daThanhToan: number;
  conLai: number;
  trangThai: TrangThaiHoaDon;
  hanThanhToan: string;
  ghiChu?: string;
  ngayTao: string;
};

type HoaDonApiResponse = {
  success?: boolean;
  data?: HoaDon[];
  message?: string;
};

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(amount || 0);
};

const formatDate = (date: string) => {
  if (!date) return '--';

  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return '--';

  return parsedDate.toLocaleDateString('vi-VN');
};

const getStatusBadge = (status: TrangThaiHoaDon) => {
  switch (status) {
    case 'daThanhToan':
      return <Badge className="bg-green-600 hover:bg-green-600">Đã thanh toán</Badge>;
    case 'daThanhToanMotPhan':
      return (
        <Badge className="border-amber-200 bg-amber-100 text-amber-700 hover:bg-amber-100">
          Thanh toán một phần
        </Badge>
      );
    case 'quaHan':
      return <Badge variant="destructive">Quá hạn</Badge>;
    case 'chuaThanhToan':
    default:
      return <Badge variant="outline">Chưa thanh toán</Badge>;
  }
};

export default function KhachThueHoaDonPage() {
  const router = useRouter();
  const [hoaDonList, setHoaDonList] = useState<HoaDon[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedInvoices, setExpandedInvoices] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const token = localStorage.getItem('khachThueToken');

    if (!token) {
      router.replace('/dang-nhap');
      return;
    }

    fetchHoaDon(token);
  }, [router]);

  const fetchHoaDon = async (token: string) => {
    try {
      setLoading(true);

      const response = await fetch('/api/khach-thue/hoa-don', {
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

      const result: HoaDonApiResponse = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(result.message || 'Không thể tải danh sách hóa đơn');
      }

      const invoices = Array.isArray(result.data) ? result.data : [];
      setHoaDonList(invoices);
    } catch (error) {
      console.error('Error fetching hoa don:', error);
      toast.error(error instanceof Error ? error.message : 'Có lỗi xảy ra khi tải hóa đơn');
      setHoaDonList([]);
    } finally {
      setLoading(false);
    }
  };

  const thongKe = useMemo(() => {
    const tongHoaDon = hoaDonList.length;
    const hoaDonChuaThanhToan = hoaDonList.filter((item) => item.conLai > 0).length;
    const tongConLai = hoaDonList.reduce((total, item) => total + (item.conLai || 0), 0);

    return {
      tongHoaDon,
      hoaDonChuaThanhToan,
      tongConLai,
    };
  }, [hoaDonList]);

  const toggleInvoice = (invoiceKey: string) => {
    setExpandedInvoices((prev) => ({
      ...prev,
      [invoiceKey]: !prev[invoiceKey],
    }));
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <div className="h-9 w-56 animate-pulse rounded-md bg-gray-200" />
          <div className="mt-3 h-5 w-full max-w-xl animate-pulse rounded-md bg-gray-100" />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <Card key={item}>
              <CardHeader className="space-y-3">
                <div className="h-4 w-28 animate-pulse rounded bg-gray-200" />
                <div className="h-8 w-24 animate-pulse rounded bg-gray-100" />
              </CardHeader>
            </Card>
          ))}
        </div>

        <div className="space-y-4">
          {[1, 2].map((item) => (
            <Card key={item}>
              <CardContent className="p-6">
                <div className="space-y-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div className="space-y-2">
                      <div className="h-5 w-40 animate-pulse rounded bg-gray-200" />
                      <div className="h-4 w-32 animate-pulse rounded bg-gray-100" />
                    </div>
                    <div className="h-6 w-28 animate-pulse rounded-full bg-gray-100" />
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                    {[1, 2, 3, 4].map((child) => (
                      <div key={child} className="space-y-2">
                        <div className="h-4 w-20 animate-pulse rounded bg-gray-100" />
                        <div className="h-5 w-28 animate-pulse rounded bg-gray-200" />
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Hóa đơn của tôi</h1>
        <p className="text-gray-600">
          Theo dõi các khoản cần thanh toán, hạn thanh toán và chi tiết chi phí từng kỳ.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Tổng số hóa đơn</CardTitle>
            <Receipt className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{thongKe.tongHoaDon}</div>
            <p className="text-xs text-muted-foreground">Tất cả hóa đơn của bạn</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Chưa thanh toán</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{thongKe.hoaDonChuaThanhToan}</div>
            <p className="text-xs text-muted-foreground">Số hóa đơn còn dư nợ</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Tổng số tiền còn lại</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{formatCurrency(thongKe.tongConLai)}</div>
            <p className="text-xs text-muted-foreground">Tổng số tiền cần thanh toán</p>
          </CardContent>
        </Card>
      </div>

      {hoaDonList.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <FileText className="mb-4 h-14 w-14 text-gray-300" />
            <h2 className="text-xl font-semibold text-gray-900">Chưa có hóa đơn nào</h2>
            <p className="mt-2 max-w-md text-sm text-gray-500">
              Khi có hóa đơn mới, thông tin chi tiết sẽ hiển thị tại đây để bạn tiện theo dõi.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {hoaDonList.map((hoaDon) => {
            const invoiceKey = hoaDon._id || hoaDon.maHoaDon;
            const isExpanded = expandedInvoices[invoiceKey] ?? false;
            const phiDichVu = hoaDon.phiDichVu || [];

            return (
              <Card key={invoiceKey} className="overflow-hidden">
                <CardHeader className="gap-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div className="space-y-1">
                      <CardTitle className="text-lg">{hoaDon.maHoaDon}</CardTitle>
                      <CardDescription>
                        Kỳ thanh toán tháng {hoaDon.thang}/{hoaDon.nam}
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-2">{getStatusBadge(hoaDon.trangThai)}</div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-4">
                    <div className="rounded-lg bg-gray-50 p-3">
                      <p className="text-muted-foreground">Tổng tiền</p>
                      <p className="mt-1 text-base font-semibold text-gray-900">
                        {formatCurrency(hoaDon.tongTien)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-gray-50 p-3">
                      <p className="text-muted-foreground">Đã thanh toán</p>
                      <p className="mt-1 text-base font-semibold text-green-600">
                        {formatCurrency(hoaDon.daThanhToan)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-gray-50 p-3">
                      <p className="text-muted-foreground">Còn lại</p>
                      <p className="mt-1 text-base font-semibold text-red-600">
                        {formatCurrency(hoaDon.conLai)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-gray-50 p-3">
                      <p className="text-muted-foreground">Hạn thanh toán</p>
                      <p className="mt-1 text-base font-semibold text-gray-900">
                        {formatDate(hoaDon.hanThanhToan)}
                      </p>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between border-t pt-4">
                    <div className="text-sm text-gray-500">
                      Ngày tạo: <span className="font-medium text-gray-700">{formatDate(hoaDon.ngayTao)}</span>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => toggleInvoice(invoiceKey)}
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="mr-2 h-4 w-4" />
                          Thu gọn
                        </>
                      ) : (
                        <>
                          <ChevronDown className="mr-2 h-4 w-4" />
                          Xem chi tiết
                        </>
                      )}
                    </Button>
                  </div>

                  {isExpanded && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                        <div className="rounded-lg border bg-white p-4">
                          <div className="mb-3 flex items-center gap-2">
                            <Home className="h-4 w-4 text-blue-600" />
                            <h3 className="font-semibold text-gray-900">Tiền phòng</h3>
                          </div>
                          <p className="text-lg font-semibold text-gray-900">
                            {formatCurrency(hoaDon.tienPhong)}
                          </p>
                        </div>

                        <div className="rounded-lg border bg-white p-4">
                          <div className="mb-3 flex items-center gap-2">
                            <Zap className="h-4 w-4 text-amber-500" />
                            <h3 className="font-semibold text-gray-900">Tiền điện</h3>
                          </div>
                          <p className="text-lg font-semibold text-gray-900">
                            {formatCurrency(hoaDon.tienDien)}
                          </p>
                          <div className="mt-2 space-y-1 text-sm text-gray-500">
                            <p>Số điện: {hoaDon.soDien || 0} kWh</p>
                            <p>
                              Chỉ số: {hoaDon.chiSoDienBanDau || 0} - {hoaDon.chiSoDienCuoiKy || 0}
                            </p>
                          </div>
                        </div>

                        <div className="rounded-lg border bg-white p-4">
                          <div className="mb-3 flex items-center gap-2">
                            <Droplets className="h-4 w-4 text-sky-500" />
                            <h3 className="font-semibold text-gray-900">Tiền nước</h3>
                          </div>
                          <p className="text-lg font-semibold text-gray-900">
                            {formatCurrency(hoaDon.tienNuoc)}
                          </p>
                          <div className="mt-2 space-y-1 text-sm text-gray-500">
                            <p>Số nước: {hoaDon.soNuoc || 0} m³</p>
                            <p>
                              Chỉ số: {hoaDon.chiSoNuocBanDau || 0} - {hoaDon.chiSoNuocCuoiKy || 0}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-lg border p-4">
                        <div className="mb-3 flex items-center gap-2">
                          <Receipt className="h-4 w-4 text-muted-foreground" />
                          <h3 className="font-semibold text-gray-900">Phí dịch vụ</h3>
                        </div>

                        {phiDichVu.length > 0 ? (
                          <div className="space-y-2">
                            {phiDichVu.map((phi, index) => (
                              <div
                                key={`${phi.ten}-${index}`}
                                className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2 text-sm"
                              >
                                <span className="text-gray-700">{phi.ten}</span>
                                <span className="font-medium text-gray-900">
                                  {formatCurrency(phi.gia)}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-gray-500">Không có phí dịch vụ phát sinh.</p>
                        )}
                      </div>

                      {hoaDon.ghiChu && (
                        <div className="rounded-lg border border-blue-100 bg-blue-50/60 p-4">
                          <div className="mb-2 flex items-center gap-2">
                            <StickyNote className="h-4 w-4 text-blue-600" />
                            <h3 className="font-semibold text-gray-900">Ghi chú</h3>
                          </div>
                          <p className="text-sm leading-6 text-gray-700">{hoaDon.ghiChu}</p>
                        </div>
                      )}

                      <div className="flex items-center gap-2 text-sm text-gray-500">
                        <Calendar className="h-4 w-4" />
                        <span>Hạn thanh toán: {formatDate(hoaDon.hanThanhToan)}</span>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
