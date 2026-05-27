import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { z } from 'zod';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import ToaNha from '@/models/ToaNha';
import Phong from '@/models/Phong';
import { canManageOperationalData, ensureToaNhaAccess, ensureToaNhaWriteAccess, isAdmin } from '@/lib/ownership';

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
  tienNghiChung: z.array(z.string()).optional(),
  chuSoHuu: z.string().optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await dbConnect();
    const { id } = await params;

    const access = await ensureToaNhaAccess(id, session);
    if (!access) {
      return NextResponse.json({ message: 'Tòa nhà không tồn tại' }, { status: 404 });
    }

    let toaNhaQuery = ToaNha.findById(id);
    if (isAdmin(session)) {
      toaNhaQuery = toaNhaQuery.populate('chuSoHuu', 'ten email soDienThoai');
    }

    const toaNha = await toaNhaQuery;
    if (!toaNha) {
      return NextResponse.json({ message: 'Tòa nhà không tồn tại' }, { status: 404 });
    }

    const phongCount = await Phong.countDocuments({ toaNha: id });

    return NextResponse.json({
      success: true,
      data: {
        ...toaNha.toObject(),
        tongSoPhong: phongCount,
      },
    });
  } catch (error) {
    console.error('Error fetching toa nha:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    if (!canManageOperationalData(session)) {
      return NextResponse.json({ message: 'Admin chỉ được xem thông tin tòa nhà, không được cập nhật' }, { status: 403 });
    }

    const body = await request.json();
    const validatedData = toaNhaSchema.parse(body);

    await dbConnect();
    const { id } = await params;

    const access = await ensureToaNhaWriteAccess(id, session);
    if (!access) {
      return NextResponse.json({ message: 'Tòa nhà không tồn tại' }, { status: 404 });
    }

    const updatedToaNha = await ToaNha.findByIdAndUpdate(
      id,
      {
        tenToaNha: validatedData.tenToaNha,
        diaChi: validatedData.diaChi,
        moTa: validatedData.moTa,
        tienNghiChung: validatedData.tienNghiChung || [],
      },
      {
        new: true,
        runValidators: true,
      }
    ).populate('chuSoHuu', 'ten email soDienThoai');

    const phongCount = await Phong.countDocuments({ toaNha: id });

    return NextResponse.json({
      success: true,
      data: {
        ...updatedToaNha!.toObject(),
        tongSoPhong: phongCount,
      },
      message: 'Tòa nhà đã được cập nhật thành công',
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ message: error.issues[0].message }, { status: 400 });
    }

    console.error('Error updating toa nha:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    if (!canManageOperationalData(session)) {
      return NextResponse.json({ message: 'Admin chỉ được xem thông tin tòa nhà, không được xóa' }, { status: 403 });
    }

    await dbConnect();
    const { id } = await params;

    const access = await ensureToaNhaWriteAccess(id, session);
    if (!access) {
      return NextResponse.json({ message: 'Tòa nhà không tồn tại' }, { status: 404 });
    }

    const roomCount = await Phong.countDocuments({ toaNha: id });
    if (roomCount > 0) {
      return NextResponse.json(
        { message: 'Không thể xóa tòa nhà có phòng. Vui lòng xóa tất cả phòng trước.' },
        { status: 400 }
      );
    }

    await ToaNha.findByIdAndDelete(id);

    return NextResponse.json({
      success: true,
      message: 'Tòa nhà đã được xóa thành công',
    });
  } catch (error) {
    console.error('Error deleting toa nha:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
