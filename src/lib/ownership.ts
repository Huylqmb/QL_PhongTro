import { Session } from 'next-auth';
import mongoose from 'mongoose';
import ToaNha from '@/models/ToaNha';
import Phong from '@/models/Phong';
import HopDong from '@/models/HopDong';
import HoaDon from '@/models/HoaDon';
import KhachThue from '@/models/KhachThue';
import SuCo from '@/models/SuCo';
import ChiSoDienNuoc from '@/models/ChiSoDienNuoc';
import ThanhToan from '@/models/ThanhToan';

const toObjectId = (value: string) => new mongoose.Types.ObjectId(value);

export function isAdminRole(role: string | null | undefined): boolean {
  return role === 'admin';
}

export function isReadOnlyAdminRole(role: string | null | undefined): boolean {
  return isAdminRole(role);
}

export function canAccessOperationalPages(role: string | null | undefined): boolean {
  return !!role && !isAdminRole(role);
}

export function canRenderOperationalActions(role: string | null | undefined): boolean {
  return canAccessOperationalPages(role);
}

export function hasSessionUser(session: Session | null | undefined): session is Session {
  return !!session?.user?.id && !!session.user.role;
}

export function isAdmin(session: Session | null | undefined): boolean {
  return hasSessionUser(session) && isAdminRole(session.user.role);
}

export function canManageOperationalData(session: Session | null | undefined): boolean {
  return hasSessionUser(session) && session.user.role !== 'admin';
}

export function getSessionUserId(session: Session | null | undefined) {
  return hasSessionUser(session) ? session.user.id : '';
}

export function getBuildingOwnershipFilter(session: Session | null | undefined) {
  if (isAdmin(session)) {
    return {};
  }

  return {
    chuSoHuu: toObjectId(getSessionUserId(session)),
  };
}

export async function getAccessibleBuildingIds(session: Session | null | undefined) {
  if (isAdmin(session)) {
    return null;
  }

  const buildingIds = await ToaNha.find(getBuildingOwnershipFilter(session)).distinct('_id');
  return buildingIds.map((id) => id.toString());
}

export async function getAccessibleRoomIds(session: Session | null | undefined) {
  if (isAdmin(session)) {
    return null;
  }

  const buildingIds = await getAccessibleBuildingIds(session);
  if (!buildingIds?.length) {
    return [];
  }

  const roomIds = await Phong.find({ toaNha: { $in: buildingIds } }).distinct('_id');
  return roomIds.map((id) => id.toString());
}

export async function getAccessibleContractIds(session: Session | null | undefined) {
  if (isAdmin(session)) {
    return null;
  }

  const roomIds = await getAccessibleRoomIds(session);
  if (!roomIds?.length) {
    return [];
  }

  const contractIds = await HopDong.find({ phong: { $in: roomIds } }).distinct('_id');
  return contractIds.map((id) => id.toString());
}

export async function getAccessibleTenantIds(session: Session | null | undefined) {
  if (isAdmin(session)) {
    return null;
  }

  const userId = getSessionUserId(session);
  const roomIds = await getAccessibleRoomIds(session);
  const directTenantIds = await KhachThue.find({ chuSoHuu: userId }).distinct('_id');
  const contractTenantIds = roomIds?.length
    ? await HopDong.find({ phong: { $in: roomIds } }).distinct('khachThueId')
    : [];

  return Array.from(
    new Set([...directTenantIds, ...contractTenantIds].map((id) => id.toString()))
  );
}

export async function getAccessibleInvoiceIds(session: Session | null | undefined) {
  if (isAdmin(session)) {
    return null;
  }

  const roomIds = await getAccessibleRoomIds(session);
  if (!roomIds?.length) {
    return [];
  }

  const invoiceIds = await HoaDon.find({ phong: { $in: roomIds } }).distinct('_id');
  return invoiceIds.map((id) => id.toString());
}

export async function ensureToaNhaAccess(id: string, session: Session | null | undefined) {
  if (isAdmin(session)) {
    return ToaNha.findById(id);
  }

  return ToaNha.findOne({
    _id: id,
    chuSoHuu: getSessionUserId(session),
  });
}

export async function ensureToaNhaWriteAccess(id: string, session: Session | null | undefined) {
  if (!canManageOperationalData(session)) {
    return null;
  }

  return ToaNha.findOne({
    _id: id,
    chuSoHuu: getSessionUserId(session),
  });
}

export async function ensurePhongAccess(id: string, session: Session | null | undefined) {
  const phong = await Phong.findById(id).populate('toaNha', 'chuSoHuu');

  if (!phong) {
    return null;
  }

  if (isAdmin(session)) {
    return phong;
  }

  const ownerId =
    typeof phong.toaNha === 'object' && phong.toaNha && 'chuSoHuu' in phong.toaNha
      ? String((phong.toaNha as { chuSoHuu: mongoose.Types.ObjectId }).chuSoHuu)
      : '';

  return ownerId === getSessionUserId(session) ? phong : null;
}

