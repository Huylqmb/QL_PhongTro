import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { z } from 'zod';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import HopDong from '@/models/HopDong';
import KhachThue from '@/models/KhachThue';
import { updatePhongStatus, updateAllKhachThueStatus } from '@/lib/status-utils';
import { canManageOperationalData, ensureHopDongAccess, ensureHopDongWriteAccess, ensurePhongWriteAccess, getAccessibleTenantIds } from '@/lib/ownership';

const phiDichVuSchema = z.object({
  ten: z.string().min(1, 'Tên dịch vụ là bắt buộc'),
  gia: z.number().min(0, 'Giá dịch vụ phải lớn hơn hoặc bằng 0'),
});

const hopDongSchema = z.object({
  maHopDong: z.string().min(1, 'Mã hợp đồng là bắt buộc'),
  phong: z.string().min(1, 'Phòng là bắt buộc'),
  khachThueId: z.array(z.string()).min(1, 'Phải có ít nhất 1 khách thuê'),
  nguoiDaiDien: z.string().min(1, 'Người đại diện là bắt buộc'),
  ngayBatDau: z.string().min(1, 'Ngày bắt đầu là bắt buộc'),
  ngayKetThuc: z.string().min(1, 'Ngày kết thúc là bắt buộc'),
  giaThue: z.number().min(0, 'Giá thuê phải lớn hơn hoặc bằng 0'),
  tienCoc: z.number().min(0, 'Tiền cọc phải lớn hơn hoặc bằng 0'),
  chuKyThanhToan: z.enum(['thang', 'quy', 'nam']),
  ngayThanhToan: z.number().min(1).max(31, 'Ngày thanh toán phải từ 1-31'),
  dieuKhoan: z.string().min(1, 'Điều khoản là bắt buộc'),
  giaDien: z.number().min(0, 'Giá điện phải lớn hơn hoặc bằng 0'),
  giaNuoc: z.number().min(0, 'Giá nước phải lớn hơn hoặc bằng 0'),
  chiSoDienBanDau: z.number().min(0, 'Chỉ số điện ban đầu phải lớn hơn hoặc bằng 0'),
  chiSoNuocBanDau: z.number().min(0, 'Chỉ số nước ban đầu phải lớn hơn hoặc bằng 0'),
  phiDichVu: z.array(phiDichVuSchema).optional(),
  fileHopDong: z.string().optional(),
  trangThai: z.enum(['hoatDong', 'hetHan', 'daHuy']).optional(),
});

const hopDongPartialSchema = hopDongSchema.partial();

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    await dbConnect();
    const { id } = await params;

    const access = await ensureHopDongAccess(id, session);
    if (!access) return NextResponse.json({ message: 'Hợp đồng không tồn tại' }, { status: 404 });

    const hopDong = await HopDong.findById(id)
      .populate({ path: 'phong', select: 'maPhong toaNha', populate: { path: 'toaNha', select: 'tenToaNha' } })
      .populate('khachThueId', 'hoTen soDienThoai')
      .populate('nguoiDaiDien', 'hoTen soDienThoai');

    return NextResponse.json({ success: true, data: hopDong });
  } catch (error) {
    console.error('Error fetching hop dong:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    if (!canManageOperationalData(session)) return NextResponse.json({ message: 'Admin chỉ được xem hợp đồng, không được cập nhật' }, { status: 403 });

    const body = await request.json();
    const validatedData = hopDongPartialSchema.parse(body);
    await dbConnect();
    const { id } = await params;

    const existingAccess = await ensureHopDongWriteAccess(id, session);
    if (!existingAccess) return NextResponse.json({ message: 'Hợp đồng không tồn tại' }, { status: 404 });

    const existingHopDong = await HopDong.findById(id);
    if (!existingHopDong) return NextResponse.json({ message: 'Hợp đồng không tồn tại' }, { status: 404 });

    const phongId = validatedData.phong || existingHopDong.phong.toString();
    const phongAccess = await ensurePhongWriteAccess(phongId, session);
    if (!phongAccess) return NextResponse.json({ message: 'Phòng không tồn tại hoặc không thuộc quyền quản lý của bạn' }, { status: 403 });

    const finalKhachThueIds =
      validatedData.khachThueId ||
      existingHopDong.khachThueId.map((tenantId: { toString(): string }) => tenantId.toString());
    const accessibleTenantIds = await getAccessibleTenantIds(session);
    if (finalKhachThueIds.some((tenantId) => !accessibleTenantIds?.includes(tenantId))) {
      return NextResponse.json({ message: 'Có khách thuê không thuộc phạm vi quản lý của bạn' }, { status: 403 });
    }

    const khachThueList = await KhachThue.find({ _id: { $in: finalKhachThueIds } });
    if (khachThueList.length !== finalKhachThueIds.length) {
      return NextResponse.json({ message: 'Một hoặc nhiều khách thuê không tồn tại' }, { status: 400 });
    }

    const nguoiDaiDien = validatedData.nguoiDaiDien || existingHopDong.nguoiDaiDien.toString();
    if (!finalKhachThueIds.includes(nguoiDaiDien)) {
      return NextResponse.json({ message: 'Người đại diện phải là một trong các khách thuê' }, { status: 400 });
    }

    const updateData: any = { ...validatedData };
    if (validatedData.ngayBatDau) updateData.ngayBatDau = new Date(validatedData.ngayBatDau);
    if (validatedData.ngayKetThuc) updateData.ngayKetThuc = new Date(validatedData.ngayKetThuc);

    const hopDong = await HopDong.findByIdAndUpdate(id, updateData, { new: true, runValidators: true })
      .populate({ path: 'phong', select: 'maPhong toaNha', populate: { path: 'toaNha', select: 'tenToaNha' } })
      .populate('khachThueId', 'hoTen soDienThoai')
      .populate('nguoiDaiDien', 'hoTen soDienThoai');

    await updatePhongStatus(phongId);
    await updateAllKhachThueStatus(
      Array.from(
        new Set([
          ...finalKhachThueIds,
          ...existingHopDong.khachThueId.map((tenantId: { toString(): string }) => tenantId.toString()),
        ])
      )
    );

    return NextResponse.json({ success: true, data: hopDong, message: 'Hợp đồng đã được cập nhật thành công' });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ message: error.issues[0].message }, { status: 400 });
    console.error('Error updating hop dong:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    if (!canManageOperationalData(session)) return NextResponse.json({ message: 'Admin chỉ được xem hợp đồng, không được xóa' }, { status: 403 });

    await dbConnect();
    const { id } = await params;

    const access = await ensureHopDongWriteAccess(id, session);
    if (!access) return NextResponse.json({ message: 'Hợp đồng không tồn tại' }, { status: 404 });

    const hopDong = await HopDong.findById(id);
    if (!hopDong) return NextResponse.json({ message: 'Hợp đồng không tồn tại' }, { status: 404 });

    const phongId = hopDong.phong.toString();
    const khachThueIds = hopDong.khachThueId.map((tenantId: { toString(): string }) => tenantId.toString());

    await HopDong.findByIdAndDelete(id);
    await updatePhongStatus(phongId);
    await updateAllKhachThueStatus(khachThueIds);

    return NextResponse.json({ success: true, message: 'Hợp đồng đã được xóa thành công' });
  } catch (error) {
    console.error('Error deleting hop dong:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
