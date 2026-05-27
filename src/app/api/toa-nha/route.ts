import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { z } from 'zod';
import mongoose from 'mongoose';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import ToaNha from '@/models/ToaNha';
import Phong from '@/models/Phong';
import { canManageOperationalData, getBuildingOwnershipFilter, isAdmin } from '@/lib/ownership';

const toaNghiEnum = z.enum(['wifi', 'camera', 'baoVe', 'giuXe', 'thangMay', 'sanPhoi', 'nhaVeSinhChung', 'khuBepChung']);

const toaNhaSchema = z.object({
  tenToaNha: z.string().min(1, 'Tên tòa nhà là bắt buộc'),
  diaChi: z.object({
    soNha: z.string().min(1, 'Số nhà là bắt buộc'),
    duong: z.string().min(1, 'Tên đường là bắt buộc'),
    phuong: z.string().min(1, 'Phường/xã là bắt buộc'),
    quan: z.string().min(1, 'Quận/huyện là bắt buộc'),
    thanhPho: z.string().min(1, 'Thành phố là bắt buộc'),
  }),
  moTa: z.string().optional(),
  tienNghiChung: z.array(toaNghiEnum).optional(),
  chuSoHuu: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await dbConnect();

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const search = searchParams.get('search') || '';

    const query: Record<string, unknown> = {
      ...getBuildingOwnershipFilter(session),
    };

    if (search) {
      query.$or = [
        { tenToaNha: { $regex: search, $options: 'i' } },
        { 'diaChi.duong': { $regex: search, $options: 'i' } },
        { 'diaChi.phuong': { $regex: search, $options: 'i' } },
      ];
    }

    let toaNhaQuery = ToaNha.find(query)
      .sort({ ngayTao: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    if (isAdmin(session)) {
      toaNhaQuery = toaNhaQuery.populate('chuSoHuu', 'ten email soDienThoai');
    }

    const toaNhaList = await toaNhaQuery;

    const toaNhaWithStats = await Promise.all(
      toaNhaList.map(async (toaNha) => {
        const tongSoPhong = await Phong.countDocuments({ toaNha: toaNha._id });
        const phongTrong = await Phong.countDocuments({ toaNha: toaNha._id, trangThai: 'trong' });
        const phongDangThue = await Phong.countDocuments({ toaNha: toaNha._id, trangThai: 'dangThue' });
        const phongDaDat = await Phong.countDocuments({ toaNha: toaNha._id, trangThai: 'daDat' });
        const phongBaoTri = await Phong.countDocuments({ toaNha: toaNha._id, trangThai: 'baoTri' });

        return {
          ...toaNha.toObject(),
          tongSoPhong,
          phongTrong,
          phongDangThue,
          phongDaDat,
          phongBaoTri,
        };
      })
    );

    const total = await ToaNha.countDocuments(query);

    return NextResponse.json({
      success: true,
      data: toaNhaWithStats,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Error fetching toa nha:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    if (!canManageOperationalData(session)) {
      return NextResponse.json({ message: 'Admin chỉ được giám sát danh sách tòa nhà, không được tạo tòa nhà' }, { status: 403 });
    }

    const body = await request.json();
    const validatedData = toaNhaSchema.parse(body);

    await dbConnect();

    const newToaNha = new ToaNha({
      tenToaNha: validatedData.tenToaNha,
      diaChi: validatedData.diaChi,
      moTa: validatedData.moTa,
      chuSoHuu: new mongoose.Types.ObjectId(session.user.id),
      tienNghiChung: validatedData.tienNghiChung || [],
    });

    await newToaNha.save();
    await newToaNha.populate('chuSoHuu', 'ten email soDienThoai');

    return NextResponse.json(
      {
        success: true,
        data: newToaNha,
        message: 'Tòa nhà đã được tạo thành công',
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ message: 'Validation error', details: error.issues }, { status: 400 });
    }

    console.error('Error creating toa nha:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
