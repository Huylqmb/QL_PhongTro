import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import connectToDatabase from '@/lib/mongodb';
import HoaDon from '@/models/HoaDon';
import HopDong from '@/models/HopDong';
import { ensureHopDongAccess } from '@/lib/ownership';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const hopDongId = searchParams.get('hopDong');
    const thang = parseInt(searchParams.get('thang') || '1');
    const nam = parseInt(searchParams.get('nam') || new Date().getFullYear().toString());

    if (!hopDongId) {
      return NextResponse.json({ message: 'Thiếu ID hợp đồng' }, { status: 400 });
    }

    const hopDongAccess = await ensureHopDongAccess(hopDongId, session);
    if (!hopDongAccess) {
      return NextResponse.json({ message: 'Không có quyền truy cập hợp đồng này' }, { status: 403 });
    }

    const hopDongData = await HopDong.findById(hopDongId);
    if (!hopDongData) {
      return NextResponse.json({ message: 'Hợp đồng không tồn tại' }, { status: 404 });
    }

    const lastHoaDon = await HoaDon.findOne({
      hopDong: hopDongId,
      $or: [{ nam: { $lt: nam } }, { nam, thang: { $lt: thang } }],
    }).sort({ nam: -1, thang: -1 });

    let chiSoDienBanDau = 0;
    let chiSoNuocBanDau = 0;

    if (lastHoaDon) {
      chiSoDienBanDau = lastHoaDon.chiSoDienCuoiKy || 0;
      chiSoNuocBanDau = lastHoaDon.chiSoNuocCuoiKy || 0;
    } else {
      chiSoDienBanDau = hopDongData.chiSoDienBanDau || 0;
      chiSoNuocBanDau = hopDongData.chiSoNuocBanDau || 0;
    }

    return NextResponse.json({
      success: true,
      data: {
        chiSoDienBanDau,
        chiSoNuocBanDau,
        isFirstInvoice: !lastHoaDon,
        lastInvoiceMonth: lastHoaDon ? `${lastHoaDon.thang}/${lastHoaDon.nam}` : null,
      },
      message: lastHoaDon
        ? `Lấy chỉ số từ hóa đơn ${lastHoaDon.thang}/${lastHoaDon.nam}`
        : 'Lấy chỉ số ban đầu từ hợp đồng',
    });
  } catch (error) {
    console.error('Error fetching latest electricity reading:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
