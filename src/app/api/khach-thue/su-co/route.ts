import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import jwt from 'jsonwebtoken';

import dbConnect from '@/lib/mongodb';
import SuCo from '@/models/SuCo';
import HopDong from '@/models/HopDong';
import KhachThue from '@/models/KhachThue';
import '@/models/Phong';

type KhachThueTokenPayload = {
  id: string;
  soDienThoai: string;
  hoTen: string;
  role: 'khachThue';
  iat?: number;
  exp?: number;
};

const taoSuCoSchema = z.object({
  tieuDe: z
    .string()
    .trim()
    .min(1, 'Tiêu đề không được để trống')
    .max(200, 'Tiêu đề không được quá 200 ký tự'),
  moTa: z
    .string()
    .trim()
    .min(1, 'Mô tả không được để trống')
    .max(1000, 'Mô tả không được quá 1000 ký tự'),
  loaiSuCo: z.enum(['dienNuoc', 'noiThat', 'vesinh', 'anNinh', 'khac']),
});

function getTokenFromRequest(request: NextRequest) {
  const authHeader = request.headers.get('authorization');

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  return authHeader.substring(7);
}

function verifyKhachThueToken(token: string): KhachThueTokenPayload | null {
  try {
    const decoded = jwt.verify(
      token,
      process.env.NEXTAUTH_SECRET || 'secret'
    ) as KhachThueTokenPayload;

    if (decoded.role !== 'khachThue') {
      return null;
    }

    return decoded;
  } catch (error) {
    return null;
  }
}

export async function GET(request: NextRequest) {
  try {
    const token = getTokenFromRequest(request);

    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyKhachThueToken(token);

    if (!decoded) {
      return NextResponse.json(
        { success: false, message: 'Token không hợp lệ' },
        { status: 401 }
      );
    }

    await dbConnect();

    const khachThue = await KhachThue.findById(decoded.id).select('_id hoTen');

    if (!khachThue) {
      return NextResponse.json(
        { success: false, message: 'Khách thuê không tồn tại' },
        { status: 404 }
      );
    }

    const suCoList = await SuCo.find({
      khachThue: khachThue._id,
    })
      .populate('phong', 'maPhong')
      .sort({ ngayBaoCao: -1, ngayTao: -1 })
      .lean();

    return NextResponse.json({
      success: true,
      data: suCoList,
    });
  } catch (error) {
    console.error('Error fetching khach thue su co:', error);
    return NextResponse.json(
      { success: false, message: 'Có lỗi xảy ra khi tải danh sách sự cố' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const token = getTokenFromRequest(request);

    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyKhachThueToken(token);

    if (!decoded) {
      return NextResponse.json(
        { success: false, message: 'Token không hợp lệ' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const validatedData = taoSuCoSchema.parse(body);

    await dbConnect();

    const khachThue = await KhachThue.findById(decoded.id).select('_id');

    if (!khachThue) {
      return NextResponse.json(
        { success: false, message: 'Khách thuê không tồn tại' },
        { status: 404 }
      );
    }

    const now = new Date();

    const hopDongHienTai = await HopDong.findOne({
      khachThueId: khachThue._id,
      trangThai: 'hoatDong',
      ngayBatDau: { $lte: now },
      ngayKetThuc: { $gte: now },
    }).select('_id phong');

    if (!hopDongHienTai || !hopDongHienTai.phong) {
      return NextResponse.json(
        { success: false, message: 'Không tìm thấy phòng đang thuê để báo cáo sự cố' },
        { status: 400 }
      );
    }

    const suCoMoi = await SuCo.create({
      phong: hopDongHienTai.phong,
      khachThue: khachThue._id,
      tieuDe: validatedData.tieuDe,
      moTa: validatedData.moTa,
      anhSuCo: [],
      loaiSuCo: validatedData.loaiSuCo,
      trangThai: 'moi',
      ngayBaoCao: now,
    });

    const suCoDaTao = await SuCo.findById(suCoMoi._id)
      .populate('phong', 'maPhong')
      .lean();

    return NextResponse.json(
      {
        success: true,
        message: 'Báo cáo sự cố thành công',
        data: suCoDaTao,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, message: error.issues[0].message },
        { status: 400 }
      );
    }

    console.error('Error creating khach thue su co:', error);
    return NextResponse.json(
      { success: false, message: 'Có lỗi xảy ra khi tạo báo cáo sự cố' },
      { status: 500 }
    );
  }
}
