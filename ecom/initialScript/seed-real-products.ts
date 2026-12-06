import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

interface CategorySeed {
  preferredId?: number
  key: string
  logo: string
  vi: { name: string; description: string }
  en: { name: string; description: string }
}

interface BrandSeed {
  name: string
  logo: string
  vi: { name: string; description: string }
  en: { name: string; description: string }
}

interface VariantSeed {
  value: string
  options: string[]
}

interface ProductSeed {
  name: string
  brandName: string
  categoryKeys: string[]
  basePrice: number
  virtualPrice: number
  images: string[]
  variants: VariantSeed[]
  skuPriceFn: (combo: string[], basePrice: number) => number
  skuImageFn?: (combo: string[], images: string[]) => string
  skuStockFn?: (index: number) => number
  ownerSlot: 'seller1' | 'seller2' | 'admin'
  publishedDaysAgo: number
  vi: { name: string; description: string }
  en: { name: string; description: string }
}

const CATEGORIES: CategorySeed[] = [
  {
    preferredId: 2,
    key: 'smartphones',
    logo: 'https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/1.webp',
    vi: {
      name: 'Điện thoại & Phụ kiện',
      description: 'Smartphone chính hãng Apple, Samsung, OPPO cùng phụ kiện sạc không dây MagSafe.',
    },
    en: {
      name: 'Smartphones & Accessories',
      description: 'Flagship smartphones from Apple, Samsung, and OPPO with official MagSafe accessories.',
    },
  },
  {
    preferredId: 3,
    key: 'laptops',
    logo: 'https://cdn.dummyjson.com/product-images/laptops/apple-macbook-pro-14-inch-space-grey/1.webp',
    vi: {
      name: 'Laptop & Máy tính bảng',
      description: 'MacBook Pro, laptop doanh nhân siêu mỏng và máy tính bảng iPad, Galaxy Tab.',
    },
    en: {
      name: 'Laptops & Tablets',
      description: 'MacBook Pro, ultrabooks, 2-in-1 convertibles, iPad mini, and Galaxy Tab S series.',
    },
  },
  {
    key: 'audio',
    logo: 'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods-max-silver/1.webp',
    vi: {
      name: 'Âm thanh & Thiết bị đeo',
      description: 'Tai nghe chống ồn không dây AirPods, Beats và đồng hồ thông minh Apple Watch.',
    },
    en: {
      name: 'Audio & Wearables',
      description: 'Active noise-cancelling headphones, true wireless earbuds, and Apple Watch wearables.',
    },
  },
  {
    key: 'sneakers',
    logo: 'https://cdn.dummyjson.com/product-images/mens-shoes/nike-air-jordan-1-red-and-black/1.webp',
    vi: {
      name: 'Giày thể thao',
      description: 'Giày sneaker Nike Air Jordan và Puma chính hãng phong cách đường phố và chạy bộ.',
    },
    en: {
      name: 'Sneakers & Footwear',
      description: 'Authentic Nike Air Jordan and Puma sneakers engineered for street style and comfort.',
    },
  },
  {
    preferredId: 1,
    key: 'fashion',
    logo: 'https://cdn.dummyjson.com/product-images/womens-bags/prada-women-bag/1.webp',
    vi: {
      name: 'Thời trang & Túi xách',
      description: 'Túi xách da Saffiano cao cấp và phụ kiện thời trang sang trọng chính hãng.',
    },
    en: {
      name: 'Fashion & Handbags',
      description: 'Luxury Saffiano leather handbags and designer fashion essentials.',
    },
  },
  {
    key: 'watches',
    logo: 'https://cdn.dummyjson.com/product-images/mens-watches/rolex-submariner-watch/1.webp',
    vi: {
      name: 'Đồng hồ cao cấp',
      description: 'Đồng hồ cơ Thụy Sĩ Rolex và Longines chính hãng với bộ máy chuẩn Chronometer.',
    },
    en: {
      name: 'Luxury Watches',
      description: 'Swiss automatic timepieces from Rolex and Longines with certified mechanical movements.',
    },
  },
]

const BRANDS: BrandSeed[] = [
  {
    name: 'Apple',
    logo: 'https://cdn.simpleicons.org/apple/111111',
    vi: { name: 'Apple', description: 'Thương hiệu công nghệ hàng đầu từ Hoa Kỳ: iPhone, MacBook, iPad, AirPods, Apple Watch.' },
    en: { name: 'Apple', description: 'American technology leader behind iPhone, MacBook, iPad, AirPods, and Apple Watch.' },
  },
  {
    name: 'Samsung',
    logo: 'https://cdn.simpleicons.org/samsung/1428A0',
    vi: { name: 'Samsung', description: 'Tập đoàn điện tử Hàn Quốc nổi tiếng với dòng Galaxy S và Galaxy Tab AMOLED.' },
    en: { name: 'Samsung', description: 'South Korean electronics giant renowned for Galaxy S smartphones and AMOLED tablets.' },
  },
  {
    name: 'Oppo',
    logo: 'https://cdn.simpleicons.org/oppo/1EA366',
    vi: { name: 'OPPO', description: 'Thương hiệu smartphone nổi bật với sạc siêu nhanh SuperVOOC và camera chân dung AI.' },
    en: { name: 'OPPO', description: 'Smartphone innovator known for SuperVOOC fast charging and AI portrait photography.' },
  },
  {
    name: 'Asus',
    logo: 'https://cdn.simpleicons.org/asus/00539B',
    vi: { name: 'ASUS', description: 'Hãng máy tính Đài Loan tiên phong với dòng laptop sáng tạo Zenbook Pro Duo.' },
    en: { name: 'ASUS', description: 'Taiwanese hardware maker pioneering dual-screen creator laptops like Zenbook Pro Duo.' },
  },
  {
    name: 'Dell',
    logo: 'https://cdn.simpleicons.org/dell/007DB8',
    vi: { name: 'Dell', description: 'Thương hiệu laptop cao cấp nổi tiếng với dòng ultrabook XPS InfinityEdge.' },
    en: { name: 'Dell', description: 'Global PC leader acclaimed for the precision-crafted XPS InfinityEdge ultrabooks.' },
  },
  {
    name: 'Lenovo',
    logo: 'https://cdn.simpleicons.org/lenovo/E2231A',
    vi: { name: 'Lenovo', description: 'Nhà sản xuất máy tính hàng đầu thế giới với dòng laptop xoay gập Yoga 2-in-1.' },
    en: { name: 'Lenovo', description: 'World-leading PC manufacturer famous for flexible Yoga 2-in-1 convertible laptops.' },
  },
  {
    name: 'Beats',
    logo: 'https://cdn.simpleicons.org/beats/E01F3D',
    vi: { name: 'Beats', description: 'Thương hiệu tai nghe âm thanh sống động thuộc hệ sinh thái Apple.' },
    en: { name: 'Beats', description: 'Audio brand delivering energetic sound profiles and seamless Apple W1 connectivity.' },
  },
  {
    name: 'Nike',
    logo: 'https://cdn.simpleicons.org/nike/111111',
    vi: { name: 'Nike', description: 'Thương hiệu thể thao biểu tượng toàn cầu với dòng Air Jordan huyền thoại.' },
    en: { name: 'Nike', description: 'Global athletic footwear and apparel icon home to the legendary Air Jordan line.' },
  },
  {
    name: 'Puma',
    logo: 'https://cdn.simpleicons.org/puma/111111',
    vi: { name: 'Puma', description: 'Thương hiệu thể thao Đức nổi bật với các mẫu giày sneaker Future Rider trẻ trung.' },
    en: { name: 'Puma', description: 'German sportswear brand blending heritage running silhouettes with modern street style.' },
  },
  {
    name: 'Rolex',
    logo: 'https://cdn.dummyjson.com/product-images/mens-watches/rolex-submariner-watch/1.webp',
    vi: { name: 'Rolex', description: 'Biểu tượng đồng hồ xa xỉ Thụy Sĩ với độ chính xác Superlative Chronometer.' },
    en: { name: 'Rolex', description: 'Iconic Swiss luxury watchmaker certified to Superlative Chronometer precision.' },
  },
  {
    name: 'Longines',
    logo: 'https://cdn.dummyjson.com/product-images/mens-watches/longines-master-collection/1.webp',
    vi: { name: 'Longines', description: 'Nhà chế tác đồng hồ Thụy Sĩ từ năm 1832 nổi tiếng với bộ sưu tập Master Collection.' },
    en: { name: 'Longines', description: 'Swiss watchmaker since 1832 celebrated for classic Master Collection chronographs.' },
  },
  {
    name: 'Prada',
    logo: 'https://cdn.dummyjson.com/product-images/womens-bags/prada-women-bag/1.webp',
    vi: { name: 'Prada', description: 'Nhà mốt xa xỉ nước Ý với chất liệu da Saffiano chế tác thủ công tinh xảo.' },
    en: { name: 'Prada', description: 'Italian luxury fashion house famed for signature Saffiano leather craftsmanship.' },
  },
]

