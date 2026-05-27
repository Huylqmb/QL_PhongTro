import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectToDatabase from '@/lib/mongodb';
import ThanhToan from '@/models/ThanhToan';
import HoaDon from '@/models/HoaDon';
import { canManageOperationalData, ensureHoaDonAccess, ensureHoaDonWriteAccess, getAccessibleInvoiceIds, isAdmin } from '@/lib/ownership';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const hopDongId = searchParams.get('hopDongId');
    const hoaDonId = searchParams.get('hoaDonId');

    const query: any = {};
    const accessibleInvoiceIds = await getAccessibleInvoiceIds(session);
    if (!isAdmin(session)) {
      if (!accessibleInvoiceIds?.length) {
        return NextResponse.json({ success: true, data: [], pagination: { page, limit, total: 0, pages: 0 } });
      }
      query.hoaDon = { $in: accessibleInvoiceIds };
    }

    if (hopDongId) {
      const hoaDons = await HoaDon.find({ hopDong: hopDongId }).select('_id');
      const allowedIds = hoaDons.map((hoaDon) => hoaDon._id.toString()).filter((id) => isAdmin(session) || accessibleInvoiceIds?.includes(id));
      query.hoaDon = { $in: allowedIds };
    }
    if (hoaDonId) {
      const hoaDonAccess = await ensureHoaDonAccess(hoaDonId, session);
      if (!hoaDonAccess) {
        return NextResponse.json({ success: true, data: [], pagination: { page, limit, total: 0, pages: 0 } });
      }
      query.hoaDon = hoaDonId;
    }

    const skip = (page - 1) * limit;
    const thanhToans = await ThanhToan.find(query)
      .populate({ path: 'hoaDon', select: 'maHoaDon thang nam tongTien phong khachThue', populate: [{ path: 'phong', select: 'maPhong' }, { path: 'khachThue', select: 'hoTen' }] })
      .populate('nguoiNhan', 'hoTen email')
      .sort({ ngayThanhToan: -1 })
      .skip(skip)
      .limit(limit);

    const total = await ThanhToan.countDocuments(query);
    return NextResponse.json({ success: true, data: thanhToans, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    console.error('Error fetching thanh toan:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    if (!canManageOperationalData(session)) {
      return NextResponse.json({ message: 'Admin chỉ được xem thanh toán, không được ghi nhận thanh toán' }, { status: 403 });
    }

    await connectToDatabase();
    const body = await request.json();
    const { hoaDonId, soTien, phuongThuc, thongTinChuyenKhoan, ngayThanhToan, ghiChu, anhBienLai } = body;

    if (!hoaDonId || !soTien || !phuongThuc) {
      return NextResponse.json({ message: 'Thiếu thông tin bắt buộc' }, { status: 400 });
    }

    const hoaDonAccess = await ensureHoaDonWriteAccess(hoaDonId, session);
    if (!hoaDonAccess) {
      return NextResponse.json({ message: 'Hóa đơn không tồn tại hoặc không thuộc quyền quản lý của bạn' }, { status: 403 });
    }

    const hoaDon = await HoaDon.findById(hoaDonId);
    if (!hoaDon) return NextResponse.json({ message: 'Hóa đơn không tồn tại' }, { status: 404 });
    if (soTien > hoaDon.conLai) return NextResponse.json({ message: 'Số tiền thanh toán không được vượt quá số tiền còn lại' }, { status: 400 });
    if (phuongThuc === 'chuyenKhoan' && !thongTinChuyenKhoan) {
      return NextResponse.json({ message: 'Thông tin chuyển khoản là bắt buộc' }, { status: 400 });
    }

    const thanhToan = new ThanhToan({
      hoaDon: hoaDonId,
      soTien,
      phuongThuc,
      thongTinChuyenKhoan: phuongThuc === 'chuyenKhoan' ? thongTinChuyenKhoan : undefined,
      ngayThanhToan: ngayThanhToan ? new Date(ngayThanhToan) : new Date(),
      nguoiNhan: session.user.id,
      ghiChu,
      anhBienLai,
    });
    await thanhToan.save();

    hoaDon.daThanhToan += soTien;
    hoaDon.conLai = hoaDon.tongTien - hoaDon.daThanhToan;
    if (hoaDon.conLai <= 0) hoaDon.trangThai = 'daThanhToan';
    else if (hoaDon.daThanhToan > 0) hoaDon.trangThai = 'daThanhToanMotPhan';
    await hoaDon.save();

    await thanhToan.populate([{ path: 'hoaDon', select: 'maHoaDon thang nam tongTien' }, { path: 'nguoiNhan', select: 'hoTen email' }]);
    const updatedHoaDon = await HoaDon.findById(hoaDonId).populate('phong', 'maPhong').populate('khachThue', 'hoTen').populate('hopDong', 'maHopDong');

    return NextResponse.json({ success: true, data: { thanhToan, hoaDon: updatedHoaDon }, message: 'Tạo thanh toán thành công' });
  } catch (error) {
    console.error('Error creating thanh toan:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
