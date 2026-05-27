import { Session } from 'next-auth';
import ToaNha from '@/models/ToaNha';
import Phong from '@/models/Phong';
import HopDong from '@/models/HopDong';
import HoaDon from '@/models/HoaDon';
import { hasSessionUser, isAdmin } from '@/lib/ownership';

export interface DashboardScope {
  isAdmin: boolean;
  userId: string;
  buildingIds: string[] | null;
  roomIds: string[] | null;
  contractIds: string[] | null;
  invoiceIds: string[] | null;
}

export interface DashboardStatsData {
  tongSoPhong: number;
  phongTrong: number;
  phongDangThue: number;
  phongBaoTri: number;
  doanhThuThang: number;
  doanhThuNam: number;
  hoaDonSapDenHan: number;
  suCoCanXuLy: number;
  hopDongSapHetHan: number;
}

export const EMPTY_DASHBOARD_STATS: DashboardStatsData = {
  tongSoPhong: 0,
  phongTrong: 0,
  phongDangThue: 0,
  phongBaoTri: 0,
  doanhThuThang: 0,
  doanhThuNam: 0,
  hoaDonSapDenHan: 0,
  suCoCanXuLy: 0,
  hopDongSapHetHan: 0,
};

export async function getDashboardScope(session: Session | null | undefined): Promise<DashboardScope> {
  if (!hasSessionUser(session)) {
    throw new Error('Unauthorized');
  }

  if (isAdmin(session)) {
    return {
      isAdmin: true,
      userId: session.user.id,
      buildingIds: null,
      roomIds: null,
      contractIds: null,
      invoiceIds: null,
    };
  }

  const userId = session.user.id;
  const buildingIds = (await ToaNha.find({ chuSoHuu: userId }).distinct('_id')).map((id) => id.toString());

  if (!buildingIds.length) {
    return {
      isAdmin: false,
      userId,
      buildingIds: [],
      roomIds: [],
      contractIds: [],
      invoiceIds: [],
    };
  }

  const roomIds = (await Phong.find({ toaNha: { $in: buildingIds } }).distinct('_id')).map((id) => id.toString());

  if (!roomIds.length) {
    return {
      isAdmin: false,
      userId,
      buildingIds,
      roomIds: [],
      contractIds: [],
      invoiceIds: [],
    };
  }

  const [contractIds, invoiceIds] = await Promise.all([
    HopDong.find({ phong: { $in: roomIds } }).distinct('_id'),
    HoaDon.find({ phong: { $in: roomIds } }).distinct('_id'),
  ]);

  return {
    isAdmin: false,
    userId,
    buildingIds,
    roomIds,
    contractIds: contractIds.map((id) => id.toString()),
    invoiceIds: invoiceIds.map((id) => id.toString()),
  };
}