const PRODUCTS: ProductSeed[] = [
  {
    name: 'Apple iPhone 13 Pro',
    brandName: 'Apple',
    categoryKeys: ['smartphones'],
    basePrice: 21990000,
    virtualPrice: 25990000,
    images: [
      'https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/1.webp',
      'https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/2.webp',
      'https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/3.webp',
    ],
    variants: [
      { value: 'Màu sắc', options: ['Sierra Blue', 'Graphite', 'Gold'] },
      { value: 'Dung lượng', options: ['128GB', '256GB', '512GB'] },
    ],
    skuPriceFn: ([, storage], base) => {
      if (storage === '256GB') return base + 2500000
      if (storage === '512GB') return base + 5500000
      return base
    },
    ownerSlot: 'seller1',
    publishedDaysAgo: 1,
    vi: {
      name: 'Apple iPhone 13 Pro Chính Hãng VN/A',
      description:
        'iPhone 13 Pro sở hữu màn hình Super Retina XDR 6.1 inch với công nghệ ProMotion 120Hz siêu mượt, khung thép không gỉ phẫu thuật và mặt kính Ceramic Shield bền bỉ.\n\nThông số nổi bật:\n• Chip Apple A15 Bionic 6 nhân, GPU 5 nhân mạnh mẽ\n• Cụm 3 camera Pro 12MP (Telephoto 3x, Ultra Wide, Wide), quay phim ProRes & Cinematic\n• Hỗ trợ 5G, sạc MagSafe 15W, chuẩn kháng nước IP68\n• Bảo hành chính hãng Apple Việt Nam 12 tháng',
    },
    en: {
      name: 'Apple iPhone 13 Pro (Official Unlocked)',
      description:
        'The Apple iPhone 13 Pro features a 6.1-inch Super Retina XDR display with adaptive ProMotion up to 120Hz, surgical-grade stainless steel frame, and Ceramic Shield front cover.\n\nKey Specifications:\n• A15 Bionic chip with 5-core GPU for pro-grade performance\n• Triple 12MP Pro camera system with 3x optical zoom, macro photography & ProRes video\n• 5G connectivity, 15W MagSafe wireless charging, IP68 water resistance\n• Includes USB-C to Lightning cable and 12-month official warranty',
    },
  },
  {
    name: 'Samsung Galaxy S10',
    brandName: 'Samsung',
    categoryKeys: ['smartphones'],
    basePrice: 8490000,
    virtualPrice: 10990000,
    images: [
      'https://cdn.dummyjson.com/product-images/smartphones/samsung-galaxy-s10/1.webp',
      'https://cdn.dummyjson.com/product-images/smartphones/samsung-galaxy-s10/2.webp',
      'https://cdn.dummyjson.com/product-images/smartphones/samsung-galaxy-s10/3.webp',
    ],
    variants: [
      { value: 'Màu sắc', options: ['Prism White', 'Prism Black'] },
      { value: 'Dung lượng', options: ['128GB', '512GB'] },
    ],
    skuPriceFn: ([, storage], base) => (storage === '512GB' ? base + 1500000 : base),
    ownerSlot: 'seller1',
    publishedDaysAgo: 2,
    vi: {
      name: 'Samsung Galaxy S10 Chính Hãng',
      description:
        'Samsung Galaxy S10 trang bị màn hình Dynamic AMOLED 6.1 inch QHD+ đạt chuẩn HDR10+, cảm biến vân tay siêu âm dưới màn hình và thiết kế viền mỏng Infinity-O.\n\nThông số nổi bật:\n• RAM 8GB, bộ nhớ trong tùy chọn 128GB / 512GB (hỗ trợ microSD)\n• Bộ 3 camera sau 12MP + 12MP + 16MP góc siêu rộng 123°\n• Pin 3.400mAh hỗ trợ sạc nhanh và chia sẻ pin không dây Wireless PowerShare',
    },
    en: {
      name: 'Samsung Galaxy S10 Dual SIM',
      description:
        'Samsung Galaxy S10 combines a 6.1-inch QHD+ Dynamic AMOLED Infinity-O display with an ultrasonic in-display fingerprint sensor and sleek Gorilla Glass 6 body.\n\nKey Specifications:\n• 8GB RAM with 128GB or 512GB storage plus microSD expansion\n• Triple rear camera array (12MP Wide, 12MP Telephoto, 16MP Ultra-Wide 123°)\n• 3,400mAh battery with Fast Wireless Charging 2.0 & Wireless PowerShare',
    },
  },
  {
    name: 'OPPO F19 Pro+ 5G',
    brandName: 'Oppo',
    categoryKeys: ['smartphones'],
    basePrice: 6290000,
    virtualPrice: 7490000,
    images: [
      'https://cdn.dummyjson.com/product-images/smartphones/oppo-f19-pro-plus/1.webp',
      'https://cdn.dummyjson.com/product-images/smartphones/oppo-f19-pro-plus/2.webp',
      'https://cdn.dummyjson.com/product-images/smartphones/oppo-f19-pro-plus/3.webp',
    ],
    variants: [
      { value: 'Màu sắc', options: ['Fluid Black', 'Space Silver'] },
      { value: 'Dung lượng', options: ['128GB', '256GB'] },
    ],
    skuPriceFn: ([, storage], base) => (storage === '256GB' ? base + 700000 : base),
    ownerSlot: 'seller2',
    publishedDaysAgo: 3,
    vi: {
      name: 'OPPO F19 Pro+ 5G Chính Hãng',
      description:
        'OPPO F19 Pro+ 5G mỏng nhẹ chỉ 173g, nổi bật với khả năng quay video chân dung AI Highlight và công nghệ sạc siêu nhanh 50W Flash Charge.\n\nThông số nổi bật:\n• Màn hình Super AMOLED 6.43 inch Full HD+\n• Vi xử lý Dimensity 800U 5G, RAM 8GB\n• Cụm 4 camera AI 48MP quay video Dual-View đồng thời 2 camera\n• Pin 4.310mAh sạc đầy 100% chỉ trong 48 phút',
    },
    en: {
      name: 'OPPO F19 Pro+ 5G (8GB RAM)',
      description:
        'Ultra-slim at 7.8mm and 173g, the OPPO F19 Pro+ 5G delivers AI Highlight Portrait Video and 50W Flash Charge power in a sleek finish.\n\nKey Specifications:\n• 6.43-inch Super AMOLED Full HD+ Punch-Hole Display\n• MediaTek Dimensity 800U 5G processor paired with 8GB RAM\n• 48MP Quad AI Camera with Dual-View Video recording\n• 4,310mAh battery with 50W Flash Charge adapter included',
    },
  },
  {
    name: 'Apple MagSafe Battery Pack',
    brandName: 'Apple',
    categoryKeys: ['smartphones'],
    basePrice: 2190000,
    virtualPrice: 2690000,
    images: [
      'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-magsafe-battery-pack/1.webp',
      'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-magsafe-battery-pack/2.webp',
    ],
    variants: [
      { value: 'Phiên bản', options: ['Standard White', 'With USB-C Cable'] },
    ],
    skuPriceFn: ([edition], base) => (edition === 'With USB-C Cable' ? base + 300000 : base),
    ownerSlot: 'seller1',
    publishedDaysAgo: 4,
    vi: {
      name: 'Pin Dự Phòng Không Dây Apple MagSafe Battery Pack',
      description:
        'Pin sạc dự phòng từ tính MagSafe chính hãng Apple hít chặt vào mặt lưng iPhone 12/13/14/15 series, tự động sạc không dây gọn nhẹ không cần dây cáp.\n\nĐặc điểm nổi bật:\n• Nam châm căn chỉnh chính xác chuẩn MagSafe\n• Hiển thị phần trăm pin trực tiếp trên widget iOS\n• Hỗ trợ sạc nhanh 15W khi cắm nguồn Lightning 20W trở lên',
    },
    en: {
      name: 'Apple MagSafe Battery Pack',
      description:
        'Attaching the Apple MagSafe Battery Pack is a snap. Its compact, intuitive design makes on-the-go wireless charging effortless for iPhone 12 and newer.\n\nHighlights:\n• Perfectly aligned MagSafe magnets keep it securely attached\n• Native iOS battery widget integration for real-time charge status\n• Supports up to 15W wireless charging when plugged into a 20W+ adapter',
    },
  },
  {
    name: 'Apple MacBook Pro 14-inch Space Grey',
    brandName: 'Apple',
    categoryKeys: ['laptops'],
    basePrice: 39990000,
    virtualPrice: 45990000,
    images: [
      'https://cdn.dummyjson.com/product-images/laptops/apple-macbook-pro-14-inch-space-grey/1.webp',
      'https://cdn.dummyjson.com/product-images/laptops/apple-macbook-pro-14-inch-space-grey/2.webp',
      'https://cdn.dummyjson.com/product-images/laptops/apple-macbook-pro-14-inch-space-grey/3.webp',
    ],
    variants: [
      { value: 'Cấu hình', options: ['16GB / 512GB SSD', '16GB / 1TB SSD', '32GB / 1TB SSD'] },
    ],
    skuPriceFn: ([spec], base) => {
      if (spec === '16GB / 1TB SSD') return base + 4500000
      if (spec === '32GB / 1TB SSD') return base + 9500000
      return base
    },
    ownerSlot: 'seller1',
    publishedDaysAgo: 5,
    vi: {
      name: 'Apple MacBook Pro 14 inch Xám Không Gian (M-Series)',
      description:
        'MacBook Pro 14 inch mang sức mạnh vượt trội cho lập trình viên, dựng phim 4K và thiết kế đồ họa với màn hình Liquid Retina XDR mini-LED 120Hz.\n\nThông số kỹ thuật:\n• Màn hình 14.2 inch Liquid Retina XDR độ sáng tối đa 1.600 nits\n• Đầy đủ cổng kết nối: 3x Thunderbolt 4, HDMI, khe thẻ SDXC, MagSafe 3\n• Hệ thống 6 loa Spatial Audio và pin lên tới 17 giờ liên tục',
    },
    en: {
      name: 'Apple MacBook Pro 14-Inch Space Grey',
      description:
        'Built for developers, filmmakers, and creators, the 14-inch MacBook Pro pairs Apple Silicon efficiency with a stunning 120Hz Liquid Retina XDR mini-LED display.\n\nKey Specifications:\n• 14.2-inch Liquid Retina XDR display with 1,600 nits peak brightness\n• Pro connectivity: 3x Thunderbolt 4, HDMI, SDXC card slot, MagSafe 3\n• Studio-quality 6-speaker Spatial Audio & up to 17 hours battery life',
    },
  },
  {
    name: 'ASUS Zenbook Pro Duo Dual-Screen',
    brandName: 'Asus',
    categoryKeys: ['laptops'],
    basePrice: 34990000,
    virtualPrice: 41990000,
    images: [
      'https://cdn.dummyjson.com/product-images/laptops/asus-zenbook-pro-dual-screen-laptop/1.webp',
      'https://cdn.dummyjson.com/product-images/laptops/asus-zenbook-pro-dual-screen-laptop/2.webp',
      'https://cdn.dummyjson.com/product-images/laptops/asus-zenbook-pro-dual-screen-laptop/3.webp',
    ],
    variants: [
      { value: 'Cấu hình', options: ['i7 / 16GB / 512GB', 'i9 / 32GB / 1TB'] },
    ],
    skuPriceFn: ([spec], base) => (spec.includes('i9') ? base + 8000000 : base),
    ownerSlot: 'seller2',
    publishedDaysAgo: 6,
    vi: {
      name: 'Laptop ASUS Zenbook Pro Duo 2 Màn Hình OLED',
      description:
        'ASUS Zenbook Pro Duo đột phá với 2 màn hình cảm ứng: màn hình chính 4K OLED Pantone Validated cùng màn hình phụ ScreenPad Plus nghiêng tiện lợi cho đa nhiệm.\n\nThông số kỹ thuật:\n• Màn hình chính 15.6 inch 4K OLED + ScreenPad Plus 14 inch 4K\n• Đồ họa rời NVIDIA GeForce RTX, tản nhiệt AAS Plus\n• Kèm bút cảm ứng ASUS Pen và kê tay chính hãng trong hộp',
    },
    en: {
      name: 'ASUS Zenbook Pro Duo Dual-Screen Laptop',
      description:
        'Unlock unmatched creative multitasking with the ASUS Zenbook Pro Duo, featuring a Pantone-validated 4K OLED main display and a tilting 4K ScreenPad Plus secondary touchscreen.\n\nKey Specifications:\n• Dual 4K touchscreens with active stylus support (ASUS Pen included)\n• Dedicated NVIDIA GeForce RTX graphics with AAS Plus cooling\n• Full I/O with Thunderbolt, HDMI, USB-A, and Wi-Fi 6',
    },
  },
  {
    name: 'Dell XPS 13 9300',
    brandName: 'Dell',
    categoryKeys: ['laptops'],
    basePrice: 24990000,
    virtualPrice: 29990000,
    images: [
      'https://cdn.dummyjson.com/product-images/laptops/new-dell-xps-13-9300-laptop/1.webp',
      'https://cdn.dummyjson.com/product-images/laptops/new-dell-xps-13-9300-laptop/2.webp',
      'https://cdn.dummyjson.com/product-images/laptops/new-dell-xps-13-9300-laptop/3.webp',
    ],
    variants: [
      { value: 'Màu sắc', options: ['Platinum Silver', 'Frost White'] },
      { value: 'Cấu hình', options: ['i5 / 8GB / 256GB', 'i7 / 16GB / 512GB'] },
    ],
    skuPriceFn: ([, spec], base) => (spec.includes('i7') ? base + 5500000 : base),
    ownerSlot: 'seller2',
    publishedDaysAgo: 7,
    vi: {
      name: 'Laptop Dell XPS 13 9300 Viền Siêu Mỏng InfinityEdge',
      description:
        'Dell XPS 13 9300 được gia công từ nhôm nguyên khối CNC kết hợp chiếu nghỉ sợi carbon, đạt tỷ lệ màn hình 16:10 tràn viền 4 cạnh ấn tượng.\n\nThông số kỹ thuật:\n• Màn hình 13.4 inch FHD+ / 4K+ InfinityEdge chống chói 500 nits\n• Trọng lượng chỉ 1.2kg, 2 cổng Thunderbolt 3 & khe microSD\n• Cảm biến vân tay tích hợp nút nguồn & Windows Hello',
    },
    en: {
      name: 'Dell XPS 13 9300 Ultrabook',
      description:
        'Crafted from CNC-machined aluminum and aerospace carbon fiber, the Dell XPS 13 9300 delivers a borderless 16:10 InfinityEdge display in a 1.2kg chassis.\n\nKey Specifications:\n• 13.4-inch 500-nit InfinityEdge display with 91.5% screen-to-body ratio\n• Dual Thunderbolt 3 ports, microSD reader, Wi-Fi 6\n• Fingerprint power button & IR webcam for instant Windows Hello login',
    },
  },
  {
    name: 'Lenovo Yoga 920',
    brandName: 'Lenovo',
    categoryKeys: ['laptops'],
    basePrice: 19490000,
    virtualPrice: 23990000,
    images: [
      'https://cdn.dummyjson.com/product-images/laptops/lenovo-yoga-920/1.webp',
      'https://cdn.dummyjson.com/product-images/laptops/lenovo-yoga-920/2.webp',
      'https://cdn.dummyjson.com/product-images/laptops/lenovo-yoga-920/3.webp',
    ],
    variants: [
      { value: 'Cấu hình', options: ['i7 / 8GB / 256GB', 'i7 / 16GB / 512GB'] },
    ],
    skuPriceFn: ([spec], base) => (spec.includes('16GB') ? base + 3000000 : base),
    ownerSlot: 'admin',
    publishedDaysAgo: 8,
    vi: {
      name: 'Laptop Lenovo Yoga 920 Xoay Gập 360°',
      description:
        'Lenovo Yoga 920 sở hữu bản lề dây đồng hồ xoay gập 360 độ đặc trưng, dễ dàng chuyển đổi giữa chế độ laptop, lều trình chiếu và máy tính bảng.\n\nThông số kỹ thuật:\n• Màn hình cảm ứng IPS 13.9 inch viền mỏng, hỗ trợ Active Pen 2\n• Vỏ kim loại nguyên khối sang trọng, trọng lượng 1.37kg\n• Âm thanh Dolby Atmos kết hợp 2 cổng Thunderbolt 3',
    },
    en: {
      name: 'Lenovo Yoga 920 2-in-1 Convertible',
      description:
        'Featuring Lenovo’s signature watchband 360-degree hinge, the Yoga 920 seamlessly transitions between laptop, tent, stand, and tablet modes.\n\nKey Specifications:\n• 13.9-inch borderless IPS touchscreen with 4,096-level Active Pen support\n• Precision unibody aluminum chassis weighing just 1.37kg\n• Dolby Atmos audio and dual Thunderbolt 3 USB-C ports',
    },
  },
  {
    name: 'Apple iPad Mini 6 (2021) Starlight',
    brandName: 'Apple',
    categoryKeys: ['laptops'],
    basePrice: 12490000,
    virtualPrice: 14990000,
    images: [
      'https://cdn.dummyjson.com/product-images/tablets/ipad-mini-2021-starlight/1.webp',
      'https://cdn.dummyjson.com/product-images/tablets/ipad-mini-2021-starlight/2.webp',
      'https://cdn.dummyjson.com/product-images/tablets/ipad-mini-2021-starlight/3.webp',
      'https://cdn.dummyjson.com/product-images/tablets/ipad-mini-2021-starlight/4.webp',
    ],
    variants: [
      { value: 'Dung lượng', options: ['64GB WiFi', '256GB WiFi', '256GB 5G'] },
    ],
    skuPriceFn: ([storage], base) => {
      if (storage === '256GB WiFi') return base + 3500000
      if (storage === '256GB 5G') return base + 6500000
      return base
    },
    ownerSlot: 'seller1',
    publishedDaysAgo: 9,
    vi: {
      name: 'Apple iPad Mini 6 (2021) Starlight Chính Hãng',
      description:
        'iPad Mini 6 thiết kế toàn màn hình Liquid Retina 8.3 inch nhỏ gọn trong lòng bàn tay nhưng sở hữu sức mạnh chip A15 Bionic vượt trội.\n\nThông số nổi bật:\n• Hỗ trợ Apple Pencil 2 gắn từ tính bên cạnh máy\n• Cổng USB-C tốc độ cao, Touch ID tích hợp nút nguồn\n• Camera trước 12MP Ultra Wide hỗ trợ Center Stage khi gọi video',
    },
    en: {
      name: 'Apple iPad Mini (2021) Starlight',
      description:
        'Redesigned with an all-screen 8.3-inch Liquid Retina display and powered by the A15 Bionic chip, the iPad Mini fits flagship power into a pocket-friendly size.\n\nHighlights:\n• Magnetic attachment and wireless charging for Apple Pencil (2nd gen)\n• Versatile USB-C port, Touch ID top button, Wi-Fi 6\n• 12MP Ultra Wide front camera with Center Stage framing',
    },
  },
  {
    name: 'Samsung Galaxy Tab S8+',
    brandName: 'Samsung',
    categoryKeys: ['laptops'],
    basePrice: 17990000,
    virtualPrice: 21990000,
    images: [
      'https://cdn.dummyjson.com/product-images/tablets/samsung-galaxy-tab-s8-plus-grey/1.webp',
      'https://cdn.dummyjson.com/product-images/tablets/samsung-galaxy-tab-s8-plus-grey/2.webp',
      'https://cdn.dummyjson.com/product-images/tablets/samsung-galaxy-tab-s8-plus-grey/3.webp',
      'https://cdn.dummyjson.com/product-images/tablets/samsung-galaxy-tab-s8-plus-grey/4.webp',
    ],
    variants: [
      { value: 'Dung lượng', options: ['128GB WiFi', '256GB 5G'] },
    ],
    skuPriceFn: ([storage], base) => (storage === '256GB 5G' ? base + 3500000 : base),
    ownerSlot: 'seller2',
    publishedDaysAgo: 10,
    vi: {
      name: 'Máy Tính Bảng Samsung Galaxy Tab S8+ Kèm Bút S Pen',
      description:
        'Galaxy Tab S8+ sở hữu màn hình Super AMOLED 12.4 inch 120Hz rực rỡ, kèm bút S Pen độ trễ siêu thấp 2.8ms và chế độ Samsung DeX làm việc như PC.\n\nThông số nổi bật:\n• Chip Snapdragon 8 Gen 1, khung nhôm Armor Aluminum siêu bền\n• 4 loa tinh chỉnh bởi AKG hỗ trợ Dolby Atmos\n• Pin khủng 10.090mAh hỗ trợ sạc siêu nhanh 45W',
    },
    en: {
      name: 'Samsung Galaxy Tab S8+ Grey (S Pen Included)',
      description:
        'With a brilliant 12.4-inch 120Hz Super AMOLED screen, ultra-low-latency S Pen included in the box, and Samsung DeX desktop mode, the Galaxy Tab S8+ is built for productivity.\n\nKey Specifications:\n• Snapdragon 8 Gen 1 mobile platform in an Armor Aluminum body\n• Quad speakers tuned by AKG with Dolby Atmos surround sound\n• 10,090mAh all-day battery with 45W Super Fast Charging',
    },
  },
  {
    name: 'Apple AirPods Max Silver',
    brandName: 'Apple',
    categoryKeys: ['audio'],
    basePrice: 11990000,
    virtualPrice: 13990000,
    images: [
      'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods-max-silver/1.webp',
    ],
    variants: [
      { value: 'Màu sắc', options: ['Silver', 'Space Grey'] },
    ],
    skuPriceFn: (_combo, base) => base,
    ownerSlot: 'seller1',
    publishedDaysAgo: 11,
    vi: {
      name: 'Tai Nghe Chụp Tai Apple AirPods Max Chính Hãng',
      description:
        'AirPods Max kết hợp chất lượng âm thanh Hi-Fi chuẩn phòng thu với công nghệ chống ồn chủ động (ANC) hàng đầu của Apple trong thiết kế chụp tai nhôm anodized.\n\nĐặc điểm nổi bật:\n• Driver dynamic 40mm do Apple thiết kế, 2 chip H1 xử lý âm thanh tính toán\n• Âm thanh không gian Spatial Audio theo dõi chuyển động đầu\n• Núm xoay Digital Crown điều chỉnh âm lượng chính xác, pin 20 giờ',
    },
    en: {
      name: 'Apple AirPods Max Silver Over-Ear Headphones',
      description:
        'AirPods Max reimagine over-ear headphones with custom 40mm dynamic drivers, dual Apple H1 chips for computational audio, and industry-leading Active Noise Cancellation.\n\nHighlights:\n• Breathable knit mesh canopy and acoustically engineered memory foam ear cushions\n• Personalized Spatial Audio with dynamic head tracking\n• Precision Digital Crown control & up to 20 hours of listening with ANC on',
    },
  },
  {
    name: 'Apple AirPods',
    brandName: 'Apple',
    categoryKeys: ['audio'],
    basePrice: 3290000,
    virtualPrice: 3990000,
    images: [
      'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods/1.webp',
      'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods/2.webp',
      'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods/3.webp',
    ],
    variants: [
      { value: 'Phiên bản', options: ['Lightning Case', 'Wireless MagSafe Case'] },
    ],
    skuPriceFn: ([edition], base) => (edition === 'Wireless MagSafe Case' ? base + 500000 : base),
    ownerSlot: 'seller1',
    publishedDaysAgo: 12,
    vi: {
      name: 'Tai Nghe Bluetooth Apple AirPods Chính Hãng',
      description:
        'Apple AirPods mang lại trải nghiệm kết nối tức thì với iPhone, iPad và MacBook chỉ trong 1 chạm, âm thanh trong trẻo và micro lọc ồn đàm thoại rõ nét.\n\nĐặc điểm nổi bật:\n• Tự động kết nối và chuyển đổi mượt mà giữa các thiết bị Apple\n• Thời lượng pin 5 giờ nghe nhạc liên tục, lên tới 24 giờ cùng hộp sạc\n• Hỗ trợ gọi nhanh Siri bằng giọng nói',
    },
    en: {
      name: 'Apple AirPods with Charging Case',
      description:
        'Effortless setup, instant device switching, and crystal-clear voice calls make Apple AirPods an everyday wireless essential across iPhone, iPad, and Mac.\n\nHighlights:\n• One-tap pairing and automatic in-ear detection\n• Up to 5 hours listening time per charge, 24+ hours with charging case\n• Dual beamforming microphones for clear calls and Siri voice access',
    },
  },
  {
    name: 'Apple Watch Series 4 Gold',
    brandName: 'Apple',
    categoryKeys: ['audio'],
    basePrice: 5490000,
    virtualPrice: 6990000,
    images: [
      'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-watch-series-4-gold/1.webp',
      'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-watch-series-4-gold/2.webp',
      'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-watch-series-4-gold/3.webp',
    ],
    variants: [
      { value: 'Kích cỡ', options: ['40mm', '44mm'] },
    ],
    skuPriceFn: ([size], base) => (size === '44mm' ? base + 500000 : base),
    ownerSlot: 'seller2',
    publishedDaysAgo: 13,
    vi: {
      name: 'Đồng Hồ Thông Minh Apple Watch Series 4 Gold',
      description:
        'Apple Watch Series 4 Gold sở hữu màn hình LTPO OLED bo tròn sát viền, tích hợp cảm biến điện tâm đồ ECG, đo nhịp tim và phát hiện té ngã thông minh.\n\nTính năng nổi bật:\n• Digital Crown phản hồi xúc giác Haptic chính xác\n• Kháng nước 50m phù hợp bơi lội và luyện tập thể thao\n• Theo dõi vận động hàng ngày, nhận thông báo và nghe gọi trực tiếp',
    },
    en: {
      name: 'Apple Watch Series 4 Gold Aluminum',
      description:
        'The Apple Watch Series 4 Gold pairs an edge-to-edge LTPO OLED Retina display with built-in ECG heart monitoring, fall detection, and swim-proof fitness tracking.\n\nHighlights:\n• Digital Crown with tactile haptic feedback\n• Water resistant up to 50 meters for pool and open-water workouts\n• Built-in GPS, heart rate alerts, and seamless iPhone notifications',
    },
  },
  {
    name: 'Beats Flex Wireless Earphones',
    brandName: 'Beats',
    categoryKeys: ['audio'],
    basePrice: 1390000,
    virtualPrice: 1790000,
    images: [
      'https://cdn.dummyjson.com/product-images/mobile-accessories/beats-flex-wireless-earphones/1.webp',
    ],
    variants: [
      { value: 'Màu sắc', options: ['Beats Black', 'Yuzu Yellow', 'Smoke Grey'] },
    ],
    skuPriceFn: (_combo, base) => base,
    ownerSlot: 'seller2',
    publishedDaysAgo: 14,
    vi: {
      name: 'Tai Nghe Thể Thao Beats Flex Không Dây',
      description:
        'Beats Flex là mẫu tai nghe vòng cổ nam châm tiện lợi cho vận động và di chuyển, trang bị chip Apple W1 kết nối ổn định và thời lượng pin lên đến 12 giờ.\n\nĐặc điểm nổi bật:\n• Nam châm tự động tạm dừng/phát nhạc khi hít hoặc tách tai nghe\n• Sạc nhanh Fast Fuel qua USB-C: 10 phút sạc cho 1.5 giờ nghe nhạc\n• Âm bass mạnh mẽ đặc trưng từ Beats',
    },
    en: {
      name: 'Beats Flex Wireless Earphones (Apple W1)',
      description:
        'Designed for all-day comfort and active movement, Beats Flex magnetic earbuds feature the Apple W1 chip, 12-hour battery life, and rich stereo bass.\n\nHighlights:\n• Magnetic earbuds auto-play when in ear and pause when clasped together\n• 10-minute Fast Fuel USB-C charge gives 1.5 hours of playback\n• Class 1 Bluetooth with Audio Sharing support',
    },
  },
  {
    name: 'Nike Air Jordan 1 Retro High Red & Black',
    brandName: 'Nike',
    categoryKeys: ['sneakers'],
    basePrice: 4890000,
    virtualPrice: 5690000,
    images: [
      'https://cdn.dummyjson.com/product-images/mens-shoes/nike-air-jordan-1-red-and-black/1.webp',
      'https://cdn.dummyjson.com/product-images/mens-shoes/nike-air-jordan-1-red-and-black/2.webp',
      'https://cdn.dummyjson.com/product-images/mens-shoes/nike-air-jordan-1-red-and-black/3.webp',
      'https://cdn.dummyjson.com/product-images/mens-shoes/nike-air-jordan-1-red-and-black/4.webp',
    ],
    variants: [
      { value: 'Màu sắc', options: ['Red Black', 'Bred Toe'] },
      { value: 'Kích cỡ', options: ['40', '41', '42', '43'] },
    ],
    skuPriceFn: (_combo, base) => base,
    ownerSlot: 'seller1',
    publishedDaysAgo: 15,
    vi: {
      name: 'Giày Nike Air Jordan 1 Retro High Đỏ Đen Chính Hãng',
      description:
        'Đôi sneaker huyền thoại Nike Air Jordan 1 phối màu Đỏ - Đen (Bred) với chất liệu da thật cao cấp, đệm khí Air-Sole êm ái và đế cao su chống trượt bền bỉ.\n\nChi tiết sản phẩm:\n• Thân giày bằng da full-grain cao cấp, mũi giày đục lỗ thoáng khí\n• Đệm Air-Sole ở gót chân giảm chấn khi di chuyển cả ngày\n• Đế ngoài cao su vân tròn Pivot Circle bám sân tối ưu',
    },
    en: {
      name: 'Nike Air Jordan 1 Retro High Red & Black',
      description:
        'An all-time basketball and streetwear icon, the Nike Air Jordan 1 Red & Black features supple full-grain leather overlays, encapsulated Air-Sole cushioning, and classic Wings branding.\n\nDetails:\n• Premium leather upper with perforated toe box for breathability\n• Lightweight Air-Sole heel unit for responsive everyday comfort\n• Solid rubber cupsole with heritage concentric traction pattern',
    },
  },
  {
    name: 'Puma Future Rider Trainers',
    brandName: 'Puma',
    categoryKeys: ['sneakers'],
    basePrice: 2190000,
    virtualPrice: 2790000,
    images: [
      'https://cdn.dummyjson.com/product-images/mens-shoes/puma-future-rider-trainers/1.webp',
      'https://cdn.dummyjson.com/product-images/mens-shoes/puma-future-rider-trainers/2.webp',
      'https://cdn.dummyjson.com/product-images/mens-shoes/puma-future-rider-trainers/3.webp',
      'https://cdn.dummyjson.com/product-images/mens-shoes/puma-future-rider-trainers/4.webp',
    ],
    variants: [
      { value: 'Màu sắc', options: ['Classic Multi', 'Navy Lime'] },
      { value: 'Kích cỡ', options: ['39', '40', '41', '42', '43'] },
    ],
    skuPriceFn: (_combo, base) => base,
    ownerSlot: 'seller2',
    publishedDaysAgo: 16,
    vi: {
      name: 'Giày Thể Thao Puma Future Rider Trainers Chính Hãng',
      description:
        'Puma Future Rider lấy cảm hứng từ mẫu giày chạy bộ Fast Rider thập niên 80, kết hợp vải lưới thoáng khí với lớp da lộn nổi bật và đế Federbein siêu nhẹ.\n\nChi tiết sản phẩm:\n• Đế giữa IMEVA đàn hồi êm chân, giảm trọng lượng đáng kể\n• Đế ngoài Puma Federbein hấp thụ lực tác động khi đi bộ, chạy nhẹ\n• Phù hợp phối đồ streetwear năng động hàng ngày',
    },
    en: {
      name: 'Puma Future Rider Trainers',
      description:
        'Inspired by Puma’s 1980 Fast Rider, the Future Rider Trainers combine breathable nylon mesh, suede overlays, and a shock-absorbing Federbein outsole for effortless street comfort.\n\nDetails:\n• Lightweight IMEVA midsole for cushioned stride all day\n• Signature studded Federbein rubber outsole for reliable grip\n• Bold retro colorblocking suited for everyday casual wear',
    },
  },
  {
    name: 'Prada Galleria Saffiano Leather Handbag',
    brandName: 'Prada',
    categoryKeys: ['fashion'],
    basePrice: 48500000,
    virtualPrice: 54000000,
    images: [
      'https://cdn.dummyjson.com/product-images/womens-bags/prada-women-bag/1.webp',
      'https://cdn.dummyjson.com/product-images/womens-bags/prada-women-bag/2.webp',
      'https://cdn.dummyjson.com/product-images/womens-bags/prada-women-bag/3.webp',
    ],
    variants: [
      { value: 'Màu sắc', options: ['Nero Black', 'Saffiano Camel'] },
      { value: 'Kích cỡ', options: ['Small', 'Medium'] },
    ],
    skuPriceFn: ([, size], base) => (size === 'Medium' ? base + 5000000 : base),
    ownerSlot: 'admin',
    publishedDaysAgo: 17,
    vi: {
      name: 'Túi Xách Da Prada Galleria Saffiano Chính Hãng',
      description:
        'Biểu tượng thanh lịch của nhà mốt Ý — Prada Galleria chế tác từ chất liệu da bê Saffiano chống trầy xước và kháng nước nhẹ, điểm nhấn logo tam giác tráng men.\n\nChi tiết sản phẩm:\n• 2 ngăn khóa kéo hai bên và ngăn trung tâm rộng rãi tiện sắp xếp đồ\n• Dây đeo vai tháo rời điều chỉnh độ dài, phụ kiện kim loại mạ vàng\n• Kèm túi bụi (dust bag) và thẻ chứng nhận chính hãng Made in Italy',
    },
    en: {
      name: 'Prada Galleria Saffiano Leather Handbag',
      description:
        'A timeless emblem of Italian luxury, the Prada Galleria handbag is crafted from signature cross-hatched Saffiano calfskin leather and finished with the enameled metal triangle logo.\n\nDetails:\n• Twin side zip compartments plus spacious central pocket\n• Detachable adjustable leather shoulder strap and gold-tone hardware\n• Made in Italy, includes dust bag and authenticity card',
    },
  },
  {
    name: 'Rolex Submariner Date 41mm',
    brandName: 'Rolex',
    categoryKeys: ['watches'],
    basePrice: 285000000,
    virtualPrice: 310000000,
    images: [
      'https://cdn.dummyjson.com/product-images/mens-watches/rolex-submariner-watch/1.webp',
      'https://cdn.dummyjson.com/product-images/mens-watches/rolex-submariner-watch/2.webp',
      'https://cdn.dummyjson.com/product-images/mens-watches/rolex-submariner-watch/3.webp',
    ],
    variants: [
      { value: 'Phiên bản', options: ['Oystersteel Black', 'Two-Tone Gold'] },
    ],
    skuPriceFn: ([edition], base) => (edition === 'Two-Tone Gold' ? base + 75000000 : base),
    ownerSlot: 'admin',
    publishedDaysAgo: 18,
    vi: {
      name: 'Đồng Hồ Rolex Submariner Date 41mm Chính Hãng Thụy Sĩ',
      description:
        'Rolex Submariner Date 41mm là chuẩn mực đồng hồ lặn xa xỉ với vỏ thép Oystersteel 904L, vành bezel gốm Cerachrom xoay đơn hướng và mặt kính sapphire chống xước.\n\nThông số kỹ thuật:\n• Bộ máy tự động Calibre 3235 trữ cót 70 giờ, sai số ±2 giây/ngày\n• Khả năng chống nước 300m (1.000 feet) với núm vặn Triplock\n• Dây đeo Oyster tích hợp khóa Glidelock điều chỉnh nhanh không cần dụng cụ',
    },
    en: {
      name: 'Rolex Submariner Date 41mm Automatic',
      description:
        'The benchmark among luxury diver watches, the Rolex Submariner Date 41mm pairs an Oystersteel 904L case with a unidirectional Cerachrom ceramic bezel and Chromalight display.\n\nKey Specifications:\n• Rolex Manufacture Calibre 3235 automatic movement, 70-hour power reserve\n• Waterproof to 300 meters (1,000 feet) with Triplock winding crown\n• Oyster bracelet with Glidelock micro-extension clasp, full box & papers',
    },
  },
  {
    name: 'Longines Master Collection Automatic',
    brandName: 'Longines',
    categoryKeys: ['watches'],
    basePrice: 54900000,
    virtualPrice: 62000000,
    images: [
      'https://cdn.dummyjson.com/product-images/mens-watches/longines-master-collection/1.webp',
      'https://cdn.dummyjson.com/product-images/mens-watches/longines-master-collection/2.webp',
      'https://cdn.dummyjson.com/product-images/mens-watches/longines-master-collection/3.webp',
    ],
    variants: [
      { value: 'Kích cỡ', options: ['40mm', '42mm'] },
    ],
    skuPriceFn: ([size], base) => (size === '42mm' ? base + 2000000 : base),
    ownerSlot: 'admin',
    publishedDaysAgo: 19,
    vi: {
      name: 'Đồng Hồ Cơ Longines Master Collection Thụy Sĩ',
      description:
        'Longines Master Collection thể hiện nghệ thuật chế tác đồng hồ truyền thống Thụy Sĩ với mặt số họa tiết Barleycorn, kim thép xanh nung nhiệt và nắp đáy lộ máy.\n\nThông số kỹ thuật:\n• Bộ máy cơ tự động Swiss Made L888, tần số dao động 25.200 vph, trữ cót 72 giờ\n• Mặt kính Sapphire nguyên khối phủ chống lóa\n• Chống nước 30m, bảo hành quốc tế Longines 5 năm',
    },
    en: {
      name: 'Longines Master Collection Automatic',
      description:
        'An iconic expression of Swiss watchmaking heritage, the Longines Master Collection combines a silver barleycorn dial, blued-steel hands, and a sapphire exhibition caseback.\n\nKey Specifications:\n• Swiss Made automatic Calibre L888 movement with 72-hour power reserve\n• Scratch-resistant sapphire crystal with anti-reflective coating\n• 30m water resistance and 5-year international Longines warranty',
    },
  },
]

