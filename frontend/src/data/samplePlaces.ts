import { WeatherTheme } from '../context/WeatherThemeContext';
import { Coordinates } from '../hooks/useGeolocation';

export type PlaceCategory = 'FOOD' | 'DRINK' | 'SCENIC';

export type MoodId =
  | 'relax'
  | 'energize'
  | 'date'
  | 'hangout'
  | 'deadline'
  | 'healing'
  | 'casual';

export interface MoodOption {
  id: MoodId;
  label: string;
}

export const MOOD_OPTIONS: MoodOption[] = [
  { id: 'relax', label: 'Thư giãn' },
  { id: 'energize', label: 'Nạp năng lượng' },
  { id: 'date', label: 'Hẹn hò' },
  { id: 'hangout', label: 'Tụ tập' },
  { id: 'deadline', label: 'Chạy deadline' },
  { id: 'healing', label: 'Chữa lành' },
  { id: 'casual', label: 'Thoải mái' },
];

export const CATEGORY_META: Record<
  PlaceCategory,
  { label: string; badgeBg: string; markerColor: string }
> = {
  FOOD: {
    label: 'Quán ăn',
    badgeBg: 'bg-slate-950/40 text-white/95 border border-white/15',
    markerColor: '#059669',
  },
  DRINK: {
    label: 'Cà phê',
    badgeBg: 'bg-slate-950/40 text-white/95 border border-white/15',
    markerColor: '#D97706',
  },
  SCENIC: {
    label: 'Cảnh đẹp',
    badgeBg: 'bg-slate-950/40 text-white/95 border border-white/15',
    markerColor: '#0284C7',
  },
};

export const CATEGORY_IMAGE_POOLS: Record<PlaceCategory, readonly string[]> = {
  FOOD: [
    'https://images.unsplash.com/photo-1555126634-323283e090fa?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1559847844-5315695dadae?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=960&q=80',
  ],
  DRINK: [
    'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1559925393-8be0ec4767c8?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1445116572660-236099ec97a0?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1521017432531-fbd92d768814?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1453614512568-c4024d13c247?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=960&q=80',
  ],
  SCENIC: [
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1499678329028-101435549a4e?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=960&q=80',
    'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=960&q=80',
  ],
};

