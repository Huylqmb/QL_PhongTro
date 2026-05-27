'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  AlertCircle,
  Calendar,
  ClipboardList,
  Loader2,
  RefreshCw,
  Send,
  Wrench,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

type LoaiSuCo = 'dienNuoc' | 'noiThat' | 'vesinh' | 'anNinh' | 'khac';
type MucDoUuTien = 'thap' | 'trungBinh' | 'cao' | 'khancap';
type TrangThaiSuCo = 'moi' | 'dangXuLy' | 'daXong' | 'daHuy';

type SuCo = {
  _id?: string;
  phong?: string | { maPhong?: string };
  khachThue?: string;
  tieuDe: string;
  moTa: string;
  anhSuCo?: string[];
  loaiSuCo: LoaiSuCo;
  mucDoUuTien?: MucDoUuTien | null;
  trangThai: TrangThaiSuCo;
  ghiChuXuLy?: string;
  ngayBaoCao?: string;
  ngayXuLy?: string;
  ngayHoanThanh?: string;
  ngayTao?: string;
};

type SuCoResponse = {
  success?: boolean;
  data?: SuCo[];
  message?: string;
};

const defaultForm = {
  tieuDe: '',
  moTa: '',
  loaiSuCo: 'dienNuoc' as LoaiSuCo,
};

const formatDate = (date?: string) => {
  if (!date) return '--';

  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return '--';

  return parsedDate.toLocaleDateString('vi-VN');
};

const getLoaiSuCoLabel = (loaiSuCo: LoaiSuCo) => {
  switch (loaiSuCo) {
    case 'dienNuoc':
      return 'Điện nước';
    case 'noiThat':
      return 'Nội thất';
    case 'vesinh':
      return 'Vệ sinh';
    case 'anNinh':
      return 'An ninh';
    case 'khac':
    default:
      return 'Khác';
  }
};

const getStatusBadge = (status: TrangThaiSuCo) => {
  switch (status) {
    case 'moi':
      return (
        <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">
          Mới
        </Badge>
      );
    case 'dangXuLy':
      return (
        <Badge className="border-amber-200 bg-amber-100 text-amber-700 hover:bg-amber-100">
          Đang xử lý
        </Badge>
      );
    case 'daXong':
      return <Badge className="bg-green-600 hover:bg-green-600">Đã xong</Badge>;
    case 'daHuy':
    default:
      return (
        <Badge variant="secondary" className="bg-red-100 text-red-700 hover:bg-red-100">
          Đã hủy
        </Badge>
      );
  }
};

const getPriorityBadge = (priority?: MucDoUuTien | null) => {
  if (!priority) {
    return (
      <Badge variant="outline" className="border-dashed border-gray-300 text-gray-500">
        Chờ quản lý đánh giá
      </Badge>
    );
  }

  switch (priority) {
    case 'thap':
      return (
        <Badge variant="outline" className="border-gray-200 bg-gray-50 text-gray-700">
          Thấp
        </Badge>
      );
    case 'trungBinh':
      return (
        <Badge variant="outline" className="border-sky-200 bg-sky-50 text-sky-700">
          Trung bình
        </Badge>
      );
    case 'cao':
      return (
        <Badge variant="outline" className="border-orange-200 bg-orange-50 text-orange-700">
          Cao
        </Badge>
      );
    case 'khancap':
    default:
      return <Badge variant="destructive">Khẩn cấp</Badge>;
  }
};

