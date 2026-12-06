import Product from '../models/Product.js';

const images = 'https://www.startech.com.bd/image/cache/catalog';
const previewProducts = [
  {
    _id: '000000000000000000000104',
    name: 'Logitech M185 Wireless Mouse',
    description: 'Compact three-button mouse with a USB receiver and a 1,000 DPI optical sensor.',
    category: 'Accessories',
    stock: 20,
    price: 1400,
    image: `${images}/mouse/logitech/m185/m185-01-1200x630.webp`,
  },
  {
    _id: '000000000000000000000105',
    name: 'TP-Link Archer C6 AC1200 Router',
    description: 'Dual-band Wi-Fi router with Gigabit Ethernet for home and small office networks.',
    category: 'Networking',
    stock: 20,
    price: 3549,
    image: `${images}/router/tp-link/archer-c6-ac1200/archer-c6-01-1200x630.webp`,
  },
  {
    _id: '000000000000000000000106',
    name: 'JBL Go 4 Portable Speaker',
    description: 'Compact Bluetooth speaker designed for portable listening.',
    category: 'Audio',
    stock: 20,
    price: 4150,
    image: `${images}/speaker/jbl/go-4/go-4-03-1200x630.webp`,
  },
  {
    _id: '000000000000000000000107',
    name: 'Kingston NV3 500GB NVMe SSD',
    description: '500GB M.2 2280 storage drive with a PCIe 4.0 x4 interface.',
    category: 'Storage',
    stock: 20,
    price: 13900,
  },
];

const previousSamples = [
  '000000000000000000000101',
  '000000000000000000000102',
  '000000000000000000000103',
];

export default async function seedPreviewCatalog() {
  if (process.env.SEED_PREVIEW_CATALOG !== 'true') return;
  const sampleIds = [...previousSamples, ...previewProducts.map(product => product._id)];
  if (await Product.exists({ _id: { $nin: sampleIds } })) return;
  await Product.bulkWrite(previewProducts.map(product => ({
    updateOne: {
      filter: { _id: product._id },
      update: { $setOnInsert: product },
      upsert: true,
    },
  })));
  await Product.updateMany({ _id: { $in: previousSamples } }, { archived: true });
}
