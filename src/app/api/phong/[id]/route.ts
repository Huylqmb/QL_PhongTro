import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { z } from 'zod';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import Phong from '@/models/Phong';
import ToaNha from '@/models/ToaNha';
import { updatePhongStatus } from '@/lib/status-utils';
import { canManageOperationalData, ensurePhongAccess, ensurePhongWriteAccess } from '@/lib/ownership';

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
  soNguoiToiDa: z.number().min(1, 'Số người tối đa phải lớn hơn hoặc bằng 0').max(10, 'Số người tối đa không được quá 10'),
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

    const access = await ensurePhongAccess(id, session);
    if (!access) {
      return NextResponse.json({ message: 'Phòng không tồn tại' }, { status: 404 });
    }

    await updatePhongStatus(id);

    const phong = await Phong.findById(id).populate('toaNha', 'tenToaNha diaChi');

    return NextResponse.json({
      success: true,
      data: phong,
    });
  } catch (error) {
    console.error('Error fetching phong:', error);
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
      return NextResponse.json({ message: 'Admin chỉ được xem thông tin phòng, không được cập nhật' }, { status: 403 });
    }

    const body = await request.json();
    const validatedData = phongSchema.parse(body);

    await dbConnect();
    const { id } = await params;

    const access = await ensurePhongWriteAccess(id, session);
    if (!access) {
      return NextResponse.json({ message: 'Phòng không tồn tại' }, { status: 404 });
    }

    const toaNha = await ToaNha.findById(validatedData.toaNha);
    if (!toaNha) {
      return NextResponse.json({ message: 'Tòa nhà không tồn tại' }, { status: 400 });
    }

    if (toaNha.chuSoHuu.toString() !== session.user.id) {
      return NextResponse.json({ message: 'Bạn không có quyền cập nhật phòng cho tòa nhà này' }, { status: 403 });
    }

    const phong = await Phong.findByIdAndUpdate(
      id,
      {
        ...validatedData,
        anhPhong: validatedData.anhPhong || [],
        tienNghi: validatedData.tienNghi || [],
      },
      { new: true, runValidators: true }
    ).populate('toaNha', 'tenToaNha diaChi');

    await updatePhongStatus(id);

    const updatedPhong = await Phong.findById(id).populate('toaNha', 'tenToaNha diaChi');

    if (!updatedPhong) {
      return NextResponse.json({ message: 'Khong tim thay phong sau khi cap nhat' }, { status: 404 });
    }

    if (updatedPhong.trangThai !== validatedData.trangThai) {
      return NextResponse.json(
        {
          message: `Khong the cap nhat trang thai phong sang "${validatedData.trangThai}". Trang thai hien tai sau khi doi chieu du lieu la "${updatedPhong.trangThai}".`,
          data: updatedPhong,
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      data: phong,
      message: 'Phòng đã được cập nhật thành công',
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ message: error.issues[0].message }, { status: 400 });
    }

    console.error('Error updating phong:', error);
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
      return NextResponse.json({ message: 'Admin chỉ được xem thông tin phòng, không được xóa' }, { status: 403 });
    }

    await dbConnect();
    const { id } = await params;

    const access = await ensurePhongWriteAccess(id, session);
    if (!access) {
      return NextResponse.json({ message: 'Phòng không tồn tại' }, { status: 404 });
    }

    await Phong.findByIdAndDelete(id);

    return NextResponse.json({
      success: true,
      message: 'Phòng đã được xóa thành công',
    });
  } catch (error) {
    console.error('Error deleting phong:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
