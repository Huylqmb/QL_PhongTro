import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectToDatabase from '@/lib/mongodb';
import HoaDon from '@/models/HoaDon';
import HopDong from '@/models/HopDong';
import { PhiDichVu } from '@/types';
import {
  canManageOperationalData,
  ensureHoaDonAccess,
  ensureHoaDonWriteAccess,
  ensureHopDongAccess,
  ensureHopDongWriteAccess,
  getAccessibleRoomIds,
  isAdmin,
} from '@/lib/ownership';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const hopDongId = searchParams.get('hopDongId');
    const trangThai = searchParams.get('trangThai');

    if (id) {
      const access = await ensureHoaDonAccess(id, session);
      if (!access) return NextResponse.json({ message: 'Hóa đơn không tồn tại' }, { status: 404 });

      const hoaDon = await HoaDon.findById(id)
        .populate('hopDong', 'maHopDong')
        .populate('phong', 'maPhong')
        .populate('khachThue', 'hoTen soDienThoai');

      return NextResponse.json({ success: true, data: hoaDon });
    }

    const query: Record<string, unknown> = {};
    if (hopDongId) {
      const hopDongAccess = await ensureHopDongAccess(hopDongId, session);
      if (!hopDongAccess) {
        return NextResponse.json({ success: true, data: [], pagination: { page, limit, total: 0, pages: 0 } });
      }
      query.hopDong = hopDongId;
    }
    if (trangThai) query.trangThai = trangThai;

    const accessibleRoomIds = await getAccessibleRoomIds(session);
    if (!isAdmin(session)) {
      if (!accessibleRoomIds?.length) {
        return NextResponse.json({ success: true, data: [], pagination: { page, limit, total: 0, pages: 0 } });
      }
      query.phong = { $in: accessibleRoomIds };
    }

    const skip = (page - 1) * limit;
    const hoaDons = await HoaDon.find(query)
      .populate('hopDong', 'maHopDong')
      .populate('phong', 'maPhong')
      .populate('khachThue', 'hoTen soDienThoai')
      .sort({ nam: -1, thang: -1 })
      .skip(skip)
      .limit(limit);

    const total = await HoaDon.countDocuments(query);

    return NextResponse.json({
      success: true,
      data: hoaDons,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Error fetching hoa don:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    if (!canManageOperationalData(session)) {
      return NextResponse.json({ message: 'Admin chỉ được xem hóa đơn, không được tạo mới' }, { status: 403 });
    }

    await connectToDatabase();
    const body = await request.json();
    const { maHoaDon, hopDong, thang, nam, tienPhong, chiSoDienBanDau, chiSoDienCuoiKy, chiSoNuocBanDau, chiSoNuocCuoiKy, phiDichVu, ghiChu } = body;

    if (!hopDong) return NextResponse.json({ message: 'Thiếu thông tin bắt buộc' }, { status: 400 });

    const hopDongAccess = await ensureHopDongWriteAccess(hopDong, session);
    if (!hopDongAccess) return NextResponse.json({ message: 'Hợp đồng không tồn tại hoặc không thuộc quyền quản lý của bạn' }, { status: 403 });

    const hopDongData = await HopDong.findById(hopDong).populate('phong').populate('khachThueId');
    if (!hopDongData) return NextResponse.json({ message: 'Hợp đồng không tồn tại' }, { status: 404 });

    let finalMaHoaDon = maHoaDon;
    if (!finalMaHoaDon || finalMaHoaDon.trim() === '') {
      const currentDate = new Date();
      finalMaHoaDon = `HD${currentDate.getFullYear()}${String(currentDate.getMonth() + 1).padStart(2, '0')}${String(currentDate.getDate()).padStart(2, '0')}${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`;
    }

    const existingHoaDon = await HoaDon.findOne({ maHoaDon: finalMaHoaDon });
    if (existingHoaDon) {
      const currentDate = new Date();
      finalMaHoaDon = `HD${currentDate.getFullYear()}${String(currentDate.getMonth() + 1).padStart(2, '0')}${String(currentDate.getDate()).padStart(2, '0')}${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`;
    }

    if (!thang || !nam || tienPhong === undefined) {
      return NextResponse.json({ message: 'Thiếu thông tin cho hóa đơn hàng tháng' }, { status: 400 });
    }

    const existingMonthlyHoaDon = await HoaDon.findOne({ hopDong, thang, nam });
    if (existingMonthlyHoaDon) {
      return NextResponse.json({ message: `Hóa đơn tháng ${thang}/${nam} đã tồn tại` }, { status: 400 });
    }

    let chiSoDienBanDauValue = chiSoDienBanDau;
    let chiSoDienCuoiKyValue = chiSoDienCuoiKy;
    let chiSoNuocBanDauValue = chiSoNuocBanDau;
    let chiSoNuocCuoiKyValue = chiSoNuocCuoiKy;

    const lastHoaDon = await HoaDon.findOne({
      hopDong,
      $or: [{ nam: { $lt: nam } }, { nam, thang: { $lt: thang } }],
    }).sort({ nam: -1, thang: -1 });

    if (lastHoaDon) {
      chiSoDienBanDauValue = lastHoaDon.chiSoDienCuoiKy;
      chiSoNuocBanDauValue = lastHoaDon.chiSoNuocCuoiKy;
    } else {
      chiSoDienBanDauValue = hopDongData.chiSoDienBanDau;
      chiSoNuocBanDauValue = hopDongData.chiSoNuocBanDau;
    }

    if (!chiSoDienCuoiKyValue) chiSoDienCuoiKyValue = chiSoDienBanDauValue;
    if (!chiSoNuocCuoiKyValue) chiSoNuocCuoiKyValue = chiSoNuocBanDauValue;

    const soDien = chiSoDienCuoiKyValue - chiSoDienBanDauValue;
    const soNuoc = chiSoNuocCuoiKyValue - chiSoNuocBanDauValue;
    const tienDienTinh = soDien * hopDongData.giaDien;
    const tienNuocTinh = soNuoc * hopDongData.giaNuoc;
    const tongTien = tienPhong + tienDienTinh + tienNuocTinh + (phiDichVu?.reduce((sum: number, phi: PhiDichVu) => sum + phi.gia, 0) || 0);

    const hoaDon = new HoaDon({
      maHoaDon: finalMaHoaDon,
      hopDong,
      phong: hopDongData.phong,
      khachThue: hopDongData.nguoiDaiDien,
      thang,
      nam,
      tienPhong,
      tienDien: tienDienTinh,
      soDien,
      chiSoDienBanDau: chiSoDienBanDauValue,
      chiSoDienCuoiKy: chiSoDienCuoiKyValue,
      tienNuoc: tienNuocTinh,
      soNuoc,
      chiSoNuocBanDau: chiSoNuocBanDauValue,
      chiSoNuocCuoiKy: chiSoNuocCuoiKyValue,
      phiDichVu: phiDichVu || [],
      tongTien,
      daThanhToan: 0,
      conLai: tongTien,
      trangThai: 'chuaThanhToan',
      hanThanhToan: new Date(nam, thang - 1, hopDongData.ngayThanhToan),
      ghiChu,
    });

    await hoaDon.save();
    await hoaDon.populate([{ path: 'hopDong', select: 'maHopDong' }, { path: 'phong', select: 'maPhong' }, { path: 'khachThue', select: 'hoTen soDienThoai' }]);

    return NextResponse.json({ success: true, data: hoaDon, message: 'Tạo hóa đơn thành công' });
  } catch (error) {
    console.error('Error creating hoa don:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    if (!canManageOperationalData(session)) {
      return NextResponse.json({ message: 'Admin chỉ được xem hóa đơn, không được cập nhật' }, { status: 403 });
    }

    await connectToDatabase();
    const body = await request.json();
    const { id, maHoaDon, hopDong, thang, nam, tienPhong, chiSoDienBanDau, chiSoDienCuoiKy, chiSoNuocBanDau, chiSoNuocCuoiKy, phiDichVu, daThanhToan, trangThai, hanThanhToan, ghiChu } = body;

    if (!id) return NextResponse.json({ message: 'Thiếu ID hóa đơn' }, { status: 400 });

    const access = await ensureHoaDonWriteAccess(id, session);
    if (!access) return NextResponse.json({ message: 'Hóa đơn không tồn tại' }, { status: 404 });

    const hopDongAccess = await ensureHopDongWriteAccess(hopDong, session);
    if (!hopDongAccess) return NextResponse.json({ message: 'Hợp đồng không tồn tại hoặc không thuộc quyền quản lý của bạn' }, { status: 403 });

    const hopDongData = await HopDong.findById(hopDong);
    if (!hopDongData) return NextResponse.json({ message: 'Hợp đồng không tồn tại' }, { status: 404 });

    const soDien = chiSoDienCuoiKy - chiSoDienBanDau;
    const soNuoc = chiSoNuocCuoiKy - chiSoNuocBanDau;
    const tienDienTinh = soDien * hopDongData.giaDien;
    const tienNuocTinh = soNuoc * hopDongData.giaNuoc;
    const tongTien = tienPhong + tienDienTinh + tienNuocTinh + (phiDichVu?.reduce((sum: number, phi: PhiDichVu) => sum + phi.gia, 0) || 0);
    const conLai = tongTien - daThanhToan;

    const updatedHoaDon = await HoaDon.findByIdAndUpdate(
      id,
      {
        maHoaDon,
        hopDong,
        phong: hopDongData.phong,
        khachThue: hopDongData.nguoiDaiDien,
        thang,
        nam,
        tienPhong,
        tienDien: tienDienTinh,
        soDien,
        chiSoDienBanDau,
        chiSoDienCuoiKy,
        tienNuoc: tienNuocTinh,
        soNuoc,
        chiSoNuocBanDau,
        chiSoNuocCuoiKy,
        phiDichVu: phiDichVu || [],
        tongTien,
        daThanhToan,
        conLai,
        trangThai,
        hanThanhToan: new Date(hanThanhToan),
        ghiChu,
      },
      { new: true }
    ).populate([{ path: 'hopDong', select: 'maHopDong' }, { path: 'phong', select: 'maPhong' }, { path: 'khachThue', select: 'hoTen soDienThoai' }]);

    return NextResponse.json({ success: true, data: updatedHoaDon, message: 'Cập nhật hóa đơn thành công' });
  } catch (error) {
    console.error('Error updating hoa don:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    if (!canManageOperationalData(session)) {
      return NextResponse.json({ message: 'Admin chỉ được xem hóa đơn, không được xóa' }, { status: 403 });
    }

    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) return NextResponse.json({ message: 'Thiếu ID hóa đơn' }, { status: 400 });

    const access = await ensureHoaDonWriteAccess(id, session);
    if (!access) return NextResponse.json({ message: 'Hóa đơn không tồn tại' }, { status: 404 });

    await HoaDon.findByIdAndDelete(id);
    return NextResponse.json({ success: true, message: 'Xóa hóa đơn thành công' });
  } catch (error) {
    console.error('Error deleting hoa don:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
