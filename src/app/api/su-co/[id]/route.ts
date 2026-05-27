import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { z } from 'zod';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import SuCo from '@/models/SuCo';
import { canManageOperationalData, ensurePhongWriteAccess, ensureSuCoAccess, ensureSuCoWriteAccess, getAccessibleTenantIds } from '@/lib/ownership';

const updateSuCoSchema = z.object({
  phong: z.string().optional(),
  khachThue: z.string().optional(),
  tieuDe: z.string().min(1, 'Tiêu đề là bắt buộc').optional(),
  moTa: z.string().min(1, 'Mô tả là bắt buộc').optional(),
  anhSuCo: z.array(z.string()).optional(),
  loaiSuCo: z.enum(['dienNuoc', 'noiThat', 'vesinh', 'anNinh', 'khac']).optional(),
  mucDoUuTien: z.enum(['thap', 'trungBinh', 'cao', 'khancap']).optional(),
  trangThai: z.enum(['moi', 'dangXuLy', 'daXong', 'daHuy']).optional(),
  nguoiXuLy: z.string().optional(),
  ghiChuXuLy: z.string().optional(),
});

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    await dbConnect();
    const { id } = await params;

    const access = await ensureSuCoAccess(id, session);
    if (!access) return NextResponse.json({ message: 'Sự cố không tồn tại' }, { status: 404 });

    const suCo = await SuCo.findById(id)
      .populate('phong', 'maPhong toaNha')
      .populate('khachThue', 'hoTen soDienThoai')
      .populate('nguoiXuLy', 'ten email');

    return NextResponse.json({ success: true, data: suCo });
  } catch (error) {
    console.error('Error fetching su co:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    if (!canManageOperationalData(session)) return NextResponse.json({ message: 'Admin chỉ được xem sự cố, không được cập nhật' }, { status: 403 });

    const body = await request.json();
    const validatedData = updateSuCoSchema.parse(body);
    await dbConnect();
    const { id } = await params;

    const access = await ensureSuCoWriteAccess(id, session);
    if (!access) return NextResponse.json({ message: 'Sự cố không tồn tại' }, { status: 404 });

    if (validatedData.phong) {
      const phongAccess = await ensurePhongWriteAccess(validatedData.phong, session);
      if (!phongAccess) return NextResponse.json({ message: 'Phòng không thuộc phạm vi quản lý của bạn' }, { status: 403 });
    }

    if (validatedData.khachThue) {
      const accessibleTenantIds = await getAccessibleTenantIds(session);
      if (!accessibleTenantIds?.includes(validatedData.khachThue)) {
        return NextResponse.json({ message: 'Khách thuê không thuộc phạm vi quản lý của bạn' }, { status: 403 });
      }
    }

    const suCoToUpdate = await SuCo.findById(id);
    if (!suCoToUpdate) return NextResponse.json({ message: 'Sự cố không tồn tại' }, { status: 404 });

    Object.assign(suCoToUpdate, validatedData);
    if (validatedData.trangThai === 'dangXuLy' && !suCoToUpdate.ngayXuLy) suCoToUpdate.ngayXuLy = new Date();
    if (validatedData.trangThai === 'daXong' && !suCoToUpdate.ngayHoanThanh) suCoToUpdate.ngayHoanThanh = new Date();
    await suCoToUpdate.save();

    const suCo = await SuCo.findById(id)
      .populate('phong', 'maPhong toaNha')
      .populate('khachThue', 'hoTen soDienThoai')
      .populate('nguoiXuLy', 'ten email');

    return NextResponse.json({ success: true, data: suCo, message: 'Sự cố đã được cập nhật thành công' });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ message: error.issues[0].message }, { status: 400 });
    console.error('Error updating su co:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    if (!canManageOperationalData(session)) return NextResponse.json({ message: 'Admin chỉ được xem sự cố, không được xóa' }, { status: 403 });
    await dbConnect();
    const { id } = await params;

    const access = await ensureSuCoWriteAccess(id, session);
    if (!access) return NextResponse.json({ message: 'Sự cố không tồn tại' }, { status: 404 });

    await SuCo.findByIdAndDelete(id);
    return NextResponse.json({ success: true, message: 'Sự cố đã được xóa thành công' });
  } catch (error) {
    console.error('Error deleting su co:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
