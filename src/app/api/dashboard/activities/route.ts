import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/mongodb';
import HopDong from '@/models/HopDong';
import ThanhToan from '@/models/ThanhToan';
import SuCo from '@/models/SuCo';
import { getDashboardScope } from '@/lib/dashboard';

type ActivityStatusType = 'new' | 'success' | 'warning' | 'danger';
type ActivityType =
  | 'tenant_created'
  | 'contract_created'
  | 'payment_success'
  | 'issue_reported'
  | 'issue_completed';

interface DashboardActivity {
  id: string;
  type: ActivityType;
  title: string;
  description: string;
  statusLabel: string;
  statusType: ActivityStatusType;
  createdAt: string;
  toaNhaId: string | null;
  phongId: string | null;
}

interface PopulatedRoom {
  _id?: { toString(): string };
  maPhong?: string;
  toaNha?: { toString(): string } | string | null;
}

interface ContractActivitySource {
  _id: { toString(): string };
  ngayTao?: Date | string | null;
  nguoiDaiDien?: { hoTen?: string } | null;
  phong?: PopulatedRoom | null;
}

interface PaymentActivitySource {
  _id: { toString(): string };
  soTien: number;
  ngayThanhToan?: Date | string | null;
  ngayTao?: Date | string | null;
  hoaDon?: {
    phong?: PopulatedRoom | null;
  } | null;
}

interface IssueActivitySource {
  _id: { toString(): string };
  tieuDe: string;
  mucDoUuTien?: 'thap' | 'trungBinh' | 'cao' | 'khancap';
  trangThai?: string | null;
  ngayBaoCao?: Date | string | null;
  ngayTao?: Date | string | null;
  ngayCapNhat?: Date | string | null;
  phong?: PopulatedRoom | null;
}

function normalizeStatus(value?: string | null): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

function isCompletedIssueStatus(value?: string | null): boolean {
  const normalized = normalizeStatus(value);

  return ['da xong', 'hoan thanh', 'completed', 'done', 'resolved', 'closed'].includes(normalized);
}

function toISOStringSafe(value?: Date | string | null): string {
  if (!value) {
    return new Date().toISOString();
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString();
  }

  return date.toISOString();
}

function getToaNhaId(room?: PopulatedRoom | null): string | null {
  if (!room?.toaNha) return null;
  return room.toaNha.toString();
}

function getPhongId(room?: PopulatedRoom | null): string | null {
  if (!room?._id) return null;
  return room._id.toString();
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await dbConnect();

    const { searchParams } = new URL(request.url);
    const requestedLimit = Number.parseInt(searchParams.get('limit') || '5', 10);
    const limit = Number.isNaN(requestedLimit) ? 5 : Math.min(Math.max(requestedLimit, 1), 10);
    const scope = await getDashboardScope(session);

    if (!scope.isAdmin && !scope.roomIds?.length) {
      return NextResponse.json({ success: true, data: [] });
    }

    const roomFilter = scope.isAdmin ? {} : { phong: { $in: scope.roomIds } };
    const invoiceFilter = scope.isAdmin ? {} : { hoaDon: { $in: scope.invoiceIds } };
    const fetchLimit = limit * 3;

    const [contracts, payments, issues] = await Promise.all([
      HopDong.find(roomFilter)
        .select('nguoiDaiDien phong ngayTao')
        .populate('nguoiDaiDien', 'hoTen')
        .populate({
          path: 'phong',
          select: 'maPhong toaNha',
        })
        .sort({ ngayTao: -1 })
        .limit(fetchLimit)
        .lean<ContractActivitySource[]>(),

      ThanhToan.find(invoiceFilter)
        .select('hoaDon soTien ngayThanhToan ngayTao')
        .populate({
          path: 'hoaDon',
          select: 'phong',
          populate: {
            path: 'phong',
            select: 'maPhong toaNha',
          },
        })
        .sort({ ngayTao: -1 })
        .limit(fetchLimit)
        .lean<PaymentActivitySource[]>(),

      SuCo.find(roomFilter)
        .select('phong tieuDe mucDoUuTien trangThai ngayBaoCao ngayTao ngayCapNhat')
        .populate({
          path: 'phong',
          select: 'maPhong toaNha',
        })
        .sort({ ngayCapNhat: -1, ngayTao: -1 })
        .limit(fetchLimit)
        .lean<IssueActivitySource[]>(),
    ]);

    const contractActivities: DashboardActivity[] = contracts.map((contract) => {
      const room = contract.phong;
      const tenantName = contract.nguoiDaiDien?.hoTen || 'Khách thuê mới';

      return {
        id: `contract-${contract._id.toString()}`,
        type: 'tenant_created',
        title: 'Khách thuê mới đăng ký',
        description: `${tenantName} - Phòng ${room?.maPhong || 'N/A'}`,
        statusLabel: 'Mới',
        statusType: 'new',
        createdAt: toISOStringSafe(contract.ngayTao),
        toaNhaId: getToaNhaId(room),
        phongId: getPhongId(room),
      };
    });

    const paymentActivities: DashboardActivity[] = payments.map((payment) => {
      const room = payment.hoaDon?.phong;

      return {
        id: `payment-${payment._id.toString()}`,
        type: 'payment_success',
        title: 'Thanh toán thành công',
        description: `Phòng ${room?.maPhong || 'N/A'} - ${new Intl.NumberFormat('vi-VN').format(payment.soTien)} VNĐ`,
        statusLabel: 'Hoàn thành',
        statusType: 'success',
        createdAt: toISOStringSafe(payment.ngayTao ?? payment.ngayThanhToan),
        toaNhaId: getToaNhaId(room),
        phongId: getPhongId(room),
      };
    });

    const issueActivities: DashboardActivity[] = issues.flatMap((issue) => {
      const room = issue.phong;
      const isDanger = issue.mucDoUuTien === 'cao' || issue.mucDoUuTien === 'khancap';
      const rawStatus = issue.trangThai || '';
      const normalizedStatus = normalizeStatus(rawStatus);
      const isCompleted = isCompletedIssueStatus(rawStatus);

      console.log({
        rawStatus,
        normalizedStatus,
        isCompleted,
      });

      const results: DashboardActivity[] = [
        {
          id: `issue-reported-${issue._id.toString()}`,
          type: 'issue_reported',
          title: 'Báo cáo sự cố',
          description: `Phòng ${room?.maPhong || 'N/A'} - ${issue.tieuDe}`,
          statusLabel: 'Cần xử lý',
          statusType: isDanger ? 'danger' : 'warning',
          createdAt: toISOStringSafe(issue.ngayBaoCao ?? issue.ngayTao),
          toaNhaId: getToaNhaId(room),
          phongId: getPhongId(room),
        },
      ];

      if (isCompleted) {
        results.push({
          id: `issue-completed-${issue._id.toString()}`,
          type: 'issue_completed',
          title: 'Hoàn thành sửa chữa sự cố',
          description: `Phòng ${room?.maPhong || 'N/A'} - ${issue.tieuDe}`,
          statusLabel: 'Đã xong',
          statusType: 'success',
          createdAt: toISOStringSafe(issue.ngayCapNhat ?? issue.ngayBaoCao ?? issue.ngayTao),
          toaNhaId: getToaNhaId(room),
          phongId: getPhongId(room),
        });
      }

      return results;
    });

    const activities = [...contractActivities, ...paymentActivities, ...issueActivities]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);

    return NextResponse.json({ success: true, data: activities });
  } catch (error) {
    console.error('Error fetching dashboard activities:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