export async function ensurePhongWriteAccess(id: string, session: Session | null | undefined) {
  if (!canManageOperationalData(session)) {
    return null;
  }

  const phong = await Phong.findById(id).populate('toaNha', 'chuSoHuu');

  if (!phong) {
    return null;
  }

  const ownerId =
    typeof phong.toaNha === 'object' && phong.toaNha && 'chuSoHuu' in phong.toaNha
      ? String((phong.toaNha as { chuSoHuu: mongoose.Types.ObjectId }).chuSoHuu)
      : '';

  return ownerId === getSessionUserId(session) ? phong : null;
}

export async function ensureHopDongAccess(id: string, session: Session | null | undefined) {
  const hopDong = await HopDong.findById(id).populate({
    path: 'phong',
    select: 'toaNha',
    populate: {
      path: 'toaNha',
      select: 'chuSoHuu',
    },
  });

  if (!hopDong) {
    return null;
  }

  if (isAdmin(session)) {
    return hopDong;
  }

  const phong = hopDong.phong as unknown as { toaNha?: { chuSoHuu?: mongoose.Types.ObjectId } };
  const ownerId = phong?.toaNha?.chuSoHuu ? String(phong.toaNha.chuSoHuu) : '';

  return ownerId === getSessionUserId(session) ? hopDong : null;
}

export async function ensureHopDongWriteAccess(id: string, session: Session | null | undefined) {
  if (!canManageOperationalData(session)) {
    return null;
  }

  const hopDong = await HopDong.findById(id).populate({
    path: 'phong',
    select: 'toaNha',
    populate: {
      path: 'toaNha',
      select: 'chuSoHuu',
    },
  });

  if (!hopDong) {
    return null;
  }

  const phong = hopDong.phong as unknown as { toaNha?: { chuSoHuu?: mongoose.Types.ObjectId } };
  const ownerId = phong?.toaNha?.chuSoHuu ? String(phong.toaNha.chuSoHuu) : '';

  return ownerId === getSessionUserId(session) ? hopDong : null;
}

export async function ensureHoaDonAccess(id: string, session: Session | null | undefined) {
  const hoaDon = await HoaDon.findById(id).populate({
    path: 'phong',
    select: 'toaNha',
    populate: {
      path: 'toaNha',
      select: 'chuSoHuu',
    },
  });

  if (!hoaDon) {
    return null;
  }

  if (isAdmin(session)) {
    return hoaDon;
  }

  const phong = hoaDon.phong as unknown as { toaNha?: { chuSoHuu?: mongoose.Types.ObjectId } };
  const ownerId = phong?.toaNha?.chuSoHuu ? String(phong.toaNha.chuSoHuu) : '';

  return ownerId === getSessionUserId(session) ? hoaDon : null;
}

export async function ensureHoaDonWriteAccess(id: string, session: Session | null | undefined) {
  if (!canManageOperationalData(session)) {
    return null;
  }

  const hoaDon = await HoaDon.findById(id).populate({
    path: 'phong',
    select: 'toaNha',
    populate: {
      path: 'toaNha',
      select: 'chuSoHuu',
    },
  });

  if (!hoaDon) {
    return null;
  }

  const phong = hoaDon.phong as unknown as { toaNha?: { chuSoHuu?: mongoose.Types.ObjectId } };
  const ownerId = phong?.toaNha?.chuSoHuu ? String(phong.toaNha.chuSoHuu) : '';

  return ownerId === getSessionUserId(session) ? hoaDon : null;
}

export async function ensureKhachThueAccess(id: string, session: Session | null | undefined) {
  const khachThue = await KhachThue.findById(id);

  if (!khachThue) {
    return null;
  }

  if (isAdmin(session)) {
    return khachThue;
  }

  if (khachThue.chuSoHuu && String(khachThue.chuSoHuu) === getSessionUserId(session)) {
    return khachThue;
  }

  const accessibleTenantIds = await getAccessibleTenantIds(session);
  return accessibleTenantIds?.includes(id) ? khachThue : null;
}

export async function ensureKhachThueWriteAccess(id: string, session: Session | null | undefined) {
  if (!canManageOperationalData(session)) {
    return null;
  }

  const khachThue = await KhachThue.findById(id);

  if (!khachThue) {
    return null;
  }

  if (khachThue.chuSoHuu && String(khachThue.chuSoHuu) === getSessionUserId(session)) {
    return khachThue;
  }

  const accessibleTenantIds = await getAccessibleTenantIds(session);
  return accessibleTenantIds?.includes(id) ? khachThue : null;
}

