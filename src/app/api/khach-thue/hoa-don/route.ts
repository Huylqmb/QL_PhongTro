import { NextRequest, NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';

import dbConnect from '@/lib/mongodb';
import HoaDon from '@/models/HoaDon';
import KhachThue from '@/models/KhachThue';
import '@/models/HopDong';
import '@/models/Phong';

type KhachThueTokenPayload = {
  id: string;
  soDienThoai: string;
  hoTen: string;
  role: 'khachThue';
  iat?: number;
  exp?: number;
};

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const token = authHeader.substring(7);

    let decoded: KhachThueTokenPayload;

    try {
      decoded = jwt.verify(
        token,
        process.env.NEXTAUTH_SECRET || 'secret'
      ) as KhachThueTokenPayload;
    } catch (error) {
      return NextResponse.json(
        { success: false, message: 'Token không hợp lệ' },
        { status: 401 }
      );
    }

    if (decoded.role !== 'khachThue') {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 403 }
      );
    }

    await dbConnect();

    const khachThue = await KhachThue.findById(decoded.id).select('_id');

    if (!khachThue) {
      return NextResponse.json(
        { success: false, message: 'Khách thuê không tồn tại' },
        { status: 404 }
      );
    }

    const hoaDonList = await HoaDon.find({
      khachThue: khachThue._id,
    })
      .populate('phong', 'maPhong')
      .populate('hopDong', 'maHopDong')
      .sort({ nam: -1, thang: -1, ngayTao: -1 })
      .lean();

    const processedHoaDonList = hoaDonList.map((hoaDon) => ({
      ...hoaDon,
      phiDichVu: Array.isArray(hoaDon.phiDichVu) ? hoaDon.phiDichVu : [],
      chiSoDienBanDau: hoaDon.chiSoDienBanDau ?? 0,
      chiSoDienCuoiKy: hoaDon.chiSoDienCuoiKy ?? hoaDon.chiSoDienBanDau ?? 0,
      chiSoNuocBanDau: hoaDon.chiSoNuocBanDau ?? 0,
      chiSoNuocCuoiKy: hoaDon.chiSoNuocCuoiKy ?? hoaDon.chiSoNuocBanDau ?? 0,
      soDien: hoaDon.soDien ?? 0,
      soNuoc: hoaDon.soNuoc ?? 0,
      daThanhToan: hoaDon.daThanhToan ?? 0,
      conLai: hoaDon.conLai ?? hoaDon.tongTien ?? 0,
      ghiChu: hoaDon.ghiChu || '',
    }));

    return NextResponse.json({
      success: true,
      data: processedHoaDonList,
    });
  } catch (error) {
    console.error('Error fetching khach thue hoa don:', error);
    return NextResponse.json(
      { success: false, message: 'Có lỗi xảy ra khi tải danh sách hóa đơn' },
      { status: 500 }
    );
  }
}