function generateSkuCombinations(variants: VariantSeed[]): string[][] {
  if (variants.length === 0) return [[]]
  return variants
    .map((v) => v.options)
    .reduce<string[][]>(
      (acc, opts) => acc.flatMap((prefix) => opts.map((o) => [...prefix, o])),
      [[]],
    )
}

async function upsertCategoryTranslation(
  categoryId: number,
  languageId: string,
  name: string,
  description: string,
  actorId: number,
) {
  const existing = await prisma.categoryTranslation.findFirst({
    where: { categoryId, languageId, deletedAt: null },
  })
  if (existing) {
    await prisma.categoryTranslation.update({
      where: { id: existing.id },
      data: { name, description, updatedById: actorId },
    })
  } else {
    await prisma.categoryTranslation.create({
      data: { categoryId, languageId, name, description, createdById: actorId },
    })
  }
}

async function upsertBrandTranslation(
  brandId: number,
  languageId: string,
  name: string,
  description: string,
  actorId: number,
) {
  const existing = await prisma.brandTranslation.findFirst({
    where: { brandId, languageId, deletedAt: null },
  })
  if (existing) {
    await prisma.brandTranslation.update({
      where: { id: existing.id },
      data: { name, description, updatedById: actorId },
    })
  } else {
    await prisma.brandTranslation.create({
      data: { brandId, languageId, name, description, createdById: actorId },
    })
  }
}

