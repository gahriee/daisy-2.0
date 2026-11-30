import { computeTransientStayUtcBounds } from "@/features/transients/calculations";
import type {
  AllocationScopeValue,
  GuestSexValue,
  PublicPublishedRoomDto,
} from "@/features/transients/schemas";
import { addManilaDays, isValidManilaDate } from "@/lib/dates";
import { parseMoneyDecimal } from "@/lib/money";

export type GallerySlide = {
  id: string;
  url: string;
  caption: string | null;
};

export type RoomAvailabilityStatus = {
  available: boolean;
  label: string;
  detail: string;
  tone: "success" | "neutral" | "warning";
};

export type PublicAvailabilityFilter = "ALL" | "AVAILABLE";

export type PublicSortOption =
  "RECOMMENDED" | "PRICE_ASC" | "PRICE_DESC" | "CAPACITY_DESC";

export type PublicStaySelection = {
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
};

/**
 * Builds the ordered photo list for a published room, placing its preview cover
 * image first (when distinct from gallery entries) followed by gallery shots.
 */
export function buildRoomGallerySlides(
  room: PublicPublishedRoomDto,
): GallerySlide[] {
  const slides: GallerySlide[] = [];
  const seenUrls = new Set<string>();

  if (room.previewImageUrl) {
    seenUrls.add(room.previewImageUrl);
    slides.push({
      id: `${room.roomId}-preview`,
      url: room.previewImageUrl,
      caption: null,
    });
  }

  for (const image of room.galleryImages) {
    if (seenUrls.has(image.url)) continue;
    seenUrls.add(image.url);
    slides.push(image);
  }

  return slides;
}

/**
 * Formats an `HH:mm` stay schedule time into 12-hour guest-facing display copy.
 */