function hashSeed(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getFallbackPlaceImage(
  category: PlaceCategory,
  seed: string
): string {
  const pool = CATEGORY_IMAGE_POOLS[category] ?? CATEGORY_IMAGE_POOLS.FOOD;
  const idx = hashSeed(seed || category) % pool.length;
  return pool[idx];
}

export interface ContextTag {
  type: 'WEATHER' | 'MOOD';
  label: string;
}

export interface PriceBreakdown {
  entranceFee: number;
  parkingFeeMin: number;
  parkingFeeMax: number;
  avgSpendMin: number;
  avgSpendMax: number;
  weekendSurcharge: number;
  priceUpdatedDaysAgo: number;
  verifiedConfirmCount: number;
}

export interface PlaceReview {
  id: string;
  authorName: string;
  rating: number;
  createdAtLabel: string;
  comment: string;
  isVerifiedVisit: boolean;
  spentAmount: number;
}

export interface Place {
  id: string;
  name: string;
  category: PlaceCategory;
  district: string;
  address: string;
  lat: number;
  lng: number;
  imageUrl: string;
  openHours: string;
  isOpenNow: boolean;
  rating: number;
  reviewCount: number;
  moods: MoodId[];
  weatherThemes: WeatherTheme[];
  contextTags: ContextTag[];
  reason: string;
  description: string;
  price: PriceBreakdown;
  googleMapsUrl: string;
  reviews: PlaceReview[];
}

export function getEstimatedPerPerson(price: PriceBreakdown): number {
  const avgSpend = Math.round((price.avgSpendMin + price.avgSpendMax) / 2);
  const avgParking = Math.round((price.parkingFeeMin + price.parkingFeeMax) / 2);
  return price.entranceFee + avgParking + avgSpend;
}

export function formatVnd(amount: number): string {
  if (amount <= 0) return 'Miễn phí';
  return `${amount.toLocaleString('vi-VN')}đ`;
}

export function formatShortVnd(amount: number): string {
  if (amount <= 0) return 'Miễn phí';
  const k = Math.round(amount / 1000);
  return `~${k}k`;
}

export function calculateDistanceKm(from: Coordinates, to: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(from.lat)) *
      Math.cos(toRad(to.lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function getCurrentTimeSlot(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) return 'Sáng';
  if (hour >= 11 && hour < 14) return 'Trưa';
  if (hour >= 14 && hour < 18) return 'Chiều';
  if (hour >= 18 && hour < 22) return 'Tối';
  return 'Đêm';
}

export const SAMPLE_PLACES: Place[] = [
  {
    id: 'lau-nam-gia-khanh-cau-giay',
    name: 'Lẩu Nấm Gia Khánh — Cầu Giấy',
    category: 'FOOD',
    district: 'Cầu Giấy',
    address: '67 Vũ Phạm Hàm, Yên Hòa, Cầu Giấy, Hà Nội',
    lat: 21.0156,
    lng: 105.7982,
    imageUrl:
      'https://images.unsplash.com/photo-1555126634-323283e090fa?auto=format&fit=crop&w=900&q=80',
    openHours: '10:30 – 22:00',
    isOpenNow: true,
    rating: 4.7,
    reviewCount: 418,
    moods: ['hangout', 'energize', 'date', 'casual'],
    weatherThemes: ['rainy', 'cool'],
    contextTags: [
      { type: 'WEATHER', label: 'Hợp trời mưa & mát' },
      { type: 'MOOD', label: 'Tụ tập ấm cúng' },
    ],
    reason: 'Nồi lẩu nấm thanh ngọt nóng hổi, cực hợp ngày mưa se lạnh đi cùng nhóm bạn',
    description:
      'Không gian rộng rãi, thoáng sạch với hơn 15 loại nấm tươi theo mùa. Nước dùng ninh xương thanh ngọt tự nhiên, phục vụ nhanh và có phòng riêng cho nhóm.',
    price: {
      entranceFee: 0,
      parkingFeeMin: 0,
      parkingFeeMax: 10000,
      avgSpendMin: 180000,
      avgSpendMax: 260000,
      weekendSurcharge: 0,
      priceUpdatedDaysAgo: 4,
      verifiedConfirmCount: 28,
    },
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=21.0156,105.7982',
    reviews: [
      {
        id: 'r1',
        authorName: 'Minh Anh',
        rating: 5,
        createdAtLabel: '2 ngày trước',
        comment:
          'Trời mưa đi ăn lẩu nấm ở đây đúng chuẩn bài. Bàn 4 người hết khoảng 880k, gửi xe máy miễn phí trước cửa.',
        isVerifiedVisit: true,
        spentAmount: 220000,
      },
      {
        id: 'r2',
        authorName: 'Đức Huy',
        rating: 4,
        createdAtLabel: '1 tuần trước',
        comment: 'Nước lẩu ngọt thanh, nấm tươi. Cuối tuần nên đặt bàn trước 18h30 kẻo đông.',
        isVerifiedVisit: true,
        spentAmount: 240000,
      },
      {
        id: 'r3',
        authorName: 'Thu Hà',
        rating: 5,
        createdAtLabel: '3 tuần trước',
        comment: 'Phục vụ thân thiện, không gian sáng và sạch sẽ.',
        isVerifiedVisit: false,
        spentAmount: 200000,
      },
    ],
  },
  {
    id: 'tranquil-books-coffee-hoan-kiem',
    name: 'Tranquil Books & Coffee',
    category: 'DRINK',
    district: 'Hoàn Kiếm',
    address: '5 Nguyễn Quang Bích, Cửa Đông, Hoàn Kiếm, Hà Nội',
    lat: 21.0315,
    lng: 105.8458,
    imageUrl:
      'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=900&q=80',
    openHours: '08:00 – 22:30',
    isOpenNow: true,
    rating: 4.8,
    reviewCount: 912,
    moods: ['relax', 'deadline', 'healing', 'date'],
    weatherThemes: ['rainy', 'cool', 'hot'],
    contextTags: [
      { type: 'WEATHER', label: 'Trong nhà ấm áp · Có điều hòa' },
      { type: 'MOOD', label: 'Chữa lành & Chạy deadline' },
    ],
    reason: 'Quán café sách yên tĩnh nép mình trong phố cổ, nhạc jazz nhẹ & ổ cắm đầy đủ',
    description:
      'Một góc nhỏ dịu dàng giữa lòng Hoàn Kiếm với kệ sách lớn chạm trần, ánh sáng vàng ấm áp, đồ uống pha máy chỉn chu và không gian làm việc cực tập trung.',
    price: {
      entranceFee: 0,
      parkingFeeMin: 5000,
      parkingFeeMax: 10000,
      avgSpendMin: 55000,
      avgSpendMax: 85000,
      weekendSurcharge: 0,
      priceUpdatedDaysAgo: 2,
      verifiedConfirmCount: 46,
    },
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=21.0315,105.8458',
    reviews: [
      {
        id: 'r4',
        authorName: 'Khánh Linh',
        rating: 5,
        createdAtLabel: 'Hôm qua',
        comment:
          'Ngồi chạy deadline buổi chiều siêu êm, wifi ổn định. Cold brew cam sả 65k ngon, gửi xe đầu ngõ 10k.',
        isVerifiedVisit: true,
        spentAmount: 75000,
      },
      {
        id: 'r5',
        authorName: 'Hoàng Nam',
        rating: 5,
        createdAtLabel: '5 ngày trước',
        comment: 'Mưa phùn ngồi đọc sách ở đây đúng nghĩa chữa lành.',
        isVerifiedVisit: true,
        spentAmount: 65000,
      },
    ],
  },
  {
    id: 'pho-thin-bo-ho',
    name: 'Phở Thìn Bờ Hồ',
    category: 'FOOD',
    district: 'Hoàn Kiếm',
    address: '61 Đinh Tiên Hoàng, Lý Thái Tổ, Hoàn Kiếm, Hà Nội',
    lat: 21.0308,
    lng: 105.8534,
    imageUrl:
      'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=900&q=80',
    openHours: '06:00 – 13:30 · 17:30 – 22:00',
    isOpenNow: true,
    rating: 4.5,
    reviewCount: 1240,
    moods: ['energize', 'casual', 'hangout'],
    weatherThemes: ['rainy', 'cool'],
    contextTags: [
      { type: 'WEATHER', label: 'Nóng hổi ngày mưa' },
      { type: 'MOOD', label: 'Nạp năng lượng nhanh' },
    ],
    reason: 'Bát phở bò nước trong truyền thống ngay sát Hồ Gươm, ăn nhanh gọn nạp năng lượng',
    description:
      'Hương vị phở Hà Nội lâu đời trong con ngõ nhỏ đối diện Hồ Hoàn Kiếm. Nước dùng trong vắt, thơm mùi gừng nướng và thịt bò thái mỏng mềm ngọt.',
    price: {
      entranceFee: 0,
      parkingFeeMin: 5000,
      parkingFeeMax: 10000,
      avgSpendMin: 60000,
      avgSpendMax: 80000,
      weekendSurcharge: 0,
      priceUpdatedDaysAgo: 6,
      verifiedConfirmCount: 34,
    },
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=21.0308,105.8534',
    reviews: [
      {
        id: 'r6',
        authorName: 'Tuấn Kiệt',
        rating: 5,
        createdAtLabel: '3 ngày trước',
        comment: 'Phở tái chín 65k, thêm quẩy 10k là no căng. Đi sáng sớm mát trời ăn cực cuốn.',
        isVerifiedVisit: true,
        spentAmount: 75000,
      },
      {
        id: 'r7',
        authorName: 'Ngọc Mai',
        rating: 4,
        createdAtLabel: '2 tuần trước',
        comment: 'Ngõ hơi nhỏ lúc giờ trưa nhưng phục vụ rất nhanh.',
        isVerifiedVisit: false,
        spentAmount: 65000,
      },
    ],
  },
  {
    id: 'eastern-oriental-tea-house-ho-tay',
    name: 'The Eastern & Oriental Tea House',
    category: 'DRINK',
    district: 'Tây Hồ',
    address: '46 Quảng An, Tây Hồ, Hà Nội',
    lat: 21.0642,
    lng: 105.8247,
    imageUrl:
      'https://images.unsplash.com/photo-1559925393-8be0ec4767c8?auto=format&fit=crop&w=900&q=80',
    openHours: '08:00 – 22:00',
    isOpenNow: true,
    rating: 4.8,
    reviewCount: 530,
    moods: ['date', 'relax', 'healing'],
    weatherThemes: ['cool', 'hot'],
    contextTags: [
      { type: 'WEATHER', label: 'View Hồ Tây mát rượi' },
      { type: 'MOOD', label: 'Hẹn hò & Thư giãn' },
    ],
    reason: 'Ban công hướng thẳng Hồ Tây đón gió chiều, trà lạnh & bánh ngọt tinh tế',
    description:
      'Quán trà phong cách Đông Dương nhìn thẳng ra mặt nước Hồ Tây. Không gian thoáng đãng, có cả khu máy lạnh tầng trong và ban công đón gió hoàng hôn.',
    price: {
      entranceFee: 0,
      parkingFeeMin: 0,
      parkingFeeMax: 10000,
      avgSpendMin: 95000,
      avgSpendMax: 175000,
      weekendSurcharge: 15000,
      priceUpdatedDaysAgo: 9,
      verifiedConfirmCount: 19,
    },
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=21.0642,105.8247',
    reviews: [
      {
        id: 'r8',
        authorName: 'Lan Phương',
        rating: 5,
        createdAtLabel: '4 ngày trước',
        comment: 'View hoàng hôn Hồ Tây xuất sắc, trà đào ô long thơm dịu. Cuối tuần phụ thu nhẹ 15k/món.',
        isVerifiedVisit: true,
        spentAmount: 145000,
      },
    ],
  },
  {
    id: 'all-day-coffee-quang-trung',
    name: 'All Day Coffee — Quang Trung',
    category: 'DRINK',
    district: 'Hoàn Kiếm',
    address: '37 Quang Trung, Trần Hưng Đạo, Hoàn Kiếm, Hà Nội',
    lat: 21.0226,
    lng: 105.8492,
    imageUrl:
      'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=80',
    openHours: '07:00 – 23:00',
    isOpenNow: true,
    rating: 4.6,
    reviewCount: 785,
    moods: ['deadline', 'energize', 'hangout', 'date'],
    weatherThemes: ['hot', 'rainy', 'cool'],
    contextTags: [
      { type: 'WEATHER', label: 'Điều hòa mát sâu' },
      { type: 'MOOD', label: 'Chạy deadline & Cà phê đặc sản' },
    ],
    reason: 'Không gian 3 tầng rộng, điều hòa mát sâu, cà phê trứng & brunch ngon cho ngày nắng',
    description:
      'Kiến trúc châu Âu cổ điển nổi bật trên phố Quang Trung. Có bàn dài cho nhóm làm việc, ánh sáng tự nhiên tốt và thực đơn đồ ăn nhẹ chất lượng.',
    price: {
      entranceFee: 0,
      parkingFeeMin: 10000,
      parkingFeeMax: 10000,
      avgSpendMin: 75000,
      avgSpendMax: 145000,
      weekendSurcharge: 0,
      priceUpdatedDaysAgo: 5,
      verifiedConfirmCount: 31,
    },
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=21.0226,105.8492',
    reviews: [
      {
        id: 'r9',
        authorName: 'Quang Minh',
        rating: 5,
        createdAtLabel: '6 ngày trước',
        comment: 'Trưa nắng 35 độ trốn vào đây đúng chân ái, máy lạnh mát và cà phê trứng béo ngậy.',
        isVerifiedVisit: true,
        spentAmount: 115000,
      },
      {
        id: 'r10',
        authorName: 'Thảo Vy',
        rating: 4,
        createdAtLabel: '2 tuần trước',
        comment: 'Đồ uống ổn định, tầng 2 hơi đông cuối tuần nhưng bàn làm việc rất rộng.',
        isVerifiedVisit: true,
        spentAmount: 95000,
      },
    ],
  },
  {
    id: 'bun-cha-huong-lien-dong-da',
    name: 'Bún Chả Sinh Từ — Hoàng Cầu',
    category: 'FOOD',
    district: 'Đống Đa',
    address: '28 Hoàng Cầu, Ô Chợ Dừa, Đống Đa, Hà Nội',
    lat: 21.0168,
    lng: 105.8229,
    imageUrl:
      'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80',
    openHours: '09:30 – 21:00',
    isOpenNow: true,
    rating: 4.5,
    reviewCount: 620,
    moods: ['energize', 'casual', 'hangout'],
    weatherThemes: ['cool', 'hot', 'rainy'],
    contextTags: [
      { type: 'WEATHER', label: 'Có điều hòa mát mẻ' },
      { type: 'MOOD', label: 'Ăn trưa ngon · Giá sinh viên' },
    ],
    reason: 'Chả nướng than hoa thơm lừng, không gian có điều hòa sạch sẽ, giá mềm dễ đi mỗi ngày',
    description:
      'Bún chả gia truyền kết hợp không gian quán ăn sạch sẽ hiện đại ở khu Đống Đa. Chả miếng mềm, nước chấm chua ngọt vừa miệng và nem cua bể giòn rụm.',
    price: {
      entranceFee: 0,
      parkingFeeMin: 0,
      parkingFeeMax: 5000,
      avgSpendMin: 50000,
      avgSpendMax: 85000,
      weekendSurcharge: 0,
      priceUpdatedDaysAgo: 7,
      verifiedConfirmCount: 22,
    },
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=21.0168,105.8229',
    reviews: [
      {
        id: 'r11',
        authorName: 'Gia Bảo',
        rating: 5,
        createdAtLabel: '5 ngày trước',
        comment: 'Suất bún chả 55k + trà đá 5k, ăn trong phòng máy lạnh cực ổn áp cho dân văn phòng.',
        isVerifiedVisit: true,
        spentAmount: 60000,
      },
    ],
  },
  {
    id: 'duong-ven-ho-tay-phu-tay-ho',
    name: 'Đường Ven Hồ Tây — Góc Hoàng Hôn',
    category: 'SCENIC',
    district: 'Tây Hồ',
    address: 'Phố Nguyễn Đình Thi – Trích Sài, Tây Hồ, Hà Nội',
    lat: 21.0496,
    lng: 105.8153,
    imageUrl:
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80',
    openHours: 'Mở cửa cả ngày (đẹp nhất 16:30 – 19:00)',
    isOpenNow: true,
    rating: 4.9,
    reviewCount: 1580,
    moods: ['healing', 'relax', 'date', 'casual'],
    weatherThemes: ['cool', 'hot'],
    contextTags: [
      { type: 'WEATHER', label: 'Gió hồ mát rượi' },
      { type: 'MOOD', label: 'Chữa lành · Chi phí siêu nhẹ' },
    ],
    reason: 'Đạp xe hoặc tản bộ ven hồ đón hoàng hôn tím, gần như miễn phí và cực kỳ dễ chịu',
    description:
      'Cung đường ven Hồ Tây lộng gió với hàng cây xanh, ghế đá dọc bờ hồ và hàng chục quán trà chanh, kem tươi giá bình dân.',
    price: {
      entranceFee: 0,
      parkingFeeMin: 5000,
      parkingFeeMax: 10000,
      avgSpendMin: 20000,
      avgSpendMax: 45000,
      weekendSurcharge: 0,
      priceUpdatedDaysAgo: 3,
      verifiedConfirmCount: 54,
    },
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=21.0496,105.8153',
    reviews: [
      {
        id: 'r12',
        authorName: 'Thanh Trúc',
        rating: 5,
        createdAtLabel: '2 ngày trước',
        comment: 'Chiều mát mua cốc trà chanh 20k ngồi ngắm mặt trời lặn xuống Hồ Tây, hết mọi áp lực.',
        isVerifiedVisit: true,
        spentAmount: 30000,
      },
    ],
  },
  {
    id: 'vuon-bach-thao-ha-noi',
    name: 'Vườn Bách Thảo Hà Nội',
    category: 'SCENIC',
    district: 'Ba Đình',
    address: '3 Hoàng Hoa Thám, Ngọc Hà, Ba Đình, Hà Nội',
    lat: 21.0398,
    lng: 105.8286,
    imageUrl:
      'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=900&q=80',
    openHours: '05:30 – 21:00',
    isOpenNow: true,
    rating: 4.6,
    reviewCount: 845,
    moods: ['healing', 'relax', 'casual', 'date'],
    weatherThemes: ['cool', 'hot'],
    contextTags: [
      { type: 'WEATHER', label: 'Bóng cây râm mát cả ngày' },
      { type: 'MOOD', label: 'Trốn nắng & Nạp xanh' },
    ],
    reason: 'Lá phổi xanh giữa trung tâm Ba Đình, bóng cổ thụ rợp mát cả những trưa nắng gắt',
    description:
      'Công viên cổ kính với hồ nước nhỏ, đồi Nùng và hàng trăm cây cổ thụ tỏa bóng mát. Rất thích hợp chạy bộ, picnic nhẹ hoặc đọc sách dưới tán cây.',
    price: {
      entranceFee: 5000,
      parkingFeeMin: 5000,
      parkingFeeMax: 10000,
      avgSpendMin: 15000,
      avgSpendMax: 35000,
      weekendSurcharge: 0,
      priceUpdatedDaysAgo: 12,
      verifiedConfirmCount: 17,
    },
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=21.0398,105.8286',
    reviews: [
      {
        id: 'r13',
        authorName: 'Việt Anh',
        rating: 5,
        createdAtLabel: '1 tuần trước',
        comment: 'Vé vào cổng chỉ 5k, gửi xe 5k. Trưa nắng vào đây mát hơn ngoài đường ít nhất 4-5 độ.',
        isVerifiedVisit: true,
        spentAmount: 25000,
      },
    ],
  },
  {
    id: 'cau-long-bien-hoang-hon',
    name: 'Cầu Long Biên — Góc Ngắm Sông Hồng',
    category: 'SCENIC',
    district: 'Ba Đình',
    address: 'Đầu cầu Long Biên, Phúc Xá, Ba Đình, Hà Nội',
    lat: 21.0431,
    lng: 105.8588,
    imageUrl:
      'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=80',
    openHours: 'Mở cửa cả ngày (đẹp nhất 17:00 – 18:30)',
    isOpenNow: true,
    rating: 4.7,
    reviewCount: 1120,
    moods: ['healing', 'date', 'hangout', 'relax'],
    weatherThemes: ['cool'],
    contextTags: [
      { type: 'WEATHER', label: 'Gió sông mát dịu' },
      { type: 'MOOD', label: 'Chill cuối chiều · Miễn phí' },
    ],
    reason: 'Biểu tượng lịch sử Hà Nội đón gió sông Hồng lồng lộng, hợp chụp ảnh film & ngắm tàu',
    description:
      'Điểm dạo bộ mang đậm chất hoài niệm của Hà Nội. Vào chiều mát, đứng trên lối đi bộ ngắm bãi giữa sông Hồng và ánh đèn thành phố lên dần rất thơ.',
    price: {
      entranceFee: 0,
      parkingFeeMin: 5000,
      parkingFeeMax: 10000,
      avgSpendMin: 15000,
      avgSpendMax: 40000,
      weekendSurcharge: 0,
      priceUpdatedDaysAgo: 15,
      verifiedConfirmCount: 24,
    },
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=21.0431,105.8588',
    reviews: [
      {
        id: 'r14',
        authorName: 'Phương Thảo',
        rating: 5,
        createdAtLabel: '1 tuần trước',
        comment: 'Gửi xe dưới chân cầu 10k rồi đi bộ lên ngắm hoàng hôn cực chill, không tốn kém.',
        isVerifiedVisit: true,
        spentAmount: 25000,
      },
    ],
  },
];