export default function KhachThueSuCoPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [suCoList, setSuCoList] = useState<SuCo[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState(defaultForm);

  useEffect(() => {
    const savedToken = localStorage.getItem('khachThueToken');

    if (!savedToken) {
      router.replace('/dang-nhap');
      return;
    }

    setToken(savedToken);
    fetchSuCo(savedToken);
  }, [router]);

  const fetchSuCo = async (authToken: string) => {
    try {
      setLoading(true);

      const response = await fetch('/api/khach-thue/su-co', {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      if (response.status === 401) {
        localStorage.removeItem('khachThueToken');
        localStorage.removeItem('khachThueData');
        toast.error('Phiên đăng nhập đã hết hạn');
        router.replace('/dang-nhap');
        return;
      }

      const result: SuCoResponse = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(result.message || 'Không thể tải danh sách sự cố');
      }

      setSuCoList(Array.isArray(result.data) ? result.data : []);
    } catch (error) {
      console.error('Error fetching su co:', error);
      setSuCoList([]);
      toast.error(error instanceof Error ? error.message : 'Có lỗi xảy ra khi tải sự cố');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!token) {
      toast.error('Vui lòng đăng nhập lại');
      router.replace('/dang-nhap');
      return;
    }

    if (!formData.tieuDe.trim()) {
      toast.error('Tiêu đề không được để trống');
      return;
    }

    if (!formData.moTa.trim()) {
      toast.error('Mô tả không được để trống');
      return;
    }

    try {
      setSubmitting(true);

      const response = await fetch('/api/khach-thue/su-co', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          tieuDe: formData.tieuDe.trim(),
          moTa: formData.moTa.trim(),
          loaiSuCo: formData.loaiSuCo,
        }),
      });

      if (response.status === 401) {
        localStorage.removeItem('khachThueToken');
        localStorage.removeItem('khachThueData');
        toast.error('Phiên đăng nhập đã hết hạn');
        router.replace('/dang-nhap');
        return;
      }

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(result.message || 'Không thể gửi báo cáo sự cố');
      }

      setFormData(defaultForm);
      toast.success('Gửi báo cáo sự cố thành công');
      await fetchSuCo(token);
    } catch (error) {
      console.error('Error creating su co:', error);
      toast.error(error instanceof Error ? error.message : 'Có lỗi xảy ra khi gửi báo cáo');
    } finally {
      setSubmitting(false);
    }
  };

  const thongKe = useMemo(() => {
    return {
      tongSuCo: suCoList.length,
      dangXuLy: suCoList.filter((item) => item.trangThai === 'dangXuLy').length,
      daXong: suCoList.filter((item) => item.trangThai === 'daXong').length,
    };
  }, [suCoList]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Báo cáo sự cố</h1>
        <p className="text-gray-600">
          Gửi phản ánh nhanh các vấn đề trong phòng và theo dõi tiến độ xử lý ngay tại đây.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Tổng số sự cố</CardTitle>
            <ClipboardList className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{thongKe.tongSuCo}</div>
            <p className="text-xs text-muted-foreground">Các báo cáo bạn đã gửi</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Đang xử lý</CardTitle>
            <RefreshCw className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{thongKe.dangXuLy}</div>
            <p className="text-xs text-muted-foreground">Những sự cố đang được tiếp nhận</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Đã hoàn tất</CardTitle>
            <Wrench className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{thongKe.daXong}</div>
            <p className="text-xs text-muted-foreground">Các sự cố đã xử lý xong</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              Tạo báo cáo mới
            </CardTitle>
            <CardDescription>Mô tả rõ vấn đề để quản lý hỗ trợ nhanh hơn.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <p className="text-sm font-medium text-gray-900">Tiêu đề</p>
                <Input
                  value={formData.tieuDe}
                  onChange={(event) =>
                    setFormData((prev) => ({
                      ...prev,
                      tieuDe: event.target.value,
                    }))
                  }
                  placeholder="Ví dụ: Máy lạnh không hoạt động"
                />
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium text-gray-900">Mô tả</p>
                <Textarea
                  value={formData.moTa}
                  onChange={(event) =>
                    setFormData((prev) => ({
                      ...prev,
                      moTa: event.target.value,
                    }))
                  }
                  placeholder="Mô tả chi tiết tình trạng sự cố..."
                  rows={5}
                />
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium text-gray-900">Loại sự cố</p>
                <Select
                  value={formData.loaiSuCo}
                  onValueChange={(value) =>
                    setFormData((prev) => ({
                      ...prev,
                      loaiSuCo: value as LoaiSuCo,
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Chọn loại sự cố" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="dienNuoc">Điện nước</SelectItem>
                    <SelectItem value="noiThat">Nội thất</SelectItem>
                    <SelectItem value="vesinh">Vệ sinh</SelectItem>
                    <SelectItem value="anNinh">An ninh</SelectItem>
                    <SelectItem value="khac">Khác</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Đang gửi báo cáo...
                  </>
                ) : (
                  <>
                    <Send className="mr-2 h-4 w-4" />
                    Gửi báo cáo
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5" />
                Danh sách sự cố đã gửi
              </CardTitle>
              <CardDescription>Theo dõi tiến độ xử lý các báo cáo gần đây của bạn.</CardDescription>
            </div>

            {token && (
              <Button variant="outline" size="sm" onClick={() => fetchSuCo(token)} disabled={loading}>
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                <span className="ml-2">Tải lại</span>
              </Button>
            )}
          </CardHeader>

          <CardContent>
            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="rounded-xl border p-4">
                    <div className="space-y-3">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-2">
                          <div className="h-5 w-48 animate-pulse rounded bg-gray-200" />
                          <div className="h-4 w-28 animate-pulse rounded bg-gray-100" />
                        </div>
                        <div className="h-6 w-24 animate-pulse rounded-full bg-gray-100" />
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {[1, 2, 3].map((child) => (
                          <div key={child} className="h-16 animate-pulse rounded-lg bg-gray-50" />
                        ))}
                      </div>
                      <div className="h-4 w-full animate-pulse rounded bg-gray-100" />
                      <div className="h-4 w-4/5 animate-pulse rounded bg-gray-100" />
                    </div>
                  </div>
                ))}
              </div>
            ) : suCoList.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <AlertCircle className="mb-4 h-14 w-14 text-gray-300" />
                <h2 className="text-xl font-semibold text-gray-900">Chưa có báo cáo sự cố nào</h2>
                <p className="mt-2 max-w-md text-sm text-gray-500">
                  Khi bạn gửi báo cáo mới, thông tin sẽ xuất hiện tại đây để tiện theo dõi.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {suCoList.map((suCo) => (
                  <Card key={suCo._id || `${suCo.tieuDe}-${suCo.ngayTao || suCo.ngayBaoCao || ''}`}>
                    <CardContent className="p-5">
                      <div className="space-y-4">
                        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                          <div className="space-y-1">
                            <h3 className="text-lg font-semibold text-gray-900">{suCo.tieuDe}</h3>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {getPriorityBadge(suCo.mucDoUuTien)}
                            {getStatusBadge(suCo.trangThai)}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
                          <div className="rounded-lg bg-gray-50 p-3">
                            <p className="text-muted-foreground">Loại sự cố</p>
                            <p className="mt-1 font-medium text-gray-900">
                              {getLoaiSuCoLabel(suCo.loaiSuCo)}
                            </p>
                          </div>
                          <div className="rounded-lg bg-gray-50 p-3">
                            <p className="text-muted-foreground">Ưu tiên</p>
                            <div className="mt-2">{getPriorityBadge(suCo.mucDoUuTien)}</div>
                          </div>
                          <div className="rounded-lg bg-gray-50 p-3">
                            <p className="text-muted-foreground">Trạng thái</p>
                            <div className="mt-2">{getStatusBadge(suCo.trangThai)}</div>
                          </div>
                          <div className="rounded-lg bg-gray-50 p-3">
                            <p className="text-muted-foreground">Ngày báo cáo</p>
                            <div className="mt-1 flex items-center gap-2 font-medium text-gray-900">
                              <Calendar className="h-4 w-4 text-gray-400" />
                              <span>{formatDate(suCo.ngayBaoCao || suCo.ngayTao)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <p className="text-sm font-medium text-gray-900">Mô tả</p>
                          <p className="text-sm leading-6 text-gray-600">{suCo.moTa}</p>
                        </div>

                        {(suCo.ghiChuXuLy || suCo.ngayXuLy || suCo.ngayHoanThanh) && (
                          <div className="space-y-3 rounded-lg border border-blue-100 bg-blue-50/60 p-4">
                            {suCo.ghiChuXuLy && (
                              <div className="space-y-1">
                                <p className="text-sm font-medium text-gray-900">Ghi chú xử lý</p>
                                <p className="text-sm leading-6 text-gray-700">{suCo.ghiChuXuLy}</p>
                              </div>
                            )}

                            <div className="flex flex-col gap-2 text-sm text-gray-600 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
                              {suCo.ngayXuLy && (
                                <div className="flex items-center gap-2">
                                  <Calendar className="h-4 w-4 text-gray-400" />
                                  <span>Ngày xử lý: {formatDate(suCo.ngayXuLy)}</span>
                                </div>
                              )}
                              {suCo.ngayHoanThanh && (
                                <div className="flex items-center gap-2">
                                  <Calendar className="h-4 w-4 text-gray-400" />
                                  <span>Ngày hoàn thành: {formatDate(suCo.ngayHoanThanh)}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
