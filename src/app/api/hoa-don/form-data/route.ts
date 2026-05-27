import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectToDatabase from '@/lib/mongodb';
import HopDong from '@/models/HopDong';
import Phong from '@/models/Phong';
import KhachThue from '@/models/KhachThue';
import { getAccessibleRoomIds, getAccessibleTenantIds, isAdmin } from '@/lib/ownership';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();

    const roomQuery: any = {};
    const hopDongQuery: any = { trangThai: 'hoatDong' };
    const tenantQuery: any = {};

    const accessibleRoomIds = await getAccessibleRoomIds(session);
    const accessibleTenantIds = await getAccessibleTenantIds(session);

    if (!isAdmin(session)) {
      if (!accessibleRoomIds?.length) {
        return NextResponse.json({ success: true, data: { hopDongList: [], phongList: [], khachThueList: [] } });
      }

      roomQuery._id = { $in: accessibleRoomIds };
      hopDongQuery.phong = { $in: accessibleRoomIds };
      tenantQuery._id = { $in: accessibleTenantIds || [] };
    }

    const phongList = await Phong.find(roomQuery)
      .select('maPhong toaNha tang dienTich giaThue trangThai')
      .sort({ maPhong: 1 });

    const khachThueList = await KhachThue.find(tenantQuery)
      .select('hoTen soDienThoai email trangThai chuSoHuu')
      .sort({ hoTen: 1 });

    const hopDongList = await HopDong.find(hopDongQuery)
      .select('maHopDong phong nguoiDaiDien giaThue giaDien giaNuoc phiDichVu ngayThanhToan trangThai chiSoDienBanDau chiSoNuocBanDau ngayBatDau ngayKetThuc')
      .sort({ maHopDong: 1 });

    return NextResponse.json({
      success: true,
      data: {
        hopDongList,
        phongList,
        khachThueList,
      },
    });
  } catch (error) {
    console.error('Error fetching form data:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