async function upsertProductTranslation(
  productId: number,
  languageId: string,
  name: string,
  description: string,
  actorId: number,
) {
  const existing = await prisma.productTranslation.findFirst({
    where: { productId, languageId, deletedAt: null },
  })
  if (existing) {
    await prisma.productTranslation.update({
      where: { id: existing.id },
      data: { name, description, updatedById: actorId },
    })
  } else {
    await prisma.productTranslation.create({
      data: { productId, languageId, name, description, createdById: actorId },
    })
  }
}

async function main() {
  const now = new Date()

  // 1. Resolve users for shop ownership
  const allUsers = await prisma.user.findMany({
    where: { deletedAt: null },
    include: { role: true },
    orderBy: { id: 'asc' },
  })
  if (allUsers.length === 0) {
    throw new Error('No active users found in database. Run initial seed first.')
  }

  const adminUser =
    allUsers.find((u) => u.role.name === 'ADMIN') ?? allUsers[0]
  const seller1 =
    allUsers.find((u) => u.email === 'seller1@gmail.com') ??
    allUsers.find((u) => u.role.name === 'SELLER') ??
    adminUser
  const seller2 =
    allUsers.find((u) => u.email === 'seller2@gmail.com') ??
    allUsers.find((u) => u.role.name === 'SELLER' && u.id !== seller1.id) ??
    seller1

  const ownerBySlot = {
    admin: adminUser.id,
    seller1: seller1.id,
    seller2: seller2.id,
  }

  // 2. Ensure languages 'vi' and 'en'
  for (const lang of [
    { id: 'vi', name: 'Tiếng Việt' },
    { id: 'en', name: 'English' },
  ]) {
    const existing = await prisma.language.findUnique({ where: { id: lang.id } })
    if (existing) {
      await prisma.language.update({
        where: { id: lang.id },
        data: { name: lang.name, deletedAt: null, deletedById: null, updatedById: adminUser.id },
      })
    } else {
      await prisma.language.create({
        data: { id: lang.id, name: lang.name, createdById: adminUser.id },
      })
    }
  }

  // 3. Soft-delete legacy dummy products, brands, and unused child category (preserve FK integrity for orders/reviews)
  const realProductNames = PRODUCTS.map((p) => p.name)
  const legacyProducts = await prisma.product.findMany({
    where: { deletedAt: null, name: { notIn: realProductNames } },
    select: { id: true },
  })
  if (legacyProducts.length > 0) {
    const legacyIds = legacyProducts.map((p) => p.id)
    await prisma.$transaction([
      prisma.product.updateMany({
        where: { id: { in: legacyIds } },
        data: { deletedAt: now, deletedById: adminUser.id },
      }),
      prisma.productTranslation.updateMany({
        where: { productId: { in: legacyIds }, deletedAt: null },
        data: { deletedAt: now, deletedById: adminUser.id },
      }),
      prisma.sKU.updateMany({
        where: { productId: { in: legacyIds }, deletedAt: null },
        data: { deletedAt: now, deletedById: adminUser.id },
      }),
    ])
  }

  const realBrandNames = BRANDS.map((b) => b.name)
  await prisma.brand.updateMany({
    where: { deletedAt: null, name: { notIn: realBrandNames } },
    data: { deletedAt: now, deletedById: adminUser.id },
  })

  await prisma.category.updateMany({
    where: { id: 5, deletedAt: null },
    data: { deletedAt: now, deletedById: adminUser.id },
  })

  // 4. Upsert 6 root categories with VI + EN translations
  const categoryIdByKey = new Map<string, number>()
  for (const cat of CATEGORIES) {
    let record = cat.preferredId
      ? await prisma.category.findFirst({ where: { id: cat.preferredId, deletedAt: null } })
      : null

    if (!record) {
      record = await prisma.category.findFirst({
        where: {
          deletedAt: null,
          name: { in: [cat.vi.name, cat.en.name] },
        },
      })
    }

    if (record) {
      record = await prisma.category.update({
        where: { id: record.id },
        data: {
          name: cat.vi.name,
          logo: cat.logo,
          parentCategoryId: null,
          updatedById: adminUser.id,
        },
      })
    } else {
      record = await prisma.category.create({
        data: {
          name: cat.vi.name,
          logo: cat.logo,
          parentCategoryId: null,
          createdById: adminUser.id,
        },
      })
    }

    categoryIdByKey.set(cat.key, record.id)
    await upsertCategoryTranslation(record.id, 'vi', cat.vi.name, cat.vi.description, adminUser.id)
    await upsertCategoryTranslation(record.id, 'en', cat.en.name, cat.en.description, adminUser.id)
  }

  // 5. Upsert 12 real brands with VI + EN translations
  const brandIdByName = new Map<string, number>()
  for (const brand of BRANDS) {
    let record = await prisma.brand.findFirst({
      where: { deletedAt: null, name: brand.name },
    })

    if (record) {
      record = await prisma.brand.update({
        where: { id: record.id },
        data: { logo: brand.logo, updatedById: adminUser.id },
      })
    } else {
      record = await prisma.brand.create({
        data: {
          name: brand.name,
          logo: brand.logo,
          createdById: adminUser.id,
        },
      })
    }

    brandIdByName.set(brand.name, record.id)
    await upsertBrandTranslation(record.id, 'vi', brand.vi.name, brand.vi.description, adminUser.id)
    await upsertBrandTranslation(record.id, 'en', brand.en.name, brand.en.description, adminUser.id)
  }

  // 6. Upsert 19 real products with SKUs + VI/EN translations
  for (const prod of PRODUCTS) {
    const brandId = brandIdByName.get(prod.brandName)
    if (!brandId) throw new Error(`Missing brand: ${prod.brandName}`)

    const catIds = prod.categoryKeys.map((key) => {
      const id = categoryIdByKey.get(key)
      if (!id) throw new Error(`Missing category key: ${key}`)
      return id
    })

    const ownerId = ownerBySlot[prod.ownerSlot]
    const publishedAt = new Date(now.getTime() - prod.publishedDaysAgo * 24 * 60 * 60 * 1000)

    const combinations = generateSkuCombinations(prod.variants)
    const desiredSkus = combinations.map((combo, idx) => ({
      value: combo.join('-'),
      price: prod.skuPriceFn(combo, prod.basePrice),
      stock: prod.skuStockFn ? prod.skuStockFn(idx) : 12 + ((idx * 7) % 35),
      image: prod.skuImageFn ? prod.skuImageFn(combo, prod.images) : prod.images[idx % prod.images.length],
    }))

    let existingProduct = await prisma.product.findFirst({
      where: { deletedAt: null, name: prod.name },
    })

    if (existingProduct) {
      existingProduct = await prisma.product.update({
        where: { id: existingProduct.id },
        data: {
          publishedAt,
          basePrice: prod.basePrice,
          virtualPrice: prod.virtualPrice,
          brandId,
          images: prod.images,
          variants: prod.variants as any,
          createdById: ownerId,
          updatedById: adminUser.id,
          categories: {
            set: catIds.map((id) => ({ id })),
          },
        },
      })

      const existingSkus = await prisma.sKU.findMany({
        where: { productId: existingProduct.id, deletedAt: null },
      })
      const desiredValues = new Set(desiredSkus.map((s) => s.value))
      const toSoftDelete = existingSkus.filter((s) => !desiredValues.has(s.value)).map((s) => s.id)
      if (toSoftDelete.length > 0) {
        await prisma.sKU.updateMany({
          where: { id: { in: toSoftDelete } },
          data: { deletedAt: now, deletedById: adminUser.id },
        })
      }

      for (const sku of desiredSkus) {
        const match = existingSkus.find((s) => s.value === sku.value)
        if (match) {
          await prisma.sKU.update({
            where: { id: match.id },
            data: {
              price: sku.price,
              stock: sku.stock,
              image: sku.image,
              updatedById: adminUser.id,
            },
          })
        } else {
          await prisma.sKU.create({
            data: {
              ...sku,
              productId: existingProduct.id,
              createdById: ownerId,
            },
          })
        }
      }
    } else {
      existingProduct = await prisma.product.create({
        data: {
          publishedAt,
          name: prod.name,
          basePrice: prod.basePrice,
          virtualPrice: prod.virtualPrice,
          brandId,
          images: prod.images,
          variants: prod.variants as any,
          createdById: ownerId,
          categories: {
            connect: catIds.map((id) => ({ id })),
          },
          skus: {
            createMany: {
              data: desiredSkus.map((sku) => ({
                ...sku,
                createdById: ownerId,
              })),
            },
          },
        },
      })
    }

    await upsertProductTranslation(existingProduct.id, 'vi', prod.vi.name, prod.vi.description, ownerId)
    await upsertProductTranslation(existingProduct.id, 'en', prod.en.name, prod.en.description, ownerId)
  }

  // 7. Summary verification output
  const [catCount, brandCount, productCount, skuCount, prodTransCount, catTransCount, brandTransCount] =
    await Promise.all([
      prisma.category.count({ where: { deletedAt: null } }),
      prisma.brand.count({ where: { deletedAt: null } }),
      prisma.product.count({ where: { deletedAt: null } }),
      prisma.sKU.count({ where: { deletedAt: null } }),
      prisma.productTranslation.count({ where: { deletedAt: null } }),
      prisma.categoryTranslation.count({ where: { deletedAt: null } }),
      prisma.brandTranslation.count({ where: { deletedAt: null } }),
    ])

  console.log(
    JSON.stringify(
      {
        seeded: true,
        legacySoftDeleted: legacyProducts.length,
        activeCounts: {
          categories: catCount,
          categoryTranslations: catTransCount,
          brands: brandCount,
          brandTranslations: brandTransCount,
          products: productCount,
          productTranslations: prodTransCount,
          skus: skuCount,
        },
      },
      null,
      2,
    ),
  )
}

main()
  .catch((err) => {
    console.error('Seed real products failed:', err)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
