import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import KhachThue from '@/models/KhachThue';
import HopDong from '@/models/HopDong';
import HoaDon from '@/models/HoaDon';
import Phong from '@/models/Phong';
import ToaNha from '@/models/ToaNha';
import jwt from 'jsonwebtoken';

type TenantTokenPayload = {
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

    let decoded: TenantTokenPayload;
    try {
      decoded = jwt.verify(token, process.env.NEXTAUTH_SECRET || 'secret') as TenantTokenPayload;
    } catch {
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

    // Register nested populate models for this route in App Router runtime.
    void Phong;
    void ToaNha;

    const khachThue = await KhachThue.findById(decoded.id);

    if (!khachThue) {
      return NextResponse.json(
        { success: false, message: 'Khách thuê không tồn tại' },
        { status: 404 }
      );
    }

    const hopDongHienTai = await HopDong.findOne({
      khachThueId: khachThue._id,
      trangThai: 'hoatDong',
      ngayBatDau: { $lte: new Date() },
      ngayKetThuc: { $gte: new Date() },
    })
      .populate('phong', 'maPhong dienTich giaThue tienCoc toaNha')
      .populate({
        path: 'phong',
        populate: {
          path: 'toaNha',
          select: 'tenToaNha diaChi',
        },
      });

    const soHoaDonChuaThanhToan = await HoaDon.countDocuments({
      khachThue: khachThue._id,
      trangThai: { $in: ['chuaThanhToan', 'daThanhToanMotPhan', 'quaHan'] },
    });

    const hoaDonGanNhat = await HoaDon.findOne({
      khachThue: khachThue._id,
    })
      .sort({ ngayTao: -1 })
      .populate('phong', 'maPhong');

    return NextResponse.json({
      success: true,
      data: {
        khachThue: {
          _id: khachThue._id,
          hoTen: khachThue.hoTen,
          soDienThoai: khachThue.soDienThoai,
          email: khachThue.email,
          cccd: khachThue.cccd,
          ngaySinh: khachThue.ngaySinh,
          gioiTinh: khachThue.gioiTinh,
          queQuan: khachThue.queQuan,
          ngheNghiep: khachThue.ngheNghiep,
          trangThai: khachThue.trangThai,
        },
        hopDongHienTai,
        soHoaDonChuaThanhToan,
        hoaDonGanNhat,
      },
    });
  } catch (error) {
    console.error('Error fetching khach thue info:', error);
    return NextResponse.json(
      { success: false, message: 'Có lỗi xảy ra' },
      { status: 500 }
    );
  }
}
