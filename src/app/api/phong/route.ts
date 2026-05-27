import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { z } from 'zod';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import Phong from '@/models/Phong';
import ToaNha from '@/models/ToaNha';
import HopDong from '@/models/HopDong';
import { updatePhongStatus } from '@/lib/status-utils';
import { canManageOperationalData, getAccessibleBuildingIds, isAdmin } from '@/lib/ownership';

const phongStatusEnum = z.enum(['trong', 'daDat', 'dangThue', 'baoTri']);
const phongStatusSchema = z.string().refine(
  (value) => phongStatusEnum.safeParse(value).success,
  { message: 'Trang thai phong khong hop le' }
);

const phongSchema = z.object({
  maPhong: z.string().min(1, 'Mã phòng là bắt buộc'),
  toaNha: z.string().min(1, 'Tòa nhà là bắt buộc'),
  tang: z.number().min(0, 'Tầng phải lớn hơn hoặc bằng 0'),
  dienTich: z.number().min(1, 'Diện tích phải lớn hơn 0'),
  giaThue: z.number().min(0, 'Giá thuê phải lớn hơn hoặc bằng 0'),
  tienCoc: z.number().min(0, 'Tiền cọc phải lớn hơn hoặc bằng 0'),
  moTa: z.string().optional(),
  anhPhong: z.array(z.string()).optional(),
  tienNghi: z.array(z.string()).optional(),
  trangThai: phongStatusSchema,
  soNguoiToiDa: z.number().min(1, 'Số người tối đa phải lớn hơn 0').max(10, 'Số người tối đa không được quá 10'),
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
    const toaNha = searchParams.get('toaNha') || '';
    const trangThai = searchParams.get('trangThai') || '';

    const query: Record<string, unknown> = {};

    const accessibleBuildingIds = await getAccessibleBuildingIds(session);
    if (!isAdmin(session)) {
      if (!accessibleBuildingIds?.length) {
        return NextResponse.json({ success: true, data: [], pagination: { page, limit, total: 0, totalPages: 0 } });
      }

      query.toaNha = toaNha ? toaNha : { $in: accessibleBuildingIds };
      if (toaNha && !accessibleBuildingIds.includes(toaNha)) {
        return NextResponse.json({ success: true, data: [], pagination: { page, limit, total: 0, totalPages: 0 } });
      }
    } else if (toaNha) {
      query.toaNha = toaNha;
    }

    if (search) {
      query.$or = [
        { maPhong: { $regex: search, $options: 'i' } },
        { moTa: { $regex: search, $options: 'i' } },
      ];
    }

    if (trangThai) {
      query.trangThai = trangThai;
    }

    const phongList = await Phong.find(query)
      .populate('toaNha', 'tenToaNha diaChi')
      .sort({ maPhong: 1 })
      .skip((page - 1) * limit)
      .limit(limit);

    await Promise.all(phongList.map((phong) => updatePhongStatus(phong._id.toString())));

    const updatedPhongList = await Phong.find(query)
      .populate('toaNha', 'tenToaNha diaChi')
      .sort({ maPhong: 1 })
      .skip((page - 1) * limit)
      .limit(limit);

    const phongListWithContracts = await Promise.all(
      updatedPhongList.map(async (phong) => {
        const hopDong = await HopDong.findOne({
          phong: phong._id,
          trangThai: 'hoatDong',
          ngayBatDau: { $lte: new Date() },
          ngayKetThuc: { $gte: new Date() },
        })
          .populate('khachThueId', 'hoTen soDienThoai')
          .populate('nguoiDaiDien', 'hoTen soDienThoai');

        return {
          ...phong.toObject(),
          hopDongHienTai: hopDong,
        };
      })
    );

    const total = await Phong.countDocuments(query);

    return NextResponse.json({
      success: true,
      data: phongListWithContracts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Error fetching phong:', error);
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
      return NextResponse.json({ message: 'Admin chỉ được xem danh sách phòng, không được tạo phòng' }, { status: 403 });
    }

    const body = await request.json();
    const validatedData = phongSchema.parse(body);

    await dbConnect();

    const toaNha = await ToaNha.findById(validatedData.toaNha);
    if (!toaNha) {
      return NextResponse.json({ message: 'Tòa nhà không tồn tại' }, { status: 400 });
    }

    if (toaNha.chuSoHuu.toString() !== session.user.id) {
      return NextResponse.json({ message: 'Bạn không có quyền tạo phòng cho tòa nhà này' }, { status: 403 });
    }

    const newPhong = new Phong({
      ...validatedData,
      anhPhong: validatedData.anhPhong || [],
      tienNghi: validatedData.tienNghi || [],
      trangThai: 'trong',
    });

    await newPhong.save();

    if (newPhong.trangThai !== validatedData.trangThai) {
      newPhong.trangThai = validatedData.trangThai as any;
      await newPhong.save();
    }

    await updatePhongStatus(newPhong._id.toString());
    await newPhong.populate('toaNha', 'tenToaNha diaChi');

    return NextResponse.json(
      {
        success: true,
        data: newPhong,
        message: 'Phòng đã được tạo thành công',
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ message: error.issues[0].message }, { status: 400 });
    }

    console.error('Error creating phong:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