export function formatStayTime(hhmm: string): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!match) return "";
  const hour24 = Number(match[1]);
  const minute = match[2];
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${minute} ${period}`;
}

export function getScopeLabel(scope: AllocationScopeValue): string {
  return scope === "WHOLE_ROOM" ? "Private room" : "Bed space (per head)";
}

export function getGuestSexLabel(sex: GuestSexValue): string {
  return sex === "MALE" ? "Male" : "Female";
}

export function formatGuestsSummary(adults: number, children: number): string {
  const adultPart = `${adults} ${adults === 1 ? "adult" : "adults"}`;
  if (children <= 0) {
    return adultPart;
  }
  const childPart = `${children} ${children === 1 ? "child" : "children"}`;
  return `${adultPart}, ${childPart}`;
}

/**
 * Parses URL search parameters into a safe, bounded When/Who selection,
 * falling back to default tomorrow stay dates when invalid or missing.
 */
export function parsePublicStaySearchParams(
  raw: Record<string, string | string[] | undefined>,
  defaults: { checkInDateManila: string; checkOutDateManila: string },
): PublicStaySelection {
  const readOne = (key: string): string | undefined => {
    const val = raw[key];
    return Array.isArray(val) ? val[0] : val;
  };

  const rawIn = readOne("checkIn")?.trim() ?? "";
  const rawOut = readOne("checkOut")?.trim() ?? "";
  const validDates =
    isValidManilaDate(rawIn) && isValidManilaDate(rawOut) && rawOut > rawIn;

  const checkIn = validDates ? rawIn : defaults.checkInDateManila;
  const checkOut = validDates ? rawOut : defaults.checkOutDateManila;

  const parsedAdults = Number.parseInt(readOne("adults") ?? "", 10);
  const parsedChildren = Number.parseInt(readOne("children") ?? "", 10);
  const parsedLegacyGuests = Number.parseInt(readOne("guests") ?? "", 10);

  let adults = Number.isFinite(parsedAdults)
    ? Math.min(20, Math.max(1, parsedAdults))
    : Number.isFinite(parsedLegacyGuests)
      ? Math.min(20, Math.max(1, parsedLegacyGuests))
      : 1;
  let children = Number.isFinite(parsedChildren)
    ? Math.min(20, Math.max(0, parsedChildren))
    : 0;

  if (adults + children > 20) {
    children = Math.max(0, 20 - adults);
  }
  if (adults < 1) {
    adults = 1;
  }

  return { checkIn, checkOut, adults, children };
}

/**
 * Encodes the current When & Who selection into a clean URL query string for
 * navigating between `/book`, `/book/[roomId]`, and `/book/[roomId]/request`.
 */
export function buildPublicStayQueryString(
  selection: PublicStaySelection,
): string {
  const params = new URLSearchParams({
    checkIn: selection.checkIn,
    checkOut: selection.checkOut,
    adults: String(selection.adults),
    children: String(selection.children),
  });
  return params.toString();
}

/**
 * Derives clear visitor-facing availability status and plain reason copy for a
 * room based on remaining range capacity and requested guest count.
 */
export function getRoomAvailabilityStatus(
  room: PublicPublishedRoomDto,
  requestedGuests: number,
): RoomAvailabilityStatus {
  const hasUnits =
    room.scope === "WHOLE_ROOM"
      ? room.availableUnitsForRange === 1
      : room.availableUnitsForRange >= 1;

  if (!hasUnits) {
    return {
      available: false,
      label: "Booked for dates",
      detail: "This room is not open on your chosen dates.",
      tone: "neutral",
    };
  }

  if (requestedGuests > room.capacity) {
    const unit = room.capacity === 1 ? "guest" : "guests";
    return {
      available: false,
      label: `Fits up to ${room.capacity} ${unit}`,
      detail: `Choose ${room.capacity} or fewer guests to book this room.`,
      tone: "warning",
    };
  }

  if (room.scope === "BED" && room.availableUnitsForRange < requestedGuests) {
    const unit = room.availableUnitsForRange === 1 ? "bed" : "beds";
    return {
      available: false,
      label: `Only ${room.availableUnitsForRange} ${unit} open`,
      detail: `Only ${room.availableUnitsForRange} bed ${room.availableUnitsForRange === 1 ? "space is" : "spaces are"} open on your chosen dates.`,
      tone: "warning",
    };
  }

  return {
    available: true,
    label: "Available",
    detail:
      room.scope === "BED"
        ? `${room.availableUnitsForRange} ${room.availableUnitsForRange === 1 ? "bed space" : "bed spaces"} open`
        : "Open for these dates",
    tone: "success",
  };
}

/**
 * Filters and sorts published rooms using exact BigInt monetary comparisons and
 * optional availability-first ordering.
 */
export function filterAndSortPublicRooms(
  rooms: ReadonlyArray<PublicPublishedRoomDto>,
  options: {
    availabilityFilter: PublicAvailabilityFilter;
    sortBy: PublicSortOption;
    requestedGuests?: number;
  },
): PublicPublishedRoomDto[] {
  const guests = options.requestedGuests;

  const isAvailable = (room: PublicPublishedRoomDto) =>
    guests !== undefined
      ? getRoomAvailabilityStatus(room, guests).available
      : room.isAvailableForRequestedStay;

  const filtered = rooms.filter((room) => {
    if (options.availabilityFilter === "AVAILABLE" && !isAvailable(room)) {
      return false;
    }
    return true;
  });

  if (options.sortBy === "RECOMMENDED") {
    return [...filtered].sort((a, b) => {
      const aAvail = isAvailable(a);
      const bAvail = isAvailable(b);
      if (aAvail !== bAvail) {
        return aAvail ? -1 : 1;
      }
      return 0;
    });
  }

  if (options.sortBy === "PRICE_ASC") {
    return [...filtered].sort((a, b) => {
      const diff =
        parseMoneyDecimal(a.dailyRate) - parseMoneyDecimal(b.dailyRate);
      return diff < BigInt(0) ? -1 : diff > BigInt(0) ? 1 : 0;
    });
  }

  if (options.sortBy === "PRICE_DESC") {
    return [...filtered].sort((a, b) => {
      const diff =
        parseMoneyDecimal(b.dailyRate) - parseMoneyDecimal(a.dailyRate);
      return diff < BigInt(0) ? -1 : diff > BigInt(0) ? 1 : 0;
    });
  }

  return [...filtered].sort((a, b) => b.capacity - a.capacity);
}

export function hasValidMapCoordinates(
  latitude: number | null | undefined,
  longitude: number | null | undefined,
): boolean {
  return (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/**
 * Builds a turn-by-turn Google Maps directions link (`google.com/maps/dir`)
 * that automatically routes from the guest's current location to the pinned
 * coordinates (`lat,lng`), falling back to the street address when no pin is set.
 */
export function buildMapDirectionsUrl(input: {
  address?: string | null | undefined;
  latitude?: number | null | undefined;
  longitude?: number | null | undefined;
}): string | null {
  if (hasValidMapCoordinates(input.latitude, input.longitude)) {
    const dest = `${input.latitude!.toFixed(6)},${input.longitude!.toFixed(6)}`;
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
  }
  const cleanAddress = input.address?.trim() ?? "";
  if (!cleanAddress) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(cleanAddress)}`;
}

/**
 * Builds a Grab passenger ride-booking link (`grab.onelink.me`) that opens the
 * Grab app with the property's pinned drop-off coordinates and destination name
 * pre-filled (`grab://open?screenType=BOOKING&dropOffLatitude=...`), falling
 * back to Grab Transport PH on desktop browsers.
 */