export async function ensureSuCoAccess(id: string, session: Session | null | undefined) {
  const suCo = await SuCo.findById(id).populate({
    path: 'phong',
    select: 'toaNha',
    populate: {
      path: 'toaNha',
      select: 'chuSoHuu',
    },
  });

  if (!suCo) {
    return null;
  }

  if (isAdmin(session)) {
    return suCo;
  }

  const phong = suCo.phong as unknown as { toaNha?: { chuSoHuu?: mongoose.Types.ObjectId } };
  const ownerId = phong?.toaNha?.chuSoHuu ? String(phong.toaNha.chuSoHuu) : '';

  return ownerId === getSessionUserId(session) ? suCo : null;
}

export async function ensureSuCoWriteAccess(id: string, session: Session | null | undefined) {
  if (!canManageOperationalData(session)) {
    return null;
  }

  const suCo = await SuCo.findById(id).populate({
    path: 'phong',
    select: 'toaNha',
    populate: {
      path: 'toaNha',
      select: 'chuSoHuu',
    },
  });

  if (!suCo) {
    return null;
  }

  const phong = suCo.phong as unknown as { toaNha?: { chuSoHuu?: mongoose.Types.ObjectId } };
  const ownerId = phong?.toaNha?.chuSoHuu ? String(phong.toaNha.chuSoHuu) : '';

  return ownerId === getSessionUserId(session) ? suCo : null;
}

export async function ensureChiSoAccess(id: string, session: Session | null | undefined) {
  const chiSo = await ChiSoDienNuoc.findById(id).populate({
    path: 'phong',
    select: 'toaNha',
    populate: {
      path: 'toaNha',
      select: 'chuSoHuu',
    },
  });

  if (!chiSo) {
    return null;
  }

  if (isAdmin(session)) {
    return chiSo;
  }

  const phong = chiSo.phong as unknown as { toaNha?: { chuSoHuu?: mongoose.Types.ObjectId } };
  const ownerId = phong?.toaNha?.chuSoHuu ? String(phong.toaNha.chuSoHuu) : '';

  return ownerId === getSessionUserId(session) ? chiSo : null;
}

export async function ensureChiSoWriteAccess(id: string, session: Session | null | undefined) {
  if (!canManageOperationalData(session)) {
    return null;
  }

  const chiSo = await ChiSoDienNuoc.findById(id).populate({
    path: 'phong',
    select: 'toaNha',
    populate: {
      path: 'toaNha',
      select: 'chuSoHuu',
    },
  });

  if (!chiSo) {
    return null;
  }

  const phong = chiSo.phong as unknown as { toaNha?: { chuSoHuu?: mongoose.Types.ObjectId } };
  const ownerId = phong?.toaNha?.chuSoHuu ? String(phong.toaNha.chuSoHuu) : '';

  return ownerId === getSessionUserId(session) ? chiSo : null;
}

export async function ensureThanhToanAccess(id: string, session: Session | null | undefined) {
  const thanhToan = await ThanhToan.findById(id).populate({
    path: 'hoaDon',
    select: 'phong',
    populate: {
      path: 'phong',
      select: 'toaNha',
      populate: {
        path: 'toaNha',
        select: 'chuSoHuu',
      },
    },
  });

  if (!thanhToan) {
    return null;
  }

  if (isAdmin(session)) {
    return thanhToan;
  }

  const hoaDon = thanhToan.hoaDon as unknown as {
    phong?: { toaNha?: { chuSoHuu?: mongoose.Types.ObjectId } };
  };
  const ownerId = hoaDon?.phong?.toaNha?.chuSoHuu ? String(hoaDon.phong.toaNha.chuSoHuu) : '';

  return ownerId === getSessionUserId(session) ? thanhToan : null;
}

export async function ensureThanhToanWriteAccess(id: string, session: Session | null | undefined) {
  if (!canManageOperationalData(session)) {
    return null;
  }

  const thanhToan = await ThanhToan.findById(id).populate({
    path: 'hoaDon',
    select: 'phong',
    populate: {
      path: 'phong',
      select: 'toaNha',
      populate: {
        path: 'toaNha',
        select: 'chuSoHuu',
      },
    },
  });

  if (!thanhToan) {
    return null;
  }

  const hoaDon = thanhToan.hoaDon as unknown as {
    phong?: { toaNha?: { chuSoHuu?: mongoose.Types.ObjectId } };
  };
  const ownerId = hoaDon?.phong?.toaNha?.chuSoHuu ? String(hoaDon.phong.toaNha.chuSoHuu) : '';

  return ownerId === getSessionUserId(session) ? thanhToan : null;
}
