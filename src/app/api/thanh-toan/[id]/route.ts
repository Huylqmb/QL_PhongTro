import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectToDatabase from '@/lib/mongodb';
import ThanhToan from '@/models/ThanhToan';
import HoaDon from '@/models/HoaDon';
import { canManageOperationalData, ensureHoaDonWriteAccess, ensureThanhToanWriteAccess } from '@/lib/ownership';

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    if (!canManageOperationalData(session)) return NextResponse.json({ message: 'Admin chỉ được xem thanh toán, không được cập nhật' }, { status: 403 });

    await connectToDatabase();
    const { id } = await params;
    const access = await ensureThanhToanWriteAccess(id, session);
    if (!access) return NextResponse.json({ message: 'Thanh toán không tồn tại' }, { status: 404 });

    const body = await request.json();
    const { hoaDonId, soTien, phuongThuc, thongTinChuyenKhoan, ngayThanhToan, ghiChu, anhBienLai } = body;
    if (!hoaDonId || !soTien || !phuongThuc) return NextResponse.json({ message: 'Thiếu thông tin bắt buộc' }, { status: 400 });

    const hoaDonAccess = await ensureHoaDonWriteAccess(hoaDonId, session);
    if (!hoaDonAccess) return NextResponse.json({ message: 'Hóa đơn không tồn tại hoặc không thuộc quyền quản lý của bạn' }, { status: 403 });

    const thanhToanHienTai = await ThanhToan.findById(id);
    if (!thanhToanHienTai) return NextResponse.json({ message: 'Thanh toán không tồn tại' }, { status: 404 });

    const hoaDon = await HoaDon.findById(hoaDonId);
    if (!hoaDon) return NextResponse.json({ message: 'Hóa đơn không tồn tại' }, { status: 404 });

    const hoaDonCu = await HoaDon.findById(thanhToanHienTai.hoaDon);
    if (hoaDonCu) {
      hoaDonCu.daThanhToan -= thanhToanHienTai.soTien;
      hoaDonCu.conLai = hoaDonCu.tongTien - hoaDonCu.daThanhToan;
      hoaDonCu.trangThai = hoaDonCu.conLai <= 0 ? 'daThanhToan' : hoaDonCu.daThanhToan > 0 ? 'daThanhToanMotPhan' : 'chuaThanhToan';
      await hoaDonCu.save();
    }

    if (soTien > hoaDon.conLai) return NextResponse.json({ message: 'Số tiền thanh toán không được vượt quá số tiền còn lại' }, { status: 400 });

    thanhToanHienTai.hoaDon = hoaDonId;
    thanhToanHienTai.soTien = soTien;
    thanhToanHienTai.phuongThuc = phuongThuc;
    thanhToanHienTai.thongTinChuyenKhoan = phuongThuc === 'chuyenKhoan' ? thongTinChuyenKhoan : undefined;
    thanhToanHienTai.ngayThanhToan = ngayThanhToan ? new Date(ngayThanhToan) : new Date();
    thanhToanHienTai.ghiChu = ghiChu;
    thanhToanHienTai.anhBienLai = anhBienLai;
    await thanhToanHienTai.save();

    hoaDon.daThanhToan += soTien;
    hoaDon.conLai = hoaDon.tongTien - hoaDon.daThanhToan;
    hoaDon.trangThai = hoaDon.conLai <= 0 ? 'daThanhToan' : hoaDon.daThanhToan > 0 ? 'daThanhToanMotPhan' : 'chuaThanhToan';
    await hoaDon.save();

    await thanhToanHienTai.populate([{ path: 'hoaDon', select: 'maHoaDon thang nam tongTien' }, { path: 'nguoiNhan', select: 'hoTen email' }]);
    return NextResponse.json({ success: true, data: thanhToanHienTai, message: 'Cập nhật thanh toán thành công' });
  } catch (error) {
    console.error('Error updating thanh toan:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    if (!canManageOperationalData(session)) return NextResponse.json({ message: 'Admin chỉ được xem thanh toán, không được xóa' }, { status: 403 });

    await connectToDatabase();
    const { id } = await params;
    const access = await ensureThanhToanWriteAccess(id, session);
    if (!access) return NextResponse.json({ message: 'Thanh toán không tồn tại' }, { status: 404 });

    const thanhToan = await ThanhToan.findById(id);
    if (!thanhToan) return NextResponse.json({ message: 'Thanh toán không tồn tại' }, { status: 404 });

    const hoaDon = await HoaDon.findById(thanhToan.hoaDon);
    if (hoaDon) {
      hoaDon.daThanhToan -= thanhToan.soTien;
      hoaDon.conLai = hoaDon.tongTien - hoaDon.daThanhToan;
      hoaDon.trangThai = hoaDon.conLai <= 0 ? 'daThanhToan' : hoaDon.daThanhToan > 0 ? 'daThanhToanMotPhan' : 'chuaThanhToan';
      await hoaDon.save();
    }

    await ThanhToan.findByIdAndDelete(id);
    return NextResponse.json({ success: true, message: 'Xóa thanh toán thành công' });
  } catch (error) {
    console.error('Error deleting thanh toan:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