export function buildGrabBookingUrl(input: {
  address?: string | null | undefined;
  latitude?: number | null | undefined;
  longitude?: number | null | undefined;
  propertyName?: string | null | undefined;
}): string | null {
  const cleanAddress = input.address?.trim() ?? "";
  const cleanName = input.propertyName?.trim() ?? "";
  const hasCoords = hasValidMapCoordinates(input.latitude, input.longitude);
  if (!hasCoords && !cleanAddress) return null;

  const dropOffTitle =
    cleanName && cleanAddress
      ? `${cleanName}, ${cleanAddress}`
      : cleanAddress || cleanName || "Pinned destination";

  const deepLinkParams = new URLSearchParams({
    screenType: "BOOKING",
    dropOffTitle,
  });
  if (hasCoords) {
    deepLinkParams.set("dropOffLatitude", input.latitude!.toFixed(6));
    deepLinkParams.set("dropOffLongitude", input.longitude!.toFixed(6));
  }

  const grabAppUri = `grab://open?${deepLinkParams.toString()}`;
  const oneLinkParams = new URLSearchParams({
    pid: "website",
    c: "direct_booking",
    is_retargeting: "true",
    af_dp: grabAppUri,
    af_web_dp: "https://www.grab.com/ph/transport/",
  });
  return `https://grab.onelink.me/2695613898?${oneLinkParams.toString()}`;
}

export function buildOsmAreaSearchUrl(address: string): string {
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(address.trim())}`;
}

/**
 * Computes sorted `YYYY-MM-DD` Asia/Manila nights within `[startDateManila, startDateManila + days)`
 * that cannot accept a new stay check-in because active allocations or maintenance beds
 * exhaust the room's bookable units for that night's half-open `[checkIn, checkOut)` interval.
 */
export function computeUnavailableNightDates(input: {
  startDateManila: string;
  days: number;
  checkInTimeHHmm: string;
  checkOutTimeHHmm: string;
  scope: AllocationScopeValue;
  beds: ReadonlyArray<{ id: string; status: string }>;
  allocations: ReadonlyArray<{ bedId: string; startDate: Date; endDate: Date }>;
}): string[] {
  const safeDays = Math.max(0, Math.min(366, Math.floor(input.days)));
  if (safeDays === 0) return [];

  const nonMaintenanceBeds = input.beds.filter(
    (bed) => bed.status !== "MAINTENANCE",
  );
  const totalBeds = input.beds.length;
  const wholeRoomAlwaysBlocked =
    input.scope === "WHOLE_ROOM" &&
    (totalBeds === 0 || nonMaintenanceBeds.length < totalBeds);
  const sharedAlwaysBlocked =
    input.scope === "BED" && nonMaintenanceBeds.length === 0;

  const unavailable: string[] = [];

  for (let offset = 0; offset < safeDays; offset += 1) {
    const nightDate = addManilaDays(input.startDateManila, offset);
    if (wholeRoomAlwaysBlocked || sharedAlwaysBlocked) {
      unavailable.push(nightDate);
      continue;
    }

    const nextDate = addManilaDays(nightDate, 1);
    const { startUtc, endUtc } = computeTransientStayUtcBounds({
      checkInDateManila: nightDate,
      checkOutDateManila: nextDate,
      checkInTimeHHmm: input.checkInTimeHHmm,
      checkOutTimeHHmm: input.checkOutTimeHHmm,
    });
    const nightStartMs = startUtc.getTime();
    const nightEndMs = endUtc.getTime();

    const blockedBedIds = new Set<string>();
    for (const allocation of input.allocations) {
      if (
        allocation.startDate.getTime() < nightEndMs &&
        allocation.endDate.getTime() > nightStartMs
      ) {
        blockedBedIds.add(allocation.bedId);
      }
    }

    const freeBedsCount = nonMaintenanceBeds.filter(
      (bed) => !blockedBedIds.has(bed.id),
    ).length;

    const nightAvailable =
      input.scope === "WHOLE_ROOM"
        ? freeBedsCount === totalBeds
        : freeBedsCount >= 1;

    if (!nightAvailable) {
      unavailable.push(nightDate);
    }
  }

  return unavailable;
}

/**
 * Returns the earliest unavailable night strictly after `checkInDateManila`,
 * which acts as the latest valid abutting check-out date (same-day turnover)
 * so a guest cannot select a range spanning across occupied nights.
 */
export function findFirstUnavailableNightAfter(
  checkInDateManila: string,
  unavailableDates: ReadonlyArray<string>,
): string | null {
  let earliest: string | null = null;
  for (const date of unavailableDates) {
    if (date > checkInDateManila && (earliest === null || date < earliest)) {
      earliest = date;
    }
  }
  return earliest;
}

/**
 * Returns `true` when any occupied night falls inside the half-open stay
 * interval `[checkInDateManila, checkOutDateManila)`.
 */
export function isRangeBlockedByUnavailableDates(
  checkInDateManila: string,
  checkOutDateManila: string,
  unavailableDates: ReadonlyArray<string>,
): boolean {
  if (!checkInDateManila || !checkOutDateManila) return false;
  if (checkOutDateManila <= checkInDateManila) return true;
  for (const date of unavailableDates) {
    if (date >= checkInDateManila && date < checkOutDateManila) {
      return true;
    }
  }
  return false;
}
