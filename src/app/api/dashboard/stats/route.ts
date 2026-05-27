import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import Phong from '@/models/Phong';
import HoaDon from '@/models/HoaDon';
import SuCo from '@/models/SuCo';
import HopDong from '@/models/HopDong';
import ThanhToan from '@/models/ThanhToan';
import { EMPTY_DASHBOARD_STATS, getDashboardScope } from '@/lib/dashboard';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await dbConnect();

    const currentDate = new Date();
    const currentMonth = currentDate.getMonth() + 1;
    const currentYear = currentDate.getFullYear();

    const roomQuery: Record<string, unknown> = {};
    const hoaDonQuery: Record<string, unknown> = {};
    const hopDongQuery: Record<string, unknown> = {};
    const suCoQuery: Record<string, unknown> = {};
    const thanhToanMatch: Record<string, unknown> = {};

    const scope = await getDashboardScope(session);

    if (!scope.isAdmin) {
      if (!scope.roomIds?.length) {
        return NextResponse.json({ success: true, data: EMPTY_DASHBOARD_STATS });
      }
      roomQuery._id = { $in: scope.roomIds };
      hoaDonQuery.phong = { $in: scope.roomIds };
      hopDongQuery.phong = { $in: scope.roomIds };
      suCoQuery.phong = { $in: scope.roomIds };
      thanhToanMatch.hoaDon = { $in: scope.invoiceIds || [] };
    }

    const totalPhong = await Phong.countDocuments(roomQuery);
    const phongTrong = await Phong.countDocuments({ ...roomQuery, trangThai: 'trong' });
    const phongDangThue = await Phong.countDocuments({ ...roomQuery, trangThai: 'dangThue' });
    const phongBaoTri = await Phong.countDocuments({ ...roomQuery, trangThai: 'baoTri' });

    const startOfMonth = new Date(currentYear, currentMonth - 1, 1);
    const endOfMonth = new Date(currentYear, currentMonth, 0, 23, 59, 59);
    const doanhThuThang = await ThanhToan.aggregate([
      { $match: { ...thanhToanMatch, ngayThanhToan: { $gte: startOfMonth, $lte: endOfMonth } } },
      { $group: { _id: null, total: { $sum: '$soTien' } } }
    ]);

    const startOfYear = new Date(currentYear, 0, 1);
    const endOfYear = new Date(currentYear, 11, 31, 23, 59, 59);
    const doanhThuNam = await ThanhToan.aggregate([
      { $match: { ...thanhToanMatch, ngayThanhToan: { $gte: startOfYear, $lte: endOfYear } } },
      { $group: { _id: null, total: { $sum: '$soTien' } } }
    ]);

    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const hoaDonSapDenHan = await HoaDon.countDocuments({ ...hoaDonQuery, hanThanhToan: { $lte: nextWeek }, trangThai: { $in: ['chuaThanhToan', 'daThanhToanMotPhan'] } });

    const suCoCanXuLy = await SuCo.countDocuments({ ...suCoQuery, trangThai: { $in: ['moi', 'dangXuLy'] } });

    const nextMonth = new Date();
    nextMonth.setDate(nextMonth.getDate() + 30);
    const hopDongSapHetHan = await HopDong.countDocuments({ ...hopDongQuery, ngayKetThuc: { $lte: nextMonth }, trangThai: 'hoatDong' });

    return NextResponse.json({
      success: true,
      data: {
        tongSoPhong: totalPhong,
        phongTrong,
        phongDangThue,
        phongBaoTri,
        doanhThuThang: doanhThuThang[0]?.total || 0,
        doanhThuNam: doanhThuNam[0]?.total || 0,
        hoaDonSapDenHan,
        suCoCanXuLy,
        hopDongSapHetHan,
      },
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
