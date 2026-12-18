import "server-only";
import type { OwnerNotification } from "@/features/notifications/schemas";
import {
  MAINTENANCE_CATEGORY_LABELS,
  type MaintenanceCategoryValue,
} from "@/features/maintenance/schemas";
import {
  formatManilaDate,
  manilaDateTimeToUtc,
  toManilaDate,
} from "@/lib/dates";
import {
  formatPhpCurrency,
  parseMoneyDecimal,
  subtractMoney,
} from "@/lib/money";
import { ensureOwnerRecord } from "@/server/db/owner-record";
import { getDatabase } from "@/server/db/client";

export type { OwnerNotification };

/**
 * Projects Owner-scoped notifications at read time from an explicit allowlist of
 * security/audit events and explicit configuration states, joined with read state.
 */
export async function listOwnerNotifications(
  ownerUserId: string,
): Promise<OwnerNotification[]> {
  const db = getDatabase();
  const todayManila = toManilaDate(new Date());
  const todayStartUtc = manilaDateTimeToUtc(todayManila, "00:00");

  const [readRows, dismissedRows] = await Promise.all([
    db.notificationRead.findMany({
      where: { ownerUserId },
      select: { notificationKey: true, readAt: true },
    }),
    db.notificationDismissal.findMany({
      where: { ownerUserId },
      select: { notificationKey: true },
    }),
  ]);

  const dismissedKeys = new Set(
    dismissedRows.map((row) => row.notificationKey),
  );
  const readMap = new Map(
    readRows.map((row) => [row.notificationKey, row.readAt.toISOString()]),
  );

  const dismissedBookingRequestIds: string[] = [];
  const dismissedMaintenanceIds: string[] = [];
  const dismissedResetEventIds: string[] = [];
  let dismissedInvoiceCount = 0;

  for (const key of dismissedKeys) {
    if (key.startsWith("booking_request:pending:")) {
      const id = key.slice("booking_request:pending:".length);
      if (id) dismissedBookingRequestIds.push(id);
    } else if (key.startsWith("maintenance:urgent:")) {
      const id = key.slice("maintenance:urgent:".length);
      if (id) dismissedMaintenanceIds.push(id);
    } else if (key.startsWith("sec:")) {
      const id = key.slice("sec:".length);
      if (id) dismissedResetEventIds.push(id);
    } else if (key.startsWith("invoice:overdue:")) {
      dismissedInvoiceCount += 1;
    }
  }

  const invoiceTake = Math.min(200, 25 + dismissedInvoiceCount);

  const [
    completedResets,
    overdueInvoices,
    pendingBookingRequests,
    urgentMaintenance,
  ] = await Promise.all([
    db.securityEvent.findMany({
      where: {
        ownerUserId,
        action: "RESET_COMPLETED",
        ...(dismissedResetEventIds.length > 0
          ? { id: { notIn: dismissedResetEventIds } }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, createdAt: true },
    }),
    db.invoice.findMany({
      where: {
        ownerUserId,
        status: { in: ["ISSUED", "PARTIALLY_PAID"] },
        dueDate: { lt: todayStartUtc },
      },
      orderBy: { dueDate: "asc" },
      take: invoiceTake,
      select: {
        id: true,
        invoiceNumber: true,
        dueDate: true,
        totalAmount: true,
        paidAmount: true,
        updatedAt: true,
      },
    }),
    db.bookingRequest.findMany({
      where: {
        ownerUserId,
        status: "PENDING",
        ...(dismissedBookingRequestIds.length > 0
          ? { id: { notIn: dismissedBookingRequestIds } }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        referenceCode: true,
        scope: true,
        checkInDateManila: true,
        checkOutDateManila: true,
        createdAt: true,
        room: { select: { title: true } },
      },
    }),
    db.maintenanceRequest.findMany({
      where: {
        ownerUserId,
        archivedAt: null,
        priority: "URGENT",
        status: { in: ["OPEN", "IN_PROGRESS"] },
        ...(dismissedMaintenanceIds.length > 0
          ? { id: { notIn: dismissedMaintenanceIds } }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        category: true,
        createdAt: true,
        room: { select: { title: true } },
        bed: { select: { number: true } },
      },
    }),
  ]);

  const items: OwnerNotification[] = [];

  let overdueAdded = 0;
  for (const invoice of overdueInvoices) {
    if (overdueAdded >= 25) break;
    const dueManila = toManilaDate(invoice.dueDate);
    const key = `invoice:overdue:${invoice.id}:${dueManila}`;
    if (dismissedKeys.has(key)) continue;
    overdueAdded += 1;
    const balanceCentavos = subtractMoney(
      parseMoneyDecimal(invoice.totalAmount.toString()),
      parseMoneyDecimal(invoice.paidAmount.toString()),
    );
    const readAt = readMap.get(key) ?? null;
    items.push({
      key,
      title: "Overdue invoice",
      message: `${invoice.invoiceNumber ?? "Invoice"} (${formatPhpCurrency(balanceCentavos)}) was due ${formatManilaDate(dueManila)}.`,
      destination: `/billing?invoiceId=${invoice.id}`,
      tone: "warning",
      createdAt: invoice.updatedAt.toISOString(),
      read: readAt !== null,
      readAt,
    });
  }

  for (const request of pendingBookingRequests) {
    const key = `booking_request:pending:${request.id}`;
    const readAt = readMap.get(key) ?? null;
    items.push({
      key,
      title: "New booking request",
      message: `${request.room.title} (${
        request.scope === "WHOLE_ROOM" ? "Whole room" : "Per bed"
      })\n${formatManilaDate(request.checkInDateManila)} to ${formatManilaDate(
        request.checkOutDateManila,
      )} (${request.referenceCode})`,
      destination: `/transients/requests/${request.id}`,
      tone: "info",
      createdAt: request.createdAt.toISOString(),
      read: readAt !== null,
      readAt,
    });
  }

  for (const item of urgentMaintenance) {
    const key = `maintenance:urgent:${item.id}`;
    const readAt = readMap.get(key) ?? null;
    const categoryLabel =
      MAINTENANCE_CATEGORY_LABELS[item.category as MaintenanceCategoryValue] ??
      "Maintenance";
    const location = item.bed
      ? `${item.room.title} (Bed ${item.bed.number})`
      : item.room.title;
    items.push({
      key,
      title: "Urgent maintenance",
      message: `${location} (${categoryLabel}) requires attention.`,
      destination: `/maintenance?requestId=${item.id}`,
      tone: "warning",
      createdAt: item.createdAt.toISOString(),
      read: readAt !== null,
      readAt,
    });
  }

  for (const event of completedResets) {
    const key = `sec:${event.id}`;
    const readAt = readMap.get(key) ?? null;
    items.push({
      key,
      title: "Your password was updated",
      message: "Completed via verified email code recovery.",
      destination: "/auth/reset-password",
      tone: "success",
      createdAt: event.createdAt.toISOString(),
      read: readAt !== null,
      readAt,
    });
  }

  return items.filter((item) => !dismissedKeys.has(item.key));
}

export async function markOwnerNotificationsRead(
  ownerUserId: string,
  keys: string[],
): Promise<void> {
  if (keys.length === 0) return;
  const db = getDatabase();
  const uniqueKeys = [...new Set(keys)].slice(0, 50);

  await db.$transaction(async (tx) => {
    await ensureOwnerRecord(tx, ownerUserId);
    for (const notificationKey of uniqueKeys) {
      await tx.notificationRead.upsert({
        where: {
          ownerUserId_notificationKey: { ownerUserId, notificationKey },
        },
        update: {},
        create: { ownerUserId, notificationKey },
      });
    }
  });
}

export async function markOwnerNotificationsUnread(
  ownerUserId: string,
  keys: string[],
): Promise<void> {
  if (keys.length === 0) return;
  const db = getDatabase();
  const uniqueKeys = [...new Set(keys)].slice(0, 50);

  await db.notificationRead.deleteMany({
    where: {
      ownerUserId,
      notificationKey: { in: uniqueKeys },
    },
  });
}

export async function deleteOwnerNotifications(
  ownerUserId: string,
  keys: string[],
): Promise<void> {
  if (keys.length === 0) return;
  const db = getDatabase();
  const uniqueKeys = [...new Set(keys)].slice(0, 50);

  await db.$transaction(async (tx) => {
    await ensureOwnerRecord(tx, ownerUserId);
    for (const notificationKey of uniqueKeys) {
      await tx.notificationDismissal.upsert({
        where: {
          ownerUserId_notificationKey: { ownerUserId, notificationKey },
        },
        update: {},
        create: { ownerUserId, notificationKey },
      });
    }
    await tx.notificationRead.deleteMany({
      where: {
        ownerUserId,
        notificationKey: { in: uniqueKeys },
      },
    });
  });
}
